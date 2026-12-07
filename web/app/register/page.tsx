import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Package } from "lucide-react";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { getSessionUser } from "@/lib/session";

// Redirects authenticated users, so the page is always rendered per request.
export const instant = false;

export const metadata: Metadata = {
  title: "Register — ParcelPro",
  description: "Create a ParcelPro customer account to book and track parcels.",
};

export default async function RegisterPage() {
  const user = await getSessionUser();

  if (user) {
    redirect("/dashboard");
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-12">
      <Link
        href="/"
        className="mb-6 flex items-center gap-2.5 text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg"
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
          <Package className="h-5 w-5" aria-hidden="true" />
        </span>
        <span className="text-xl font-bold tracking-tight">ParcelPro</span>
      </Link>

      <RegisterForm />
    </div>
  );
}
