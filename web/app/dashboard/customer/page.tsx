import Link from "next/link";
import {
  BadgeCheck,
  Package,
  Phone,
  UserCircle,
} from "lucide-react";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { RoleBadge, StatusBadge } from "@/components/dashboard/Badges";
import { StatCard } from "@/components/dashboard/StatCard";
import { buttonVariants } from "@/components/ui/button";
import { formatPhone } from "@/lib/format";
import { requireRole } from "@/lib/session";
import { cn } from "@/lib/utils";

// This route always reads the live session, so it cannot prerender a static shell.
export const instant = false;

export default async function CustomerOverviewPage() {
  const user = await requireRole("CUSTOMER");

  return (
    <div>
      <PageHeader
        title={`Welcome, ${user.name.split(" ")[0]}`}
        description="Your ParcelPro customer dashboard. Book parcels, track active shipments, and manage prepaid payments."
        actions={
          <Link
            href="/dashboard/customer/profile"
            className={cn(buttonVariants({ variant: "outline" }), "gap-2")}
          >
            <UserCircle className="size-4" aria-hidden="true" />
            Edit profile
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="Account status"
          value={user.status === "ACTIVE" ? "Active" : user.status}
          hint="Server-verified on every protected request"
          icon={BadgeCheck}
          tone={user.status === "ACTIVE" ? "emerald" : "amber"}
        />
        <StatCard
          label="Account role"
          value="Customer"
          hint="Public registration always creates a Customer account"
          icon={UserCircle}
          tone="violet"
        />
        <StatCard
          label="Phone"
          value={user.phone ? formatPhone(user.phone) : "Not set"}
          hint={user.phone ? "Used for parcel contact" : "Add a phone number in your profile"}
          icon={Phone}
          tone={user.phone ? "sky" : "amber"}
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Account</h3>
              <p className="text-xs text-slate-500">Your profile and access details.</p>
            </div>
            <div className="flex items-center gap-2">
              <RoleBadge role={user.role} />
              <StatusBadge status={user.status} />
            </div>
          </div>

          <dl className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs text-slate-500">Full name</dt>
              <dd className="text-sm font-medium text-slate-900">{user.name}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Email</dt>
              <dd className="truncate text-sm font-medium text-slate-900">{user.email}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Phone</dt>
              <dd className="text-sm font-medium text-slate-900">{formatPhone(user.phone)}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Branch</dt>
              <dd className="text-sm font-medium text-slate-900">
                Not applicable for customers
              </dd>
            </div>
          </dl>
        </section>

        <section className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h3 className="text-sm font-semibold text-slate-900">Your bookings</h3>
            <p className="mt-1 text-xs leading-5 text-slate-500">
              View your booked parcels, inspect live delivery progress, and complete any pending
              prepaid payments.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link
                href="/dashboard/customer/parcels"
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "justify-start"
                )}
              >
                <Package className="size-3.5" aria-hidden="true" />
                My bookings
              </Link>
              <Link
                href="/dashboard/customer/book-parcel"
                className={cn(
                  buttonVariants({ variant: "default", size: "sm" }),
                  "bg-emerald-600 text-white hover:bg-emerald-700"
                )}
              >
                Book parcel
              </Link>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs leading-5 text-slate-500">
            <p className="font-semibold text-slate-700">Your data stays yours</p>
            <p className="mt-1">
              Customer endpoints only return records owned by your authenticated user ID. Branch
              operators and other customers cannot read your parcel or payment data.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
