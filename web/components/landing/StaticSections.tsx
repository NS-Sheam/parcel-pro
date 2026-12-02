import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Book Online",
    description:
      "Select your origin and destination branches, enter sender and receiver details, declare weight, and choose Prepaid or Cash on Delivery.",
  },
  {
    step: "02",
    title: "Drop Off at Origin Branch",
    description:
      "Bring your parcel to the selected origin branch. Operators log receipt and verify weight before dispatch.",
  },
  {
    step: "03",
    title: "Direct Branch Transit",
    description:
      "Parcels travel directly from the origin branch to the destination branch with append-only movement timestamps.",
  },
  {
    step: "04",
    title: "Doorstep Delivery",
    description:
      "Destination staff deliver to the receiver's address, recording confirmation and full COD collection where applicable.",
  },
] as const;

const SAMPLE_BRANCHES = [
  {
    code: "DHK-01",
    name: "Dhaka Dhanmondi Branch",
    district: "Dhaka",
    address: "House 12, Road 5, Dhanmondi, Dhaka",
    phone: "+880 1700-000001",
  },
  {
    code: "DHK-02",
    name: "Dhaka Uttara Branch",
    district: "Dhaka",
    address: "Plot 18, Sonargaon Janapath, Uttara, Dhaka",
    phone: "+880 1700-000002",
  },
  {
    code: "CTG-01",
    name: "Chattogram Agrabad Branch",
    district: "Chattogram",
    address: "45 Agrabad C/A, Chattogram",
    phone: "+880 1800-000003",
  },
  {
    code: "SYL-01",
    name: "Sylhet Zindabazar Branch",
    district: "Sylhet",
    address: "22 Jail Road, Zindabazar, Sylhet",
    phone: "+880 1900-000004",
  },
] as const;

const SERVICE_GUARANTEES = [
  {
    title: "Prepaid or Full COD",
    description:
      "Pay prepaid delivery charges online via SSLCommerz, or collect delivery charge plus COD amount in full at the receiver's door.",
  },
  {
    title: "Up to 3 Delivery Attempts",
    description:
      "Failed deliveries record a clear reason at the destination branch and can be retried up to three times before return to sender.",
  },
  {
    title: "Immutable Audit & Privacy",
    description:
      "Every parcel movement records server time and branch custody, while public Tracking ID lookups protect sender and receiver PII.",
  },
] as const;

export function StaticSections() {
  return (
    <>
      {/* How It Works */}
      <section id="how-it-works" className="scroll-mt-20 py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
              How ParcelPro Works
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Four straightforward steps from booking to delivery
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
              Built around reliable branch operations without unnecessary complexity—no hidden
              hops, clear handovers, and transparent status updates.
            </p>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {WORKFLOW_STEPS.map((item) => (
              <Card key={item.step} className="rounded-2xl py-5 shadow-sm">
                <CardHeader>
                  <span className="font-mono text-xs font-bold text-emerald-700">
                    STEP {item.step}
                  </span>
                  <CardTitle className="mt-1 text-base font-semibold text-slate-900">
                    {item.title}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="leading-relaxed">
                    {item.description}
                  </CardDescription>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Transparent Pricing */}
      <section
        id="rates"
        className="scroll-mt-20 border-y border-border bg-white py-16 sm:py-20"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                Delivery Rates
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                Predictable pricing by branch district and weight
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
                Every booking locks your delivery charge snapshot at confirmation. Partial
                kilograms above 1 kg round up to the next full kilogram.
              </p>
            </div>
            <Badge variant="secondary" className="h-auto px-3 py-1.5 text-xs font-medium">
              Extra weight: +৳20 per additional kg
            </Badge>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-2">
            <Card className="rounded-2xl bg-emerald-50/40 py-6 ring-emerald-200">
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-lg font-semibold text-slate-900">
                  Dhaka to Dhaka
                </CardTitle>
                <Badge className="bg-emerald-100 text-emerald-800">Intra-City</Badge>
              </CardHeader>
              <CardContent>
                <p className="flex items-baseline gap-1.5">
                  <span className="text-4xl font-bold text-slate-900">৳60</span>
                  <span className="text-sm text-muted-foreground">up to 1 kg</span>
                </p>
                <ul className="mt-5 space-y-2.5 text-sm text-slate-700">
                  <li>• Origin and destination branches both in Dhaka</li>
                  <li>• +৳20 for each extra kilogram above 1 kg</li>
                  <li>• Same-branch parcels move straight to out for delivery</li>
                </ul>
              </CardContent>
            </Card>

            <Card className="rounded-2xl bg-slate-50/70 py-6">
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-lg font-semibold text-slate-900">
                  Outside Dhaka
                </CardTitle>
                <Badge variant="secondary">Inter-District</Badge>
              </CardHeader>
              <CardContent>
                <p className="flex items-baseline gap-1.5">
                  <span className="text-4xl font-bold text-slate-900">৳120</span>
                  <span className="text-sm text-muted-foreground">up to 1 kg</span>
                </p>
                <ul className="mt-5 space-y-2.5 text-sm text-slate-700">
                  <li>• Any route with an origin or destination outside Dhaka</li>
                  <li>• +৳20 for each extra kilogram above 1 kg</li>
                  <li>• Direct branch-to-branch dispatch with no intermediate hubs</li>
                </ul>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Branch Coverage */}
      <section id="branches" className="scroll-mt-20 py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                Branch Network
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                Drop-off and delivery branches
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
                Senders drop booked parcels off at an active origin branch; destination branch
                teams handle doorstep delivery.
              </p>
            </div>
            <span className="text-xs font-medium text-muted-foreground">
              Representative Phase 1 sample locations
            </span>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {SAMPLE_BRANCHES.map((branch) => (
              <Card key={branch.code} className="justify-between rounded-2xl py-5 shadow-sm">
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="secondary" className="rounded font-mono">
                      {branch.code}
                    </Badge>
                    <span className="text-xs font-medium text-emerald-700">
                      {branch.district}
                    </span>
                  </div>
                  <CardTitle className="mt-2 text-base font-semibold text-slate-900">
                    {branch.name}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription>{branch.address}</CardDescription>
                </CardContent>
                <CardFooter className="bg-transparent pt-3 font-mono text-xs text-muted-foreground">
                  {branch.phone}
                </CardFooter>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Service Guarantees & Support */}
      <section
        id="support"
        className="scroll-mt-20 border-t border-border bg-white py-16 sm:py-20"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-6 lg:grid-cols-3">
            {SERVICE_GUARANTEES.map((item) => (
              <Card key={item.title} className="rounded-2xl bg-slate-50/70 py-5">
                <CardHeader>
                  <CardTitle className="text-base font-semibold text-slate-900">
                    {item.title}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="leading-relaxed">
                    {item.description}
                  </CardDescription>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="mt-10 flex flex-col items-start justify-between gap-6 rounded-2xl bg-slate-900 px-6 py-8 text-white sm:flex-row sm:items-center sm:px-8">
            <div>
              <h3 className="text-lg font-semibold">Need help with an active shipment?</h3>
              <p className="mt-1 text-sm text-slate-300">
                Keep your Tracking ID ready when contacting Bangla Express Courier customer
                support.
              </p>
            </div>
            <div className="flex flex-col gap-1 text-sm sm:text-right">
              <span className="font-mono font-semibold text-emerald-400">
                +880 9600-000123
              </span>
              <span className="text-slate-300">support@banglaexpress.example</span>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
