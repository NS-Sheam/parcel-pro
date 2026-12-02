"use client";

import { FormEvent, useState } from "react";
import { AlertCircle, ArrowRight, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const TRACKING_ID_REGEX = /^[A-Z0-9]{12,16}$/;

type LookupState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "submitted"; trackingId: string };

export function TrackingSearchForm() {
  const [trackingId, setTrackingId] = useState("");
  const [lookupState, setLookupState] = useState<LookupState>({ status: "idle" });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalized = trackingId.trim().toUpperCase();

    if (!normalized) {
      setLookupState({
        status: "error",
        message: "Please enter a Tracking ID to search.",
      });
      return;
    }

    if (!TRACKING_ID_REGEX.test(normalized)) {
      setLookupState({
        status: "error",
        message:
          "Tracking IDs are 12–16 uppercase letters and numbers (for example, PX9K4M2T8Q7W).",
      });
      return;
    }

    setTrackingId(normalized);
    setLookupState({ status: "submitted", trackingId: normalized });
  };

  return (
    <div id="tracking" className="scroll-mt-24">
      <form
        onSubmit={handleSubmit}
        noValidate
        className="flex flex-col gap-2.5 rounded-2xl border border-border bg-card p-2.5 shadow-lg shadow-slate-900/5 sm:flex-row sm:items-center"
      >
        <div className="relative flex-1">
          <label htmlFor="tracking-id-input" className="sr-only">
            Parcel Tracking ID
          </label>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            id="tracking-id-input"
            name="trackingId"
            type="text"
            value={trackingId}
            onChange={(e) => {
              setTrackingId(e.target.value.toUpperCase());
              if (lookupState.status !== "idle") {
                setLookupState({ status: "idle" });
              }
            }}
            maxLength={16}
            autoComplete="off"
            spellCheck={false}
            placeholder="Enter Tracking ID (e.g. PX9K4M2T8Q7W)"
            className="h-11 border-0 bg-transparent pl-9 pr-3 font-mono text-sm shadow-none focus-visible:ring-0"
          />
        </div>

        <Button
          type="submit"
          size="lg"
          className="h-11 shrink-0 rounded-xl bg-emerald-600 px-6 text-sm font-semibold text-white hover:bg-emerald-700"
        >
          Track Parcel
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </form>

      {lookupState.status === "error" && (
        <p
          role="alert"
          className="mt-2.5 flex items-center gap-1.5 text-sm font-medium text-destructive"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          {lookupState.message}
        </p>
      )}

      {lookupState.status === "submitted" && (
        <div
          role="status"
          className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 text-sm text-emerald-950"
        >
          <p className="font-medium">
            Ready to track{" "}
            <span className="font-mono font-semibold">{lookupState.trackingId}</span>
          </p>
          <p className="mt-0.5 text-xs text-emerald-800">
            Live public tracking lookup will connect to{" "}
            <code className="rounded bg-emerald-100 px-1 py-0.5 font-mono">
              /api/v1/tracking/{lookupState.trackingId}
            </code>{" "}
            once the tracking module is enabled.
          </p>
        </div>
      )}

      <p className="mt-2.5 text-xs text-muted-foreground">
        Privacy-first tracking: public results display parcel status, event time, and branch
        district only—never personal names, phone numbers, or addresses.
      </p>
    </div>
  );
}
