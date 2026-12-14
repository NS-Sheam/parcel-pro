import { Types } from 'mongoose';
import { ERROR_CODES } from '../../constants/errorCodes';
import { AppError } from '../../utils/AppError';
import { buildPagination, searchRegex, skipFor } from '../../utils/pagination';
import '../branch/branch.model';
import { Parcel } from '../parcel/parcel.model';
import { User } from '../user/user.model';
import { IPayment, Payment } from './payment.model';
import type { PaymentListQuery, PaymentViewStatus } from './payment.query.validation';

/**
 * Read side of payments. A `customerId` scope is supplied by the server from the session;
 * without one the query is platform-wide and must only be reachable by Admins.
 */

type Filter = Record<string, unknown>;

interface Scope {
  customerId?: string;
}

const toViewStatus = (status: IPayment['status'], refunded: boolean): PaymentViewStatus => {
  if (status === 'SUCCESS') return refunded ? 'REFUNDED' : 'SUCCESS';
  return status === 'INITIATED' ? 'PENDING' : status;
};

const statusFilter = (status: PaymentViewStatus, refundedParcels: Types.ObjectId[]): Filter => {
  if (status === 'SUCCESS') return { status, parcelId: { $nin: refundedParcels } };
  if (status === 'REFUNDED') return { status: 'SUCCESS', parcelId: { $in: refundedParcels } };
  if (status === 'PENDING') return { status: { $in: ['PENDING', 'INITIATED'] } };
  return { status };
};

/** Start or end of a calendar day in Bangladesh. */
const dhakaDay = (date: string, end = false) => new Date(`${date}T${end ? '23:59:59.999' : '00:00:00.000'}+06:00`);

const buildSearch = async (search: string, scope: Scope): Promise<Filter> => {
  const regex = searchRegex(search);
  const owner = scope.customerId ? { customer: new Types.ObjectId(scope.customerId) } : {};

  const [parcelIds, customerIds] = await Promise.all([
    Parcel.find({ ...owner, trackingId: regex }).distinct('_id'),
    // Customers search their own records by transaction or tracking ID only.
    scope.customerId ? [] : User.find({ $or: [{ name: regex }, { email: regex }] }).distinct('_id'),
  ]);

  return {
    $or: [
      { providerTransactionId: regex },
      // Records without a gateway transaction ID are shown by their own ID.
      ...(Types.ObjectId.isValid(search) && search.length === 24 ? [{ _id: new Types.ObjectId(search) }] : []),
      { parcelId: { $in: parcelIds } },
      { customerId: { $in: customerIds } },
    ],
  };
};

/** Every filter except status, so the summary can break results down by status. */
const buildBaseFilter = async (query: PaymentListQuery, scope: Scope): Promise<Filter> => {
  const and: Filter[] = [];

  if (scope.customerId) and.push({ customerId: new Types.ObjectId(scope.customerId) });
  if (query.provider) and.push({ provider: query.provider });
  if (query.search) and.push(await buildSearch(query.search, scope));

  if (query.fromDate || query.toDate) {
    const range = {
      ...(query.fromDate ? { $gte: dhakaDay(query.fromDate) } : {}),
      ...(query.toDate ? { $lte: dhakaDay(query.toDate, true) } : {}),
    };
    // The payment date is when it completed, or when it was started if it never did.
    and.push({ $or: [{ completedAt: range }, { completedAt: null, initiatedAt: range }] });
  }

  return and.length > 0 ? { $and: and } : {};
};

const summarize = async (filter: Filter, refundedParcels: Types.ObjectId[]) => {
  const rows = await Payment.aggregate<{
    _id: { status: IPayment['status']; refunded: boolean };
    count: number;
    amountPoisha: number;
    needsReview: number;
  }>([
    { $match: filter },
    {
      $group: {
        _id: { status: '$status', refunded: { $in: ['$parcelId', refundedParcels] } },
        count: { $sum: 1 },
        amountPoisha: { $sum: '$amountPoisha' },
        needsReview: { $sum: { $cond: [{ $eq: ['$reconciliationStatus', 'REQUIRED'] }, 1, 0] } },
      },
    },
  ]);

  const summary = {
    totalTransactions: 0,
    /** Money from successful, non-refunded payments only. */
    collectedPoisha: 0,
    successful: 0,
    pending: 0,
    failed: 0,
    refunded: 0,
    refundedPoisha: 0,
    needsReview: 0,
  };

  for (const { _id, count, amountPoisha, needsReview } of rows) {
    const status = toViewStatus(_id.status, _id.refunded);
    summary.totalTransactions += count;
    summary.needsReview += needsReview;
    if (status === 'SUCCESS') {
      summary.successful += count;
      summary.collectedPoisha += amountPoisha;
    }
    if (status === 'PENDING') summary.pending += count;
    if (status === 'FAILED') summary.failed += count;
    if (status === 'REFUNDED') {
      summary.refunded += count;
      summary.refundedPoisha += amountPoisha;
    }
  }

  return summary;
};

