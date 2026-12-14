import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingState } from "@/components/dashboard/DataState";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { TrackingView } from "@/components/tracking/TrackingView";

export const metadata: Metadata = { title: "Track parcel — ParcelPro" };

export default function CustomerTrackPage() {
  return (
    <div>
      <PageHeader title="Track Parcel" description="Search by Tracking ID to see live status and history." />
      <Suspense fallback={<LoadingState />}>
        <TrackingView />
      </Suspense>
    </div>
  );
}
