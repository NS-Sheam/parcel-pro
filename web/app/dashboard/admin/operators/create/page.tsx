'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, ArrowLeft, Building2, Eye, EyeOff, Loader2, ShieldCheck, UserPlus } from 'lucide-react';
import { PageHeader } from '@/components/dashboard/PageHeader';
import { ErrorState, LoadingState } from '@/components/dashboard/DataState';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { ApiError, apiRequest } from '@/lib/api';
import type { AdminBranch, Operator } from '@/lib/api-types';
import { formatPhone } from '@/lib/format';

const BD_PHONE_REGEX = /^(?:\+?88)?01[3-9]\d{8}$/;

const fieldFromApi = (field: string): string => {
  return field.startsWith('body.') ? field.slice(5) : field;
};

export default function CreateOperatorPage() {
  const router = useRouter();
  const [branches, setBranches] = useState<AdminBranch[]>([]);
  const [branchesLoading, setBranchesLoading] = useState(true);
  const [branchesError, setBranchesError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [branchId, setBranchId] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const loadBranches = async () => {
      setBranchesLoading(true);
      setBranchesError(null);
      try {
        const result = await apiRequest<AdminBranch[]>('/admin/branches');
        if (!cancelled) {
          setBranches(result);
        }
      } catch (error) {
        if (!cancelled) {
          setBranchesError(error instanceof Error ? error.message : 'Unable to load branches.');
        }
      } finally {
        if (!cancelled) {
          setBranchesLoading(false);
        }
      }
    };

    void loadBranches();
    return () => {
      cancelled = true;
    };
  }, []);

  const activeBranches = branches.filter((branch) => branch.isActive);

  const validate = (): boolean => {
    const errors: Record<string, string> = {};
    const trimmedName = name.trim();
    const normalizedEmail = email.trim().toLowerCase();
    const trimmedPhone = phone.trim();

    if (trimmedName.length < 2 || trimmedName.length > 100) {
      errors.name = 'Full name must be between 2 and 100 characters.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      errors.email = 'Enter a valid email address.';
    }
    if (!BD_PHONE_REGEX.test(trimmedPhone)) {
      errors.phone = 'Enter a valid Bangladesh mobile number (e.g. 017XXXXXXXX).';
    }
    if (password.length < 8 || password.length > 128) {
      errors.password = 'Password must be between 8 and 128 characters.';
    }
    if (password !== confirmPassword) {
      errors.confirmPassword = 'Passwords do not match.';
    }
    if (!branchId) {
      errors.branchId = 'Select an active branch.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);

    if (!validate()) {
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await apiRequest<Operator>('/admin/operators', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          phone: phone.trim(),
          password,
          branchId,
        }),
      });

      router.push(`/dashboard/admin/operators/${created._id}`);
      router.refresh();
    } catch (error) {
      if (error instanceof ApiError) {
        const nextFieldErrors: Record<string, string> = {};
        for (const detail of error.details) {
          nextFieldErrors[fieldFromApi(detail.field)] = detail.message;
        }
        setFieldErrors(nextFieldErrors);
        setErrorMessage(error.message);
      } else {
        setErrorMessage(error instanceof Error ? error.message : 'Unable to create the operator.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedBranch = activeBranches.find((branch) => branch._id === branchId);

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
        title="Create operator"
        description="Create a staff account, assign exactly one active branch, and share the temporary credentials securely."
      />

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <form onSubmit={handleSubmit} noValidate className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          {errorMessage ? (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-700"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="operator-name">Full name</Label>
              <Input
                id="operator-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Karim Hasan"
                autoComplete="name"
                className="h-9"
                aria-invalid={Boolean(fieldErrors.name)}
                disabled={isSubmitting}
              />
              {fieldErrors.name ? <p className="text-xs text-rose-600">{fieldErrors.name}</p> : null}
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="operator-email">Email address</Label>
              <Input
                id="operator-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="karim.dhk01@banglaexpress.com"
                autoComplete="email"
                className="h-9"
                aria-invalid={Boolean(fieldErrors.email)}
                disabled={isSubmitting}
              />
              {fieldErrors.email ? <p className="text-xs text-rose-600">{fieldErrors.email}</p> : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="operator-phone">Phone number</Label>
              <Input
                id="operator-phone"
                type="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="017XXXXXXXX"
                autoComplete="tel"
                className="h-9"
                aria-invalid={Boolean(fieldErrors.phone)}
                disabled={isSubmitting}
              />
              {fieldErrors.phone ? <p className="text-xs text-rose-600">{fieldErrors.phone}</p> : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="operator-branch">Assigned branch</Label>
              <Select
                id="operator-branch"
                value={branchId}
                onChange={(event) => setBranchId(event.target.value)}
                className="h-9"
                aria-invalid={Boolean(fieldErrors.branchId)}
                disabled={isSubmitting || branchesLoading}
              >
                <option value="">Select an active branch</option>
                {activeBranches.map((branch) => (
                  <option key={branch._id} value={branch._id}>
                    {branch.name} ({branch.branchCode}) · {branch.district}
                  </option>
                ))}
              </Select>
              {fieldErrors.branchId ? <p className="text-xs text-rose-600">{fieldErrors.branchId}</p> : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="operator-password">Temporary password</Label>
              <div className="relative">
                <Input
                  id="operator-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="At least 8 characters"
                  autoComplete="new-password"
                  className="h-9 pr-9"
                  aria-invalid={Boolean(fieldErrors.password)}
                  disabled={isSubmitting}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <EyeOff className="size-4" aria-hidden="true" />
                  ) : (
                    <Eye className="size-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {fieldErrors.password ? <p className="text-xs text-rose-600">{fieldErrors.password}</p> : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="operator-confirm-password">Confirm password</Label>
              <Input
                id="operator-confirm-password"
                type={showPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                placeholder="Re-enter the temporary password"
                autoComplete="new-password"
                className="h-9"
                aria-invalid={Boolean(fieldErrors.confirmPassword)}
                disabled={isSubmitting}
              />
              {fieldErrors.confirmPassword ? (
                <p className="text-xs text-rose-600">{fieldErrors.confirmPassword}</p>
              ) : null}
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-slate-500">
              The password is hashed by Better Auth and never returned by the API.
            </p>
            <div className="flex items-center gap-2">
              <Link href="/dashboard/admin/operators" className={buttonVariants({ variant: 'outline', size: 'sm' })}>
                Cancel
              </Link>
              <Button
                type="submit"
                size="sm"
                disabled={isSubmitting || branchesLoading || activeBranches.length === 0}
                className="bg-emerald-600 text-white hover:bg-emerald-700"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                    Creating...
                  </>
                ) : (
                  <>
                    <UserPlus className="size-3.5" aria-hidden="true" />
                    Create operator
                  </>
                )}
              </Button>
            </div>
          </div>
        </form>

        <aside className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Building2 className="size-4 text-slate-400" aria-hidden="true" />
              Assignment preview
            </h2>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Branch</dt>
                <dd className="text-right font-medium text-slate-900">
                  {selectedBranch ? selectedBranch.name : 'Not selected'}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">District</dt>
                <dd className="text-right font-medium text-slate-900">
                  {selectedBranch ? selectedBranch.district : '—'}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Branch phone</dt>
                <dd className="text-right font-medium text-slate-900">
                  {selectedBranch ? formatPhone(selectedBranch.phone) : '—'}
                </dd>
              </div>
            </dl>
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
            <div className="flex items-start gap-2">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-700" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-emerald-900">Operator boundaries</p>
                <ul className="mt-2 space-y-1.5 text-xs leading-5 text-emerald-800">
                  <li>Operators cannot create other operators.</li>
                  <li>Each operator is scoped to exactly one branch.</li>
                  <li>Only an active branch can be assigned.</li>
                  <li>Suspending or deactivating removes active sessions.</li>
                </ul>
              </div>
            </div>
          </div>

          {branchesLoading ? <LoadingState label="Loading branches..." /> : null}
          {!branchesLoading && branchesError ? <ErrorState message={branchesError} /> : null}
          {!branchesLoading && !branchesError && activeBranches.length === 0 ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
              No active branches are available. An Admin must create or reactivate a branch before an operator can be
              assigned.
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
