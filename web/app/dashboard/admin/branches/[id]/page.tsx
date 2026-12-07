'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  CalendarClock,
  CheckCircle2,
  Loader2,
  MapPin,
  Phone,
  Save,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';

import { PageHeader } from '@/components/dashboard/PageHeader';
import { StatusBadge } from '@/components/dashboard/Badges';
import { ErrorState, LoadingState } from '@/components/dashboard/DataState';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';

import { ApiError, apiRequest } from '@/lib/api';
import type { AdminBranch } from '@/lib/api-types';
import { formatDateTime, formatPhone } from '@/lib/format';
import { getDistrictsByDivisionId, getDivisionByDistrictName, SORTED_DIVISIONS } from '@/data/bd-locations';

type PendingStatus = 'INACTIVE' | null;

interface BranchDetail extends AdminBranch {
  address: string;
  area: string;
  deactivatedAt?: string | null;
  deactivatedByUserId?: string | null;
  updatedAt: string;
  createdAt: string;
}

const BD_PHONE_REGEX = /^(?:\+?88)?01[3-9]\d{8}$/;

const fieldFromApi = (field: string): string => {
  return field.startsWith('body.') ? field.slice(5) : field;
};

export default function AdminBranchDetailPage() {
  const params = useParams();
  const branchId = typeof params.id === 'string' ? params.id : '';

  const [branch, setBranch] = useState<BranchDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  // Editable fields
  const [branchCode, setBranchCode] = useState('');
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [divisionId, setDivisionId] = useState('');
  const [district, setDistrict] = useState('');
  const [area, setArea] = useState('');
  const [phone, setPhone] = useState('');
  const [editReason, setEditReason] = useState('');

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Branch status
  const [pendingStatus, setPendingStatus] = useState<PendingStatus>(null);
  const [statusReason, setStatusReason] = useState('');
  const [statusError, setStatusError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  // Load branch
  useEffect(() => {
    let cancelled = false;

    const loadBranch = async () => {
      if (!branchId) {
        setError('Invalid branch identifier.');
        setIsLoading(false);
        return;
      }

      try {
        const result = await apiRequest<BranchDetail>(`/branches/${branchId}`);

        if (cancelled) return;

        setBranch(result);
        setBranchCode(result.branchCode);
        setName(result.name);
        setAddress(result.address);
        setDistrict(result.district);
        setArea(result.area);
        setPhone(result.phone);

        const division = getDivisionByDistrictName(result.district);
        setDivisionId(division?.id ?? '');

        setError(null);
      } catch (loadError) {
        if (cancelled) return;

        setError(loadError instanceof Error ? loadError.message : 'Unable to load this branch.');
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    void loadBranch();

    return () => {
      cancelled = true;
    };
  }, [branchId, reloadKey]);

  const availableDistricts = useMemo(() => getDistrictsByDivisionId(divisionId), [divisionId]);

  const selectedDivision = SORTED_DIVISIONS.find((division) => division.id === divisionId);

  const selectedDistrict = availableDistricts.find((item) => item.name === district);

  const handleDivisionChange = (value: string) => {
    setDivisionId(value);
    setDistrict('');

    setFieldErrors((previous) => ({
      ...previous,
      division: '',
      district: '',
    }));
  };

  const validate = (): boolean => {
    const errors: Record<string, string> = {};

    const normalizedCode = branchCode.trim().toUpperCase();
    const trimmedName = name.trim();
    const trimmedAddress = address.trim();
    const trimmedArea = area.trim();
    const trimmedPhone = phone.trim();

    if (normalizedCode.length < 2 || normalizedCode.length > 20 || !/^[A-Z0-9_-]+$/.test(normalizedCode)) {
      errors.branchCode = 'Use 2–20 characters: uppercase letters, numbers, hyphens or underscores.';
    }

    if (trimmedName.length < 2 || trimmedName.length > 120) {
      errors.name = 'Branch name must be between 2 and 120 characters.';
    }

    if (trimmedAddress.length < 5 || trimmedAddress.length > 250) {
      errors.address = 'Address must be between 5 and 250 characters.';
    }

    if (!divisionId) {
      errors.division = 'Select a division.';
    }

    if (!district || !availableDistricts.some((item) => item.name === district)) {
      errors.district = 'Select a valid district.';
    }

    if (trimmedArea.length < 2 || trimmedArea.length > 100) {
      errors.area = 'Area must be between 2 and 100 characters.';
    }

    if (!BD_PHONE_REGEX.test(trimmedPhone)) {
      errors.phone = 'Enter a valid Bangladesh mobile number.';
    }

    setFieldErrors(errors);

    return Object.keys(errors).length === 0;
  };

  // Update branch
  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setSaveError(null);
    setSaveMessage(null);
    setFieldErrors({});

    if (!validate()) return;

    setIsSaving(true);

    try {
      const updated = await apiRequest<BranchDetail>(`/admin/branches/${branchId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          branchCode: branchCode.trim().toUpperCase(),
          name: name.trim(),
          address: address.trim(),
          district,
          area: area.trim(),
          phone: phone.trim(),
          ...(editReason.trim() ? { reason: editReason.trim() } : {}),
        }),
      });

      setBranch(updated);
      setBranchCode(updated.branchCode);
      setName(updated.name);
      setAddress(updated.address);
      setDistrict(updated.district);
      setArea(updated.area);
      setPhone(updated.phone);

      const division = getDivisionByDistrictName(updated.district);
      setDivisionId(division?.id ?? '');

      setEditReason('');
      setSaveMessage('Branch details updated successfully.');
    } catch (saveFailure) {
      if (saveFailure instanceof ApiError) {
        const nextFieldErrors: Record<string, string> = {};

        for (const detail of saveFailure.details) {
          nextFieldErrors[fieldFromApi(detail.field)] = detail.message;
        }

        setFieldErrors(nextFieldErrors);
        setSaveError(saveFailure.message);
      } else {
        setSaveError(saveFailure instanceof Error ? saveFailure.message : 'Unable to update the branch.');
      }
    } finally {
      setIsSaving(false);
    }
  };

  // Activate / deactivate branch
  const submitStatusChange = async (isActive: boolean) => {
    setStatusError(null);
    setStatusMessage(null);

    if (!isActive && statusReason.trim().length < 3) {
      setStatusError('Provide a reason of at least 3 characters.');
      return;
    }

    setIsUpdatingStatus(true);

    try {
      const updated = await apiRequest<BranchDetail>(`/branches/${branchId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          isActive,
          ...(!isActive ? { reason: statusReason.trim() } : {}),
        }),
      });

      setBranch(updated);
      setPendingStatus(null);
      setStatusReason('');

      setStatusMessage(isActive ? 'Branch reactivated successfully.' : 'Branch deactivated successfully.');
    } catch (statusFailure) {
      setStatusError(statusFailure instanceof Error ? statusFailure.message : 'Unable to update branch status.');
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  if (isLoading) {
    return <LoadingState label="Loading branch..." />;
  }

  if (error || !branch) {
    return (
      <div>
        <div className="mb-4">
          <Link
            href="/dashboard/admin/branches"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-900"
          >
            <ArrowLeft className="size-4" />
            Back to branches
          </Link>
        </div>

        <ErrorState
          message={error ?? 'Branch not found.'}
          onRetry={() => {
            setIsLoading(true);
            setError(null);
            setReloadKey((key) => key + 1);
          }}
        />
      </div>
    );
  }

  return (
    <div>
      <div className="mb-4">
        <Link
          href="/dashboard/admin/branches"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft className="size-4" />
          Back to branches
        </Link>
      </div>

      <PageHeader
        title={branch.name}
        description="Review branch information, update its location and contact details, and control branch availability."
        actions={
          <div className="flex items-center gap-2">
            <StatusBadge status={branch.isActive ? 'ACTIVE' : 'INACTIVE'} />
          </div>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-6">
          {/* Branch overview */}
          <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center gap-4 border-b border-slate-100 px-5 py-4">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
                <Building2 className="size-6" />
              </span>

              <div className="min-w-0">
                <p className="truncate text-base font-semibold text-slate-900">{branch.name}</p>
                <p className="text-sm text-slate-500">{branch.branchCode}</p>
              </div>
            </div>

            <dl className="grid gap-4 px-5 py-4 sm:grid-cols-2">
              <div className="flex items-start gap-2">
                <MapPin className="mt-0.5 size-4 text-slate-400" />
                <div>
                  <dt className="text-xs text-slate-500">District</dt>
                  <dd className="text-sm font-medium text-slate-900">{branch.district}</dd>
                </div>
              </div>

              <div className="flex items-start gap-2">
                <MapPin className="mt-0.5 size-4 text-slate-400" />
                <div>
                  <dt className="text-xs text-slate-500">Area</dt>
                  <dd className="text-sm font-medium text-slate-900">{branch.area}</dd>
                </div>
              </div>

              <div className="flex items-start gap-2">
                <Phone className="mt-0.5 size-4 text-slate-400" />
                <div>
                  <dt className="text-xs text-slate-500">Phone</dt>
                  <dd className="text-sm font-medium text-slate-900">{formatPhone(branch.phone)}</dd>
                </div>
              </div>

              <div className="flex items-start gap-2">
                <CalendarClock className="mt-0.5 size-4 text-slate-400" />
                <div>
                  <dt className="text-xs text-slate-500">Created</dt>
                  <dd className="text-sm font-medium text-slate-900">{formatDateTime(branch.createdAt)}</dd>
                </div>
              </div>

              <div className="flex items-start gap-2 sm:col-span-2">
                <MapPin className="mt-0.5 size-4 text-slate-400" />
                <div>
                  <dt className="text-xs text-slate-500">Full address</dt>
                  <dd className="text-sm font-medium text-slate-900">{branch.address}</dd>
                </div>
              </div>

              <div className="flex items-start gap-2 sm:col-span-2">
                <CalendarClock className="mt-0.5 size-4 text-slate-400" />
                <div>
                  <dt className="text-xs text-slate-500">Last updated</dt>
                  <dd className="text-sm font-medium text-slate-900">{formatDateTime(branch.updatedAt)}</dd>
                </div>
              </div>
            </dl>

            {branch.deactivatedAt ? (
              <div className="mx-5 mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                Deactivated on: {formatDateTime(branch.deactivatedAt)}
              </div>
            ) : null}
          </section>

          {/* Edit branch */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-semibold text-slate-900">Edit branch</h2>

            <p className="mt-1 text-xs text-slate-500">Update branch details. Branch code must remain unique.</p>

            {saveMessage ? (
              <div className="mt-4 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
                <span>{saveMessage}</span>
              </div>
            ) : null}

            {saveError ? (
              <div className="mt-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-700">
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span>{saveError}</span>
              </div>
            ) : null}

            <form onSubmit={handleSave} noValidate className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="edit-branch-code">Branch code</Label>
                <Input
                  id="edit-branch-code"
                  value={branchCode}
                  onChange={(event) => setBranchCode(event.target.value)}
                  maxLength={20}
                  className="h-9 uppercase"
                  disabled={isSaving}
                  aria-invalid={Boolean(fieldErrors.branchCode)}
                />
                {fieldErrors.branchCode ? <p className="text-xs text-rose-600">{fieldErrors.branchCode}</p> : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-branch-name">Branch name</Label>
                <Input
                  id="edit-branch-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  maxLength={120}
                  className="h-9"
                  disabled={isSaving}
                  aria-invalid={Boolean(fieldErrors.name)}
                />
                {fieldErrors.name ? <p className="text-xs text-rose-600">{fieldErrors.name}</p> : null}
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="edit-branch-address">Full address</Label>
                <Input
                  id="edit-branch-address"
                  value={address}
                  onChange={(event) => setAddress(event.target.value)}
                  maxLength={250}
                  className="h-9"
                  disabled={isSaving}
                  aria-invalid={Boolean(fieldErrors.address)}
                />
                {fieldErrors.address ? <p className="text-xs text-rose-600">{fieldErrors.address}</p> : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-branch-division">Division</Label>
                <Select
                  id="edit-branch-division"
                  value={divisionId}
                  onChange={(event) => handleDivisionChange(event.target.value)}
                  className="h-9"
                  disabled={isSaving}
                  aria-invalid={Boolean(fieldErrors.division)}
                >
                  <option value="">Select division</option>
                  {SORTED_DIVISIONS.map((division) => (
                    <option key={division.id} value={division.id}>
                      {division.name} ({division.bn_name})
                    </option>
                  ))}
                </Select>
                {fieldErrors.division ? <p className="text-xs text-rose-600">{fieldErrors.division}</p> : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-branch-district">District</Label>
                <Select
                  id="edit-branch-district"
                  value={district}
                  onChange={(event) => setDistrict(event.target.value)}
                  className="h-9"
                  disabled={isSaving || !divisionId}
                  aria-invalid={Boolean(fieldErrors.district)}
                >
                  <option value="">Select district</option>
                  {availableDistricts.map((item) => (
                    <option key={item.id} value={item.name}>
                      {item.name} ({item.bn_name})
                    </option>
                  ))}
                </Select>
                {fieldErrors.district ? <p className="text-xs text-rose-600">{fieldErrors.district}</p> : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-branch-area">Area / Locality</Label>
                <Input
                  id="edit-branch-area"
                  value={area}
                  onChange={(event) => setArea(event.target.value)}
                  maxLength={100}
                  className="h-9"
                  disabled={isSaving}
                  aria-invalid={Boolean(fieldErrors.area)}
                />
                {fieldErrors.area ? <p className="text-xs text-rose-600">{fieldErrors.area}</p> : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-branch-phone">Phone</Label>
                <Input
                  id="edit-branch-phone"
                  type="tel"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  className="h-9"
                  disabled={isSaving}
                  aria-invalid={Boolean(fieldErrors.phone)}
                />
                {fieldErrors.phone ? <p className="text-xs text-rose-600">{fieldErrors.phone}</p> : null}
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="edit-branch-reason">
                  Change reason <span className="text-xs font-normal text-slate-400">(optional)</span>
                </Label>
                <Textarea
                  id="edit-branch-reason"
                  value={editReason}
                  onChange={(event) => setEditReason(event.target.value)}
                  placeholder="For example: Updated branch contact information"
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
                      <Loader2 className="size-3.5 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="size-3.5" />
                      Save changes
                    </>
                  )}
                </Button>
              </div>
            </form>
          </section>
        </div>

        {/* Sidebar */}
        <aside className="space-y-4">
          {/* Branch status */}
          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <ShieldCheck className="size-4 text-slate-400" />
              Branch status
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              Manage branch availability and operator assignment eligibility.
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

            <div className="mt-4 space-y-2">
              {branch.isActive ? (
                pendingStatus === null ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-full justify-start border-rose-200 text-rose-700 hover:bg-rose-50"
                    onClick={() => {
                      setPendingStatus('INACTIVE');
                      setStatusReason('');
                      setStatusError(null);
                      setStatusMessage(null);
                    }}
                  >
                    <ShieldAlert className="size-3.5" />
                    Deactivate branch
                  </Button>
                ) : (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                    <p className="text-xs font-semibold text-slate-800">Deactivate this branch?</p>

                    <p className="mt-1 text-[11px] leading-4 text-slate-500">
                      Operators assigned to this branch may lose access according to your backend access-control rules.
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
                        size="sm"
                        variant="destructive"
                        disabled={isUpdatingStatus}
                        onClick={() => void submitStatusChange(false)}
                      >
                        {isUpdatingStatus ? <Loader2 className="size-3 animate-spin" /> : null}
                        Confirm
                      </Button>

                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={isUpdatingStatus}
                        onClick={() => {
                          setPendingStatus(null);
                          setStatusReason('');
                          setStatusError(null);
                        }}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                )
              ) : (
                <>
                  <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                    This branch is inactive and cannot receive new operator assignments.
                  </div>

                  <Button
                    type="button"
                    size="sm"
                    className="w-full justify-start bg-emerald-600 text-white hover:bg-emerald-700"
                    disabled={isUpdatingStatus}
                    onClick={() => void submitStatusChange(true)}
                  >
                    {isUpdatingStatus ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="size-3.5" />
                    )}
                    Reactivate branch
                  </Button>
                </>
              )}
            </div>
          </section>

          {/* Branch guidelines */}
          <section className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
            <div className="flex items-start gap-2">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-700" />

              <div>
                <p className="text-sm font-semibold text-emerald-900">Branch management rules</p>

                <ul className="mt-2 space-y-1.5 text-xs leading-5 text-emerald-800">
                  <li>Branch codes must be unique.</li>
                  <li>Only active branches should receive new operators.</li>
                  <li>Deactivation should be recorded in the audit log.</li>
                  <li>Reactivation restores branch availability.</li>
                  <li>Branch deletion should be avoided when historical records exist.</li>
                </ul>
              </div>
            </div>
          </section>

          {/* Audit information */}
          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-start gap-2">
              <CalendarClock className="mt-0.5 size-4 shrink-0 text-slate-500" />

              <div>
                <p className="text-sm font-semibold text-slate-900">Audit trail</p>
                <p className="mt-1 text-xs leading-5 text-slate-500">
                  Branch creation, profile updates, activation, and deactivation should be recorded in your append-only
                  audit log.
                </p>
              </div>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
