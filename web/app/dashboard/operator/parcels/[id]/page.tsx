import Link from "next/link";
import { ArrowLeft, Package } from "lucide-react";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { ModulePlaceholder } from "@/components/dashboard/ModulePlaceholder";

export default async function OperatorParcelDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <div>
      <div className="mb-4">
        <Link
          href="/dashboard/operator/parcels"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to branch parcels
        </Link>
      </div>
      <PageHeader
        title="Parcel detail"
        description="Operational parcel actions will be enabled with the parcel module."
      />
      <ModulePlaceholder
        icon={Package}
        title="Parcel operations are not enabled yet"
        description={`Parcel ${id} cannot be loaded because the parcel collection and its branch-scoped endpoints are not part of this milestone. No placeholder parcel data is shown.`}
        actionHref="/dashboard/operator/parcels"
        actionLabel="Back to branch parcels"
      />
    </div>
  );
}
