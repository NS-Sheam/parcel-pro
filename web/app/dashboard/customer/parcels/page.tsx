"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Eye,
  Package,
  Plus,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { ErrorState, LoadingState } from "@/components/dashboard/DataState";
import { EmptyState } from "@/components/dashboard/EmptyState";
import { PageHeader } from "@/components/dashboard/PageHeader";
import {
  canPayPrepaidParcel,
  ParcelPaymentStatusBadge,
  ParcelStatusBadge,
} from "@/components/dashboard/ParcelBadges";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { ApiError, apiRequest } from "@/lib/api";
import type {
  CustomerParcel,
  CustomerParcelsResponse,
} from "@/lib/api-types";
import { formatDateTime, formatPhone } from "@/lib/format";
import {
  formatBDT,
  formatPoishaAsBDT,
  formatWeight,
  initiateParcelPayment,
} from "@/lib/parcel-payment";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 10;

export default function CustomerMyBookingsPage() {
  const [parcels, setParcels] = useState<CustomerParcel[]>([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 0,
  });

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("");
  const [page, setPage] = useState(1);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [payingParcelId, setPayingParcelId] = useState<string | null>(null);
  const [paymentNotice, setPaymentNotice] = useState<{
    trackingId: string;
    message: string;
  } | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);

    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let active = true;

    async function loadBookings() {
      setIsLoading(true);
      setError(null);

      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: String(PAGE_SIZE),
        });

        if (search) params.set("search", search);
        if (status) params.set("status", status);
        if (paymentMethod) params.set("paymentMethod", paymentMethod);
        if (paymentStatus) params.set("paymentStatus", paymentStatus);

        const data = await apiRequest<CustomerParcelsResponse>(
          `/parcels/my-parcels?${params.toString()}`
        );

        if (!active) return;

        setParcels(data.parcels);
        setPagination(data.pagination);
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof ApiError
            ? err.message
            : "Failed to load your bookings."
        );
      } finally {
        if (active) setIsLoading(false);
      }
    }

    loadBookings();

    return () => {
      active = false;
    };
  }, [page, search, status, paymentMethod, paymentStatus, reloadKey]);

  const handlePay = async (parcel: CustomerParcel) => {
    setPayingParcelId(parcel._id);
    setPaymentNotice(null);

    const result = await initiateParcelPayment(parcel._id);

    if (!result.redirected) {
      setPayingParcelId(null);
      setPaymentNotice({
        trackingId: parcel.trackingId,
        message: result.message,
      });
    }
  };

  const hasFilters = Boolean(
    search || status || paymentMethod || paymentStatus
  );

  const clearFilters = () => {
    setSearchInput("");
    setSearch("");
    setStatus("");
    setPaymentMethod("");
    setPaymentStatus("");
    setPage(1);
  };

  const total = pagination.total;
  const totalPages = Math.max(1, pagination.totalPages || 1);
  const start = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const end = Math.min(page * PAGE_SIZE, total);
  const unpaidCount = parcels.filter(canPayPrepaidParcel).length;

  return (
    <div>
      <PageHeader
        title="My Bookings"
        description="Track your booked parcels, inspect live delivery progress, and pay any pending prepaid delivery charges."
        actions={
          <Link
            href="/dashboard/customer/book-parcel"
            className={cn(
              buttonVariants({ variant: "default" }),
              "bg-emerald-600 text-white hover:bg-emerald-700"
            )}
          >
            <Plus className="size-4" aria-hidden="true" />
            Book parcel
          </Link>
        }
      />

      {paymentNotice ? (
        <div
          role="alert"
          className="mb-4 flex items-start justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle
              className="mt-0.5 size-4 shrink-0 text-amber-600"
              aria-hidden="true"
            />
            <div>
              <p className="font-semibold">
                Payment for {paymentNotice.trackingId}
              </p>
              <p className="mt-0.5 text-amber-800">{paymentNotice.message}</p>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={() => setPaymentNotice(null)}
            aria-label="Dismiss payment notice"
          >
            <X className="size-4" />
          </Button>
        </div>
      ) : null}

      {!isLoading && !error && unpaidCount > 0 ? (
        <div className="mb-4 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-sm text-emerald-900">
          <CreditCard
            className="size-4 shrink-0 text-emerald-600"
            aria-hidden="true"
          />
          <span>
            You have{" "}
            <strong className="font-semibold">{unpaidCount}</strong>{" "}
            {unpaidCount === 1 ? "prepaid booking" : "prepaid bookings"} on
            this page awaiting payment. Use the{" "}
            <strong className="font-semibold">Pay</strong> button to complete
            checkout.
          </span>
        </div>
      ) : null}

      <div className="mb-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
          <div className="flex-1 space-y-1.5">
            <Label htmlFor="booking-search">Search</Label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <Input
                id="booking-search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Tracking ID, recipient name, or phone"
                className="h-9 pl-8"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3 lg:w-[540px]">
            <div className="space-y-1.5">
              <Label htmlFor="booking-status">Shipment Status</Label>
              <Select
                id="booking-status"
                className="h-9"
                value={status}
                onChange={(event) => {
                  setStatus(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">All statuses</option>
                <option value="BOOKED">Booked</option>
                <option value="RECEIVED_AT_ORIGIN">At Origin Hub</option>
                <option value="IN_TRANSIT">In Transit</option>
                <option value="RECEIVED_AT_DESTINATION">
                  At Destination Hub
                </option>
                <option value="OUT_FOR_DELIVERY">Out for Delivery</option>
                <option value="DELIVERY_FAILED">Delivery Failed</option>
                <option value="DELIVERED">Delivered</option>
                <option value="RETURN_TO_SENDER">Returned to Sender</option>
                <option value="CANCELLED">Cancelled</option>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="booking-payment-method">Payment Method</Label>
              <Select
                id="booking-payment-method"
                className="h-9"
                value={paymentMethod}
                onChange={(event) => {
                  setPaymentMethod(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">All methods</option>
                <option value="PREPAID">Prepaid</option>
                <option value="COD">Cash on Delivery</option>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="booking-payment-status">Payment Status</Label>
              <Select
                id="booking-payment-status"
                className="h-9"
                value={paymentStatus}
                onChange={(event) => {
                  setPaymentStatus(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">All payment states</option>
                <option value="PENDING">Unpaid / Pending</option>
                <option value="PAID">Paid</option>
                <option value="FAILED">Failed</option>
                <option value="REFUNDED">Refunded</option>
                <option value="NOT_REQUIRED">Not Required</option>
              </Select>
            </div>
          </div>

          {hasFilters ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={clearFilters}
            >
              <SlidersHorizontal className="size-3.5" aria-hidden="true" />
              Clear
            </Button>
          ) : null}
        </div>
      </div>

      {isLoading ? <LoadingState label="Loading your bookings..." /> : null}

      {!isLoading && error ? (
        <ErrorState
          message={error}
          onRetry={() => {
            setReloadKey((key) => key + 1);
          }}
        />
      ) : null}

      {!isLoading && !error ? (
        parcels.length === 0 ? (
          <EmptyState
            icon={Package}
            title={hasFilters ? "No matching bookings" : "No bookings yet"}
            description={
              hasFilters
                ? "Try adjusting your search term or status filters."
                : "Book your first parcel to track shipments and manage prepaid payments here."
            }
            action={
              hasFilters ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={clearFilters}
                >
                  Clear filters
                </Button>
              ) : (
                <Link
                  href="/dashboard/customer/book-parcel"
                  className={cn(
                    buttonVariants({ variant: "default", size: "sm" }),
                    "bg-emerald-600 text-white hover:bg-emerald-700"
                  )}
                >
                  <Plus className="size-3.5" aria-hidden="true" />
                  Book your first parcel
                </Link>
              )
            }
          />
        ) : (
          <div className="space-y-4">
            {/* Desktop table */}
            <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm md:block">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[880px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th scope="col" className="px-4 py-3 font-semibold">
                        Booking & Date
                      </th>
                      <th scope="col" className="px-4 py-3 font-semibold">
                        Route
                      </th>
                      <th scope="col" className="px-4 py-3 font-semibold">
                        Recipient
                      </th>
                      <th scope="col" className="px-4 py-3 font-semibold">
                        Shipment
                      </th>
                      <th scope="col" className="px-4 py-3 font-semibold">
                        Payment
                      </th>
                      <th
                        scope="col"
                        className="px-4 py-3 text-right font-semibold"
                      >
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {parcels.map((parcel) => {
                      const showPay = canPayPrepaidParcel(parcel);
                      const isPaying = payingParcelId === parcel._id;

                      return (
                        <tr key={parcel._id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3.5">
                            <Link
                              href={`/dashboard/customer/parcels/${parcel._id}`}
                              className="font-mono text-sm font-semibold text-slate-900 hover:text-emerald-700"
                            >
                              {parcel.trackingId}
                            </Link>
                            <p className="mt-0.5 text-xs text-slate-500">
                              {formatDateTime(parcel.createdAt)} ·{" "}
                              {formatWeight(parcel.weight)}
                            </p>
                          </td>

                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-1.5 font-medium text-slate-800">
                              <span>{parcel.originBranch?.name ?? "Origin"}</span>
                              <ArrowRight
                                className="size-3.5 shrink-0 text-slate-400"
                                aria-hidden="true"
                              />
                              <span>
                                {parcel.destinationBranch?.name ?? "Destination"}
                              </span>
                            </div>
                            <p className="mt-0.5 text-xs text-slate-500">
                              {parcel.currentBranch
                                ? `Current: ${parcel.currentBranch.name}`
                                : `${parcel.originBranch?.branchCode ?? ""} → ${parcel.destinationBranch?.branchCode ?? ""}`}
                            </p>
                          </td>

                          <td className="px-4 py-3.5">
                            <p className="font-medium text-slate-800">
                              {parcel.recipient.name}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-500">
                              {formatPhone(parcel.recipient.phone)} ·{" "}
                              {parcel.recipient.district}
                            </p>
                          </td>

                          <td className="px-4 py-3.5">
                            <ParcelStatusBadge status={parcel.status} />
                          </td>

                          <td className="px-4 py-3.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-xs font-semibold text-slate-700">
                                {parcel.paymentMethod}
                              </span>
                              <ParcelPaymentStatusBadge
                                paymentMethod={parcel.paymentMethod}
                                paymentStatus={parcel.paymentStatus}
                              />
                            </div>
                            <p className="mt-1 text-xs text-slate-600">
                              Fee: {formatBDT(parcel.price?.total ?? 0)}
                              {parcel.paymentMethod === "COD" &&
                              parcel.codAmount > 0
                                ? ` · COD: ${formatPoishaAsBDT(parcel.codAmount)}`
                                : ""}
                            </p>
                          </td>

                          <td className="px-4 py-3.5 text-right">
                            <div className="inline-flex items-center justify-end gap-2">
                              <Link
                                href={`/dashboard/customer/parcels/${parcel._id}`}
                                className={buttonVariants({
                                  variant: "outline",
                                  size: "sm",
                                })}
                              >
                                <Eye className="size-3.5" aria-hidden="true" />
                                View
                              </Link>

                              {showPay ? (
                                <Button
                                  type="button"
                                  size="sm"
                                  disabled={isPaying}
                                  onClick={() => handlePay(parcel)}
                                  className="bg-emerald-600 text-white hover:bg-emerald-700"
                                >
                                  <CreditCard
                                    className="size-3.5"
                                    aria-hidden="true"
                                  />
                                  {isPaying ? "Starting..." : "Pay"}
                                </Button>
                              ) : null}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Mobile cards */}
            <div className="space-y-3 md:hidden">
              {parcels.map((parcel) => {
                const showPay = canPayPrepaidParcel(parcel);
                const isPaying = payingParcelId === parcel._id;

                return (
                  <div
                    key={parcel._id}
                    className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Link
                          href={`/dashboard/customer/parcels/${parcel._id}`}
                          className="font-mono text-sm font-semibold text-slate-900 hover:text-emerald-700"
                        >
                          {parcel.trackingId}
                        </Link>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {formatDateTime(parcel.createdAt)} ·{" "}
                          {formatWeight(parcel.weight)}
                        </p>
                      </div>
                      <ParcelStatusBadge status={parcel.status} />
                    </div>

                    <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-600">
                      <div className="flex items-center gap-1.5 font-medium text-slate-800">
                        <span>{parcel.originBranch?.name ?? "Origin"}</span>
                        <ArrowRight
                          className="size-3.5 text-slate-400"
                          aria-hidden="true"
                        />
                        <span>
                          {parcel.destinationBranch?.name ?? "Destination"}
                        </span>
                      </div>
                      <p>
                        Recipient:{" "}
                        <span className="font-medium text-slate-800">
                          {parcel.recipient.name}
                        </span>{" "}
                        ({formatPhone(parcel.recipient.phone)})
                      </p>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-slate-700">
                            {parcel.paymentMethod}
                          </span>
                          <ParcelPaymentStatusBadge
                            paymentMethod={parcel.paymentMethod}
                            paymentStatus={parcel.paymentStatus}
                          />
                        </div>
                        <span className="font-medium text-slate-800">
                          Fee {formatBDT(parcel.price?.total ?? 0)}
                          {parcel.paymentMethod === "COD" &&
                          parcel.codAmount > 0
                            ? ` · COD ${formatPoishaAsBDT(parcel.codAmount)}`
                            : ""}
                        </span>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-3">
                      <Link
                        href={`/dashboard/customer/parcels/${parcel._id}`}
                        className={cn(
                          buttonVariants({ variant: "outline", size: "sm" }),
                          "flex-1"
                        )}
                      >
                        <Eye className="size-3.5" aria-hidden="true" />
                        View
                      </Link>

                      {showPay ? (
                        <Button
                          type="button"
                          size="sm"
                          disabled={isPaying}
                          onClick={() => handlePay(parcel)}
                          className="flex-1 bg-emerald-600 text-white hover:bg-emerald-700"
                        >
                          <CreditCard
                            className="size-3.5"
                            aria-hidden="true"
                          />
                          {isPaying ? "Starting..." : "Pay"}
                        </Button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Pagination */}
            <div className="flex flex-col items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600 shadow-sm sm:flex-row">
              <p>
                Showing <span className="font-semibold">{start}</span>–
                <span className="font-semibold">{end}</span> of{" "}
                <span className="font-semibold">{total}</span> bookings
              </p>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="size-3.5" aria-hidden="true" />
                  Previous
                </Button>
                <span className="px-1 font-medium">
                  Page {page} of {totalPages}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                  <ChevronRight className="size-3.5" aria-hidden="true" />
                </Button>
              </div>
            </div>
          </div>
        )
      ) : null}
    </div>
  );
}
