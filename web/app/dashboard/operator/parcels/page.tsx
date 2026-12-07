import { Package } from "lucide-react";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { ModulePlaceholder } from "@/components/dashboard/ModulePlaceholder";

export default function OperatorParcelsPage() {
  return (
    <div>
      <PageHeader
        title="Branch parcels"
        description="Parcels currently handled by your assigned branch will appear here."
      />
      <ModulePlaceholder
        icon={Package}
        title="Parcel operations are not enabled yet"
        description="The approved design restricts every operator action to the operator's assigned branch. Parcel lists, receiving, dispatch, delivery attempts, and COD collection will be added with the parcel module rather than mocked here."
        actionHref="/dashboard/operator"
        actionLabel="Back to overview"
      />
    </div>
  );
}
