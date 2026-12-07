import { Package } from "lucide-react";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { ModulePlaceholder } from "@/components/dashboard/ModulePlaceholder";

export default function AdminParcelsPage() {
  return (
    <div>
      <PageHeader
        title="Parcels"
        description="Company-wide parcel oversight will be delivered with the parcel management module."
      />
      <ModulePlaceholder
        icon={Package}
        title="Parcel management is the next module"
        description="Booking, branch transfers, delivery attempts, tracking history, and cancellation are defined in the approved database and API design but are not part of this implementation milestone. This page is intentionally empty rather than showing placeholder parcel data."
        actionHref="/dashboard/admin/operators"
        actionLabel="Manage operators"
        secondaryHref="/dashboard/admin"
        secondaryLabel="Back to overview"
      />
    </div>
  );
}
