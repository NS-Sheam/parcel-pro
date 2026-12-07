import { Package } from "lucide-react";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { ModulePlaceholder } from "@/components/dashboard/ModulePlaceholder";

export default function CustomerParcelsPage() {
  return (
    <div>
      <PageHeader
        title="My parcels"
        description="Your bookings, payment status, and tracking history will appear here."
      />
      <ModulePlaceholder
        icon={Package}
        title="No parcels to show yet"
        description="Parcel booking and tracking are part of the parcel module. This page will list only parcels owned by your authenticated customer account; it intentionally shows no placeholder records."
        actionHref="/dashboard/customer"
        actionLabel="Back to overview"
        secondaryHref="/dashboard/customer/profile"
        secondaryLabel="Review profile"
      />
    </div>
  );
}
