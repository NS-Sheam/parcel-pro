import { MapPin } from "lucide-react";
import { formatParcelStatusLabel } from "@/components/dashboard/ParcelBadges";
import type { TrackingEvent } from "@/lib/api-types";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Parcel events, newest first. Takes them oldest first, as the API returns them. */
export function TrackingTimeline({ history }: { history: TrackingEvent[] }) {
  const newestFirst = [...history].reverse();

  return (
    <ol>
      {newestFirst.map((event, index) => (
        <li key={`${event.status}-${event.at}`} className="relative flex gap-3 pb-6 last:pb-0">
          {index < newestFirst.length - 1 ? (
            <span className="absolute left-[7px] top-4 h-full w-px bg-slate-200" aria-hidden="true" />
          ) : null}
          <span
            className={cn(
              "relative mt-1 size-4 shrink-0 rounded-full border-2",
              index === 0 ? "border-emerald-600 bg-emerald-600 ring-4 ring-emerald-100" : "border-slate-300 bg-white"
            )}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900">{formatParcelStatusLabel(event.status)}</p>
            <p className="text-xs text-slate-500">{formatDateTime(event.at)}</p>
            {event.location ? (
              <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-600">
                <MapPin className="size-3 shrink-0" aria-hidden="true" />
                {event.location.name}, {event.location.district}
              </p>
            ) : null}
            {event.note ? <p className="mt-0.5 break-words text-xs text-slate-600">{event.note}</p> : null}
          </div>
        </li>
      ))}
    </ol>
  );
}
