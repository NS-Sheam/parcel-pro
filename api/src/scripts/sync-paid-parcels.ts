/**
 * Marks parcels as PAID when a successful payment exists but the parcel was never updated.
 * Dry run by default; pass --apply to write.
 */
import { connectDB, disconnectDB } from '../config/db';
import { Parcel } from '../modules/parcel/parcel.model';
import { Payment } from '../modules/payment/payment.model';

const run = async (): Promise<void> => {
  const apply = process.argv.includes('--apply');
  await connectDB();

  const parcelIds = await Payment.distinct('parcelId', { status: 'SUCCESS' });
  const stale = await Parcel.find({ _id: { $in: parcelIds }, paymentStatus: { $in: ['PENDING', 'FAILED'] } })
    .select('trackingId paymentStatus')
    .lean();

  for (const parcel of stale) {
    console.log(`${parcel.trackingId}: ${parcel.paymentStatus} -> PAID`);
  }

  if (apply && stale.length > 0) {
    await Parcel.updateMany({ _id: { $in: stale.map((p) => p._id) } }, { $set: { paymentStatus: 'PAID' } });
  }

  console.log(`${stale.length} parcel(s) ${apply ? 'updated' : 'would be updated (re-run with --apply)'}`);
  await disconnectDB();
};

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
