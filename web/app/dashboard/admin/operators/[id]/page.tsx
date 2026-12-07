"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  CalendarClock,
  CheckCircle2,
  KeyRound,
  Loader2,
  Mail,
  Phone,
  Save,
  ShieldAlert,
  ShieldCheck,
  UserCog,
  UserRound,
} from "lucide-react";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { RoleBadge, StatusBadge } from "@/components/dashboard/Badges";
import { ErrorState, LoadingState } from "@/components/dashboard/DataState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, apiRequest } from "@/lib/api";
import type { AdminBranch, Operator } from "@/lib/api-types";
import { formatDateTime, formatPhone, getInitials } from "@/lib/format";

type PendingStatus = "SUSPENDED" | "DEACTIVATED" | null;

const fieldFromApi = (field: string): string => {
  return field.startsWith("body.") ? field.slice(5) : field;
};

export default function AdminOperatorDetailPage() {
  const params = useParams();
  const operatorId = typeof params.id === "string" ? params.id : "";

  const [operator, setOperator] = useState<Operator | null>(null);
  const [branches, setBranches] = useState<AdminBranch[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [branchId, setBranchId] = useState("");
  const [editReason, setEditReason] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [pendingStatus, setPendingStatus] = useState<PendingStatus>(null);
  const [statusReason, setStatusReason] = useState("");
  const [statusError, setStatusError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      if (!operatorId) {
        setError("Invalid operator identifier.");
        setIsLoading(false);
        return;
      }

      try {
        const [operatorResult, branchResult] = await Promise.all([
          apiRequest<Operator>(`/admin/operators/${operatorId}`),
          apiRequest<AdminBranch[]>("/admin/branches"),
        ]);
        if (cancelled) return;
        setOperator(operatorResult);
        setBranches(branchResult);
        setName(operatorResult.name);
        setPhone(operatorResult.phone ?? "");
        setBranchId(operatorResult.branch?._id ?? "");
        setError(null);
      } catch (loadError) {
        if (cancelled) return;
        setError(
          loadError instanceof Error ? loadError.message : "Unable to load this operator."
        );
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [operatorId, reloadKey]);

  const selectableBranches = branches.filter(
    (branch) => branch.isActive || branch._id === operator?.branch?._id
  );

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaveError(null);
    setSaveMessage(null);
    setFieldErrors({});

    if (name.trim().length < 2 || name.trim().length > 100) {
      setFieldErrors({ name: "Name must be between 2 and 100 characters." });
      return;
    }
    if (!phone.trim()) {
      setFieldErrors({ phone: "Phone number is required." });
      return;
    }
    if (!branchId) {
      setFieldErrors({ branchId: "Select a branch." });
      return;
    }

    setIsSaving(true);
    try {
      const updated = await apiRequest<Operator>(`/admin/operators/${operatorId}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim(),
          branchId,
          ...(editReason.trim() ? { reason: editReason.trim() } : {}),
        }),
      });
      setOperator(updated);
      setEditReason("");
      setSaveMessage("Operator details updated.");
    } catch (saveFailure) {
      if (saveFailure instanceof ApiError) {
        const nextFieldErrors: Record<string, string> = {};
        for (const detail of saveFailure.details) {
          nextFieldErrors[fieldFromApi(detail.field)] = detail.message;
        }
        setFieldErrors(nextFieldErrors);
        setSaveError(saveFailure.message);
      } else {
        setSaveError(
          saveFailure instanceof Error
            ? saveFailure.message
            : "Unable to update the operator."
        );
      }
    } finally {
      setIsSaving(false);
    }
  };

  const submitStatusChange = async (status: "ACTIVE" | "SUSPENDED" | "DEACTIVATED") => {
    setStatusError(null);
    setStatusMessage(null);

    if (status !== "ACTIVE" && statusReason.trim().length < 3) {
      setStatusError("Provide a reason of at least 3 characters.");
      return;
    }

    setIsUpdatingStatus(true);
    try {
      const updated = await apiRequest<Operator>(
        `/admin/operators/${operatorId}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({
            status,
            ...(status !== "ACTIVE" ? { reason: statusReason.trim() } : {}),
          }),
        }
      );
      setOperator(updated);
      setPendingStatus(null);
      setStatusReason("");
      setStatusMessage(
        status === "ACTIVE"
          ? "Operator reactivated. They can sign in again."
          : status === "SUSPENDED"
            ? "Operator suspended and active sessions revoked."
            : "Operator deactivated and active sessions revoked."
      );
    } catch (statusFailure) {
      setStatusError(
        statusFailure instanceof Error
          ? statusFailure.message
          : "Unable to update the operator status."
      );
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  if (isLoading) {
    return <LoadingState label="Loading operator..." />;
  }

  if (error || !operator) {
    return (
      <div>
        <div className="mb-4">
          <Link
            href="/dashboard/admin/operators"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-900"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Back to operators
          </Link>
        </div>
        <ErrorState
          message={error ?? "Operator not found."}
          onRetry={() => {
            setIsLoading(true);
            setError(null);
            setReloadKey((key) => key + 1);
          }}
        />
      </div>
    );
  }

  const branchIsInactive = operator.branch ? !operator.branch.isActive : false;

  return (
    <div>
      <div className="mb-4">
        <Link
          href="/dashboard/admin/operators"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to operators
        </Link>
      </div>

      <PageHeader
        title={operator.name}
        description="Review account details, change the assigned branch, and control login access."
        actions={
          <div className="flex items-center gap-2">
            <RoleBadge role="OPERATOR" />
            <StatusBadge status={operator.status} />
          </div>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-6">
          <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center gap-4 border-b border-slate-100 px-5 py-4">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-slate-900 text-sm font-semibold text-white">
                {getInitials(operator.name)}
              </span>
              <div className="min-w-0">
                <p className="truncate text-base font-semibold text-slate-900">
                  {operator.name}
                </p>
                <p className="truncate text-sm text-slate-500">{operator.email}</p>
              </div>
            </div>

            <dl className="grid gap-4 px-5 py-4 sm:grid-cols-2">
              <div className="flex items-start gap-2">
                <Mail className="mt-0.5 size-4 text-slate-400" aria-hidden="true" />
                <div className="min-w-0">
                  <dt className="text-xs text-slate-500">Email</dt>
                  <dd className="truncate text-sm font-medium text-slate-900">
                    {operator.email}
                  </dd>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <Phone className="mt-0.5 size-4 text-slate-400" aria-hidden="true" />
                <div>
                  <dt className="text-xs text-slate-500">Phone</dt>
                  <dd className="text-sm font-medium text-slate-900">
                    {formatPhone(operator.phone)}
                  </dd>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <Building2 className="mt-0.5 size-4 text-slate-400" aria-hidden="true" />
                <div>
                  <dt className="text-xs text-slate-500">Assigned branch</dt>
                  <dd className="text-sm font-medium text-slate-900">
                    {operator.branch ? operator.branch.name : "Unassigned"}
                    {operator.branch ? (
                      <span className="block text-xs font-normal text-slate-500">
                        {operator.branch.branchCode} · {operator.branch.district}
                      </span>
                    ) : null}
                  </dd>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <CalendarClock className="mt-0.5 size-4 text-slate-400" aria-hidden="true" />
                <div>
                  <dt className="text-xs text-slate-500">Last login</dt>
                  <dd className="text-sm font-medium text-slate-900">
                    {operator.lastLoginAt ? formatDateTime(operator.lastLoginAt) : "Never"}
                  </dd>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <UserRound className="mt-0.5 size-4 text-slate-400" aria-hidden="true" />
                <div>
                  <dt className="text-xs text-slate-500">Created</dt>
                  <dd className="text-sm font-medium text-slate-900">
                    {formatDateTime(operator.createdAt)}
                  </dd>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <UserCog className="mt-0.5 size-4 text-slate-400" aria-hidden="true" />
                <div>
                  <dt className="text-xs text-slate-500">Branch assigned</dt>
                  <dd className="text-sm font-medium text-slate-900">
                    {operator.branchAssignedAt
                      ? formatDateTime(operator.branchAssignedAt)
                      : "Not recorded"}
                  </dd>
                </div>
              </div>
            </dl>

            {operator.statusReason ? (
              <div className="mx-5 mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                <span className="font-semibold">Status reason:</span> {operator.statusReason}
              </div>
            ) : null}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-semibold text-slate-900">Edit operator</h2>
            <p className="mt-1 text-xs text-slate-500">
              Email and role are immutable here. Branch changes are audited.
            </p>

            {saveMessage ? (
              <div className="mt-4 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>{saveMessage}</span>
              </div>
            ) : null}
            {saveError ? (
              <div className="mt-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-700">
                <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>{saveError}</span>
              </div>
            ) : null}

            <form onSubmit={handleSave} noValidate className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="edit-operator-name">Full name</Label>
                <Input
                  id="edit-operator-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  className="h-9"
                  disabled={isSaving}
                  aria-invalid={Boolean(fieldErrors.name)}
                />
                {fieldErrors.name ? (
                  <p className="text-xs text-rose-600">{fieldErrors.name}</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-operator-phone">Phone</Label>
                <Input
                  id="edit-operator-phone"
                  type="tel"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  className="h-9"
                  disabled={isSaving}
                  aria-invalid={Boolean(fieldErrors.phone)}
                />
                {fieldErrors.phone ? (
                  <p className="text-xs text-rose-600">{fieldErrors.phone}</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-operator-branch">Assigned branch</Label>
                <Select
                  id="edit-operator-branch"
                  value={branchId}
                  onChange={(event) => setBranchId(event.target.value)}
                  className="h-9"
                  disabled={isSaving}
                  aria-invalid={Boolean(fieldErrors.branchId)}
                >
                  <option value="">Select a branch</option>
                  {selectableBranches.map((branch) => (
                    <option
                      key={branch._id}
                      value={branch._id}
                      disabled={!branch.isActive && branch._id !== operator.branch?._id}
                    >
                      {branch.name} ({branch.branchCode})
                      {branch.isActive ? "" : " — inactive"}
                    </option>
                  ))}
                </Select>
                {fieldErrors.branchId ? (
                  <p className="text-xs text-rose-600">{fieldErrors.branchId}</p>
                ) : null}
                {branchIsInactive ? (
                  <p className="text-xs text-amber-700">
                    The current branch is inactive. Assign an active branch to keep this account
                    usable.
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="edit-operator-reason">
                  Change reason <span className="text-xs font-normal text-slate-400">(optional)</span>
                </Label>
                <Textarea
                  id="edit-operator-reason"
                  value={editReason}
                  onChange={(event) => setEditReason(event.target.value)}
                  placeholder="For example: transferred to the Chattogram Agrabad branch"
                  maxLength={500}
                  disabled={isSaving}
                  className="min-h-16"
                />
              </div>

              <div className="sm:col-span-2">
                <Button
                  type="submit"
                  size="sm"
                  disabled={isSaving}
                  className="bg-emerald-600 text-white hover:bg-emerald-700"
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="size-3.5" aria-hidden="true" />
                      Save changes
                    </>
                  )}
                </Button>
              </div>
            </form>
          </section>
        </div>

        <aside className="space-y-4">
          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <KeyRound className="size-4 text-slate-400" aria-hidden="true" />
              Access control
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Suspended and deactivated accounts lose access immediately, including existing
              sessions.
            </p>

            {statusMessage ? (
              <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                {statusMessage}
              </div>
            ) : null}
            {statusError ? (
              <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {statusError}
              </div>
            ) : null}

            {operator.status === "ACTIVE" ? (
              <div className="mt-4 space-y-2">
                {pendingStatus === null ? (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="w-full justify-start border-amber-200 text-amber-800 hover:bg-amber-50"
                      onClick={() => {
                        setPendingStatus("SUSPENDED");
                        setStatusReason("");
                        setStatusError(null);
                        setStatusMessage(null);
                      }}
                    >
                      <ShieldAlert className="size-3.5" aria-hidden="true" />
                      Suspend operator
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="w-full justify-start border-rose-200 text-rose-700 hover:bg-rose-50"
                      onClick={() => {
                        setPendingStatus("DEACTIVATED");
                        setStatusReason("");
                        setStatusError(null);
                        setStatusMessage(null);
                      }}
                    >
                      <ShieldAlert className="size-3.5" aria-hidden="true" />
                      Deactivate operator
                    </Button>
                  </>
                ) : (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                    <p className="text-xs font-semibold text-slate-800">
                      {pendingStatus === "SUSPENDED" ? "Suspend" : "Deactivate"} this operator?
                    </p>
                    <p className="mt-1 text-[11px] leading-4 text-slate-500">
                      {pendingStatus === "SUSPENDED"
                        ? "The account is temporarily blocked. It can be reactivated later."
                        : "The account is closed. Sessions are revoked immediately."}
                    </p>
                    <Textarea
                      value={statusReason}
                      onChange={(event) => setStatusReason(event.target.value)}
                      placeholder="Reason (required, at least 3 characters)"
                      maxLength={500}
                      className="mt-2 min-h-16 bg-white"
                      disabled={isUpdatingStatus}
                    />
                    <div className="mt-2 flex items-center gap-2">
                      <Button
                        type="button"
                        size="xs"
                        variant={pendingStatus === "SUSPENDED" ? "secondary" : "destructive"}
                        disabled={isUpdatingStatus}
                        onClick={() => void submitStatusChange(pendingStatus)}
                      >
                        {isUpdatingStatus ? (
                          <Loader2 className="size-3 animate-spin" aria-hidden="true" />
                        ) : null}
                        Confirm
                      </Button>
                      <Button
                        type="button"
                        size="xs"
                        variant="ghost"
                        disabled={isUpdatingStatus}
                        onClick={() => {
                          setPendingStatus(null);
                          setStatusReason("");
                          setStatusError(null);
                        }}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-4 space-y-2">
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  This account cannot sign in while it is {operator.status.toLowerCase()}.
                </div>
                <Button
                  type="button"
                  size="sm"
                  className="w-full justify-start bg-emerald-600 text-white hover:bg-emerald-700"
                  disabled={isUpdatingStatus}
                  onClick={() => void submitStatusChange("ACTIVE")}
                >
                  {isUpdatingStatus ? (
                    <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <CheckCircle2 className="size-3.5" aria-hidden="true" />
                  )}
                  Reactivate operator
                </Button>
                {branchIsInactive ? (
                  <p className="text-[11px] text-rose-600">
                    Assign an active branch before reactivating this operator.
                  </p>
                ) : null}
              </div>
            )}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-start gap-2">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-700" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-slate-900">Audit trail</p>
                <p className="mt-1 text-xs leading-5 text-slate-500">
                  Operator creation, profile updates, branch reassignment, suspension,
                  deactivation, and reactivation are written to the append-only audit log.
                </p>
              </div>
            </div>
          </section>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-[11px] leading-5 text-slate-500">
            <p className="font-semibold text-slate-700">Temporary password limitation</p>
            <p className="mt-1">
              Better Auth does not provide a forced first-login password change in this setup.
              Share the temporary password securely and rotate it through the approved password
              reset process.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
