import { Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { TrackingSearchForm } from "./TrackingSearchForm";

type PreviewStep = {
  status: string;
  location: string;
  time: string;
  state: "done" | "active" | "pending";
};

const PREVIEW_TIMELINE: readonly PreviewStep[] = [
  {
    status: "BOOKED",
    location: "Dhaka — Online Booking",
    time: "10:15 AM",
    state: "done",
  },
  {
    status: "RECEIVED_AT_ORIGIN",
    location: "Dhaka Dhanmondi Branch",
    time: "12:40 PM",
    state: "done",
  },
  {
    status: "IN_TRANSIT",
    location: "Dispatched to Sylhet",
    time: "03:20 PM",
    state: "active",
  },
  {
    status: "DELIVERED",
    location: "Receiver Doorstep Delivery",
    time: "Pending",
    state: "pending",
  },
];

export function HeroSection() {
  return (
    <section className="relative overflow-hidden border-b border-border bg-gradient-to-b from-white via-slate-50/80 to-slate-50">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 right-0 h-96 w-96 rounded-full bg-emerald-100/50 blur-3xl"
      />
      <div className="relative mx-auto grid max-w-6xl gap-12 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-12 lg:items-center lg:gap-10 lg:px-8">
        <div className="lg:col-span-7">
          <Badge
            variant="outline"
            className="h-auto border-emerald-200 bg-emerald-50 px-3.5 py-1 text-xs font-semibold text-emerald-800"
          >
            <span className="h-2 w-2 rounded-full bg-emerald-600" aria-hidden="true" />
            Branch-to-Branch Courier Across Bangladesh
          </Badge>

          <h1 className="mt-5 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl lg:leading-[1.12]">
            Simple, traceable parcel delivery from{" "}
            <span className="text-emerald-700">branch to doorstep</span>.
          </h1>

          <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            Book one parcel online with clear Prepaid or Cash on Delivery pricing, drop it off
            at your nearest origin branch, and follow every movement with a private Tracking ID.
          </p>

          <div className="mt-8">
            <TrackingSearchForm />
          </div>

          <dl className="mt-8 grid grid-cols-3 gap-4 border-t border-border pt-6 sm:max-w-lg">
            <div>
              <dt className="text-xs font-medium text-muted-foreground">
                Dhaka City (≤ 1 kg)
              </dt>
              <dd className="mt-1 text-xl font-bold text-slate-900">৳60</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-muted-foreground">
                Inter-District (≤ 1 kg)
              </dt>
              <dd className="mt-1 text-xl font-bold text-slate-900">৳120</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-muted-foreground">
                Delivery Attempts
              </dt>
              <dd className="mt-1 text-xl font-bold text-slate-900">Up to 3</dd>
            </div>
          </dl>
        </div>

        <div className="lg:col-span-5">
          <Card className="rounded-2xl py-5 shadow-xl shadow-slate-900/5">
            <CardHeader className="flex flex-row items-center justify-between border-b border-border pb-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Sample Public Timeline
                </p>
                <p className="mt-1 font-mono text-base font-bold text-slate-900">
                  PX9K4M2T8Q7W
                </p>
              </div>
              <Badge
                variant="outline"
                className="border-amber-200 bg-amber-50 px-3 py-1 text-amber-800"
              >
                IN_TRANSIT
              </Badge>
            </CardHeader>

            <CardContent className="space-y-5">
              <div className="flex items-center justify-between rounded-xl bg-muted/70 px-3.5 py-2.5 text-xs text-muted-foreground">
                <span>
                  Origin: <strong className="text-foreground">Dhaka</strong>
                </span>
                <span aria-hidden="true">→</span>
                <span>
                  Destination: <strong className="text-foreground">Sylhet</strong>
                </span>
              </div>

              <ol className="space-y-4">
                {PREVIEW_TIMELINE.map((step) => {
                  const isActive = step.state === "active";
                  const isDone = step.state === "done";
                  return (
                    <li key={step.status} className="flex items-start gap-3">
                      <span
                        className={`mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                          isActive
                            ? "bg-amber-500 text-white ring-4 ring-amber-100"
                            : isDone
                              ? "bg-emerald-600 text-white"
                              : "border border-border bg-background text-muted-foreground"
                        }`}
                        aria-hidden="true"
                      >
                        {isDone ? (
                          <Check className="h-3 w-3" strokeWidth={3} />
                        ) : isActive ? (
                          "•"
                        ) : (
                          ""
                        )}
                      </span>
                      <div className="flex flex-1 items-baseline justify-between gap-2">
                        <div>
                          <p className="font-mono text-xs font-semibold text-foreground">
                            {step.status}
                          </p>
                          <p className="text-xs text-muted-foreground">{step.location}</p>
                        </div>
                        <span className="text-xs text-muted-foreground">{step.time}</span>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </CardContent>

            <CardFooter className="text-[11px] text-muted-foreground">
              Names, phone numbers, street addresses, and payment amounts are hidden from public
              views.
            </CardFooter>
          </Card>
        </div>
      </div>
    </section>
  );
}
