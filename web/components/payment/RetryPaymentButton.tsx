"use client";

import { useState } from "react";
import { CreditCard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { initiateParcelPayment } from "@/lib/parcel-payment";

export function RetryPaymentButton({ parcelId, label = "Try payment again" }: { parcelId: string; label?: string }) {
  const [isPaying, setIsPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handlePay = async () => {
    setIsPaying(true);
    setError(null);
    const result = await initiateParcelPayment(parcelId);
    if (!result.redirected) {
      setIsPaying(false);
      setError(result.message);
    }
  };

  return (
    <div className="flex flex-col gap-1.5">
      <Button
        type="button"
        size="lg"
        disabled={isPaying}
        onClick={handlePay}
        className="bg-emerald-600 text-white hover:bg-emerald-700"
      >
        <CreditCard className="size-4" aria-hidden="true" />
        {isPaying ? "Starting..." : label}
      </Button>
      {error ? (
        <p role="alert" className="text-xs font-medium text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
