import Link from "next/link";
import { ArrowLeft, Package } from "lucide-react";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { ModulePlaceholder } from "@/components/dashboard/ModulePlaceholder";

export default async function CustomerParcelDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <div>
      <div className="mb-4">
        <Link
          href="/dashboard/customer/parcels"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to my parcels
        </Link>
      </div>
      <PageHeader
        title="Parcel detail"
        description="Tracking history and parcel actions will be enabled with the parcel module."
      />
      <ModulePlaceholder
        icon={Package}
        title="Parcel tracking is not enabled yet"
        description={`Parcel ${id} cannot be loaded because the parcel collection and customer-owned parcel endpoints are not part of this milestone. No placeholder parcel data is shown.`}
        actionHref="/dashboard/customer/parcels"
        actionLabel="Back to my parcels"
      />
    </div>
  );
}
