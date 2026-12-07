import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// The reason is a request-time search param, so this page blocks on the server.
export const instant = false;

export default async function UnauthorizedPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string }>;
}) {
  const { reason } = await searchParams;

  const message =
    reason === "no-branch"
      ? "Your operator account is not assigned to a branch. Contact an administrator before using the operator dashboard."
      : "You do not have permission to access this page.";

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-lg shadow-slate-900/5">
        <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-amber-50 text-amber-700 ring-1 ring-amber-100">
          <ShieldAlert className="size-6" aria-hidden="true" />
        </span>
        <h1 className="mt-4 text-xl font-bold tracking-tight text-slate-900">
          Access unavailable
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-500">{message}</p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Link
            href="/dashboard"
            className={cn(
              buttonVariants({ variant: "default" }),
              "bg-emerald-600 text-white hover:bg-emerald-700"
            )}
          >
            Go to my dashboard
          </Link>
          <Link href="/" className={buttonVariants({ variant: "outline" })}>
            Back to home
          </Link>
        </div>
      </div>
    </div>
  );
}
