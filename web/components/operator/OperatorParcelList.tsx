import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ParcelPaymentStatusBadge, ParcelStatusBadge } from "@/components/dashboard/ParcelBadges";
import type { OperatorParcelSummary } from "@/lib/api-types";
import { formatDateTime } from "@/lib/format";

/** Stacked rows that widen into columns, so the same markup works on phones. */
export function OperatorParcelList({ parcels }: { parcels: OperatorParcelSummary[] }) {
  return (
    <ul className="divide-y divide-slate-100">
      {parcels.map((parcel) => (
        <li key={parcel._id}>
          <Link
            href={`/dashboard/operator/parcels/${parcel._id}`}
            className="flex flex-col gap-2 px-4 py-3.5 transition-colors hover:bg-slate-50 md:grid md:grid-cols-[minmax(0,1.9fr)_minmax(0,1.2fr)_minmax(0,0.9fr)_auto] md:items-center md:gap-4"
          >
            <div className="min-w-0">
              <p className="break-all font-mono text-xs font-semibold text-slate-900">{parcel.trackingId}</p>
              <p className="truncate text-xs text-slate-500">
                To {parcel.recipient.name}, {parcel.recipient.district}
              </p>
            </div>
            <p className="flex flex-wrap items-center gap-1.5 text-sm text-slate-700">
              {parcel.originBranch.name}
              <ArrowRight className="size-3.5 text-slate-400" aria-label="to" />
              {parcel.destinationBranch.name}
            </p>
            <p className="text-xs text-slate-500">Updated {formatDateTime(parcel.updatedAt)}</p>
            <div className="flex flex-wrap gap-1.5 md:flex-col md:items-end">
              <ParcelStatusBadge status={parcel.status} />
              <ParcelPaymentStatusBadge paymentMethod={parcel.paymentMethod} paymentStatus={parcel.paymentStatus} />
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
