import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingState } from "@/components/dashboard/DataState";
import { Footer } from "@/components/landing/Footer";
import { Navbar } from "@/components/landing/Navbar";
import { TrackingView } from "@/components/tracking/TrackingView";

export const metadata: Metadata = {
  title: "Track a parcel — ParcelPro",
  robots: { index: false, follow: false },
};

export default function TrackPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
        <h1 className="mb-6 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Track your parcel</h1>
        <Suspense fallback={<LoadingState />}>
          <TrackingView />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