type PaymentRecord = IPayment & { _id: Types.ObjectId };

const toRows = async (payments: PaymentRecord[], includeCustomer: boolean) => {
  const [parcels, customers] = await Promise.all([
    Parcel.find({ _id: { $in: payments.map((p) => p.parcelId) } })
      .select('trackingId status paymentStatus originBranch destinationBranch')
      .populate('originBranch', 'name district')
      .populate('destinationBranch', 'name district')
      .lean(),
    includeCustomer
      ? User.find({ _id: { $in: payments.map((p) => p.customerId) } })
          .select('name email')
          .lean()
      : [],
  ]);

  const parcelById = new Map(parcels.map((parcel) => [String(parcel._id), parcel]));
  const customerById = new Map(customers.map((user) => [String(user._id), user]));

  return payments.map((payment) => {
    const parcel = parcelById.get(String(payment.parcelId));
    const customer = customerById.get(String(payment.customerId));

    return {
      _id: payment._id,
      transactionId: payment.providerTransactionId ?? null,
      provider: payment.provider,
      amountPoisha: payment.amountPoisha,
      status: toViewStatus(payment.status, parcel?.paymentStatus === 'REFUNDED'),
      date: payment.completedAt ?? payment.initiatedAt,
      needsReview: payment.reconciliationStatus === 'REQUIRED',
      parcel: parcel
        ? {
            _id: parcel._id,
            trackingId: parcel.trackingId,
            status: parcel.status,
            originBranch: parcel.originBranch,
            destinationBranch: parcel.destinationBranch,
          }
        : null,
      ...(includeCustomer
        ? { customer: customer ? { name: customer.name, email: customer.email } : null }
        : {}),
    };
  });
};

const list = async (query: PaymentListQuery, scope: Scope = {}) => {
  const [baseFilter, refundedParcels] = await Promise.all([
    buildBaseFilter(query, scope),
    Parcel.find({ paymentStatus: 'REFUNDED' }).distinct('_id'),
  ]);

  const filter = query.status
    ? { $and: [baseFilter, statusFilter(query.status, refundedParcels)] }
    : baseFilter;

  const [payments, total, summary] = await Promise.all([
    Payment.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skipFor(query)).limit(query.limit).lean(),
    Payment.countDocuments(filter),
    summarize(baseFilter, refundedParcels),
  ]);

  return {
    data: await toRows(payments, !scope.customerId),
    pagination: buildPagination(query, total),
    summary,
  };
};

/** One payment. Gateway URLs and idempotency keys are never returned. */
const getDetail = async (paymentId: string, scope: Scope = {}) => {
  const payment = await Payment.findOne({
    _id: paymentId,
    ...(scope.customerId ? { customerId: scope.customerId } : {}),
  }).lean();

  if (!payment) {
    throw new AppError(404, 'Payment not found', ERROR_CODES.NOT_FOUND);
  }

  const isAdmin = !scope.customerId;
  const [[row], parcel, customer] = await Promise.all([
    toRows([payment], false),
    Parcel.findById(payment.parcelId)
      .select('recipient.name recipient.district description weight price paymentMethod paymentStatus createdAt')
      .lean(),
    isAdmin ? User.findById(payment.customerId).select('name email phone').lean() : null,
  ]);

  return {
    ...row,
    initiatedAt: payment.initiatedAt,
    completedAt: payment.completedAt ?? null,
    currency: payment.currency,
    booking: parcel
      ? {
          recipientName: parcel.recipient.name,
          recipientDistrict: parcel.recipient.district,
          description: parcel.description,
          weight: parcel.weight,
          totalCharge: parcel.price.total,
          paymentMethod: parcel.paymentMethod,
          paymentStatus: parcel.paymentStatus,
          bookedAt: parcel.createdAt,
        }
      : null,
    ...(isAdmin
      ? {
          customer: customer
            ? { _id: customer._id, name: customer.name, email: customer.email, phone: customer.phone ?? null }
            : null,
          sessionId: payment.gatewayReference ?? null,
          attemptNumber: payment.attemptNumber,
          failureReason: payment.failureReason ?? null,
        }
      : {}),
  };
};

export const PaymentQueryService = { list, getDetail };
