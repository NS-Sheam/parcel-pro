'use client';

import { FormEvent, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, ArrowLeft, Building2, CheckCircle2, Loader2, MapPin, Plus, ShieldCheck } from 'lucide-react';

import { PageHeader } from '@/components/dashboard/PageHeader';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { ApiError, apiRequest } from '@/lib/api';
import { getDistrictsByDivisionId, SORTED_DIVISIONS } from '@/data/bd-locations';

const BD_PHONE_REGEX = /^(?:\+?88)?01[3-9]\d{8}$/;

const fieldFromApi = (field: string): string => {
  return field.startsWith('body.') ? field.slice(5) : field;
};

interface CreatedBranch {
  _id: string;
}

export default function CreateBranchPage() {
  const router = useRouter();

  const [branchCode, setBranchCode] = useState('');
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [divisionId, setDivisionId] = useState('');
  const [district, setDistrict] = useState('');
  const [area, setArea] = useState('');
  const [phone, setPhone] = useState('');

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const availableDistricts = useMemo(() => getDistrictsByDivisionId(divisionId), [divisionId]);

  const selectedDivision = SORTED_DIVISIONS.find((division) => division.id === divisionId);

  const selectedDistrict = availableDistricts.find((item) => item.name === district);

  const validate = (): boolean => {
    const errors: Record<string, string> = {};

    const normalizedCode = branchCode.trim().toUpperCase();
    const trimmedName = name.trim();
    const trimmedAddress = address.trim();
    const trimmedArea = area.trim();
    const trimmedPhone = phone.trim();

    if (normalizedCode.length < 2 || normalizedCode.length > 20) {
      errors.branchCode = 'Branch code must be between 2 and 20 characters.';
    } else if (!/^[A-Z0-9_-]+$/.test(normalizedCode)) {
      errors.branchCode = 'Use only uppercase letters, numbers, hyphens and underscores.';
    }

    if (trimmedName.length < 2 || trimmedName.length > 120) {
      errors.name = 'Branch name must be between 2 and 120 characters.';
    }

    if (trimmedAddress.length < 5 || trimmedAddress.length > 250) {
      errors.address = 'Address must be between 5 and 250 characters.';
    }

    if (!divisionId) {
      errors.division = 'Please select a division.';
    }

    if (!district) {
      errors.district = 'Please select a district.';
    } else if (!availableDistricts.some((item) => item.name === district)) {
      errors.district = 'Select a valid district for the chosen division.';
    }

    if (trimmedArea.length < 2 || trimmedArea.length > 100) {
      errors.area = 'Area must be between 2 and 100 characters.';
    }

    if (!BD_PHONE_REGEX.test(trimmedPhone)) {
      errors.phone = 'Enter a valid Bangladesh mobile number (e.g. 017XXXXXXXX).';
    }

    setFieldErrors(errors);

    return Object.keys(errors).length === 0;
  };

  const handleDivisionChange = (value: string) => {
    setDivisionId(value);
    setDistrict('');

    setFieldErrors((previous) => ({
      ...previous,
      division: '',
      district: '',
    }));
  };

  const handleDistrictChange = (value: string) => {
    setDistrict(value);

    setFieldErrors((previous) => ({
      ...previous,
      district: '',
    }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setErrorMessage(null);

    if (!validate()) {
      return;
    }

    setIsSubmitting(true);

    try {
      const created = await apiRequest<CreatedBranch>('/branches', {
        method: 'POST',
        body: JSON.stringify({
          branchCode: branchCode.trim().toUpperCase(),
          name: name.trim(),
          address: address.trim(),
          district,
          area: area.trim(),
          phone: phone.trim(),
        }),
      });

      router.push(`/dashboard/admin/branches/${created._id}`);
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
        setErrorMessage(error instanceof Error ? error.message : 'Unable to create the branch.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const normalizedCode = branchCode.trim().toUpperCase();

  return (
    <div>
      <div className="mb-4">
        <Link
          href="/dashboard/admin/branches"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to branches
        </Link>
      </div>

      <PageHeader
        title="Create branch"
        description="Register a new branch, configure its location, and add its official contact information."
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

          <div className="space-y-5">
            {/* Branch information */}
            <section>
              <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Building2 className="size-4 text-slate-400" />
                Branch information
              </h2>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="branch-code">Branch code</Label>
                  <Input
                    id="branch-code"
                    value={branchCode}
                    onChange={(event) => setBranchCode(event.target.value)}
                    placeholder="DHK-001"
                    maxLength={20}
                    className="h-9 uppercase"
                    aria-invalid={Boolean(fieldErrors.branchCode)}
                    disabled={isSubmitting}
                  />
                  {fieldErrors.branchCode ? (
                    <p className="text-xs text-rose-600">{fieldErrors.branchCode}</p>
                  ) : (
                    <p className="text-xs text-slate-500">Unique identifier for this branch.</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="branch-name">Branch name</Label>
                  <Input
                    id="branch-name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Dhaka Main Branch"
                    maxLength={120}
                    autoComplete="organization"
                    className="h-9"
                    aria-invalid={Boolean(fieldErrors.name)}
                    disabled={isSubmitting}
                  />
                  {fieldErrors.name ? <p className="text-xs text-rose-600">{fieldErrors.name}</p> : null}
                </div>
              </div>
            </section>

            <div className="border-t border-slate-100" />

            {/* Location information */}
            <section>
              <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900">
                <MapPin className="size-4 text-slate-400" />
                Location information
              </h2>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="branch-address">Full address</Label>
                  <Input
                    id="branch-address"
                    value={address}
                    onChange={(event) => setAddress(event.target.value)}
                    placeholder="House 12, Road 5, Sector 10, Uttara"
                    maxLength={250}
                    autoComplete="street-address"
                    className="h-9"
                    aria-invalid={Boolean(fieldErrors.address)}
                    disabled={isSubmitting}
                  />
                  {fieldErrors.address ? <p className="text-xs text-rose-600">{fieldErrors.address}</p> : null}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="branch-division">Division</Label>
                  <Select
                    id="branch-division"
                    value={divisionId}
                    onChange={(event) => handleDivisionChange(event.target.value)}
                    className="h-9"
                    aria-invalid={Boolean(fieldErrors.division)}
                    disabled={isSubmitting}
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
                  <Label htmlFor="branch-district">District</Label>
                  <Select
                    id="branch-district"
                    value={district}
                    onChange={(event) => handleDistrictChange(event.target.value)}
                    className="h-9"
                    aria-invalid={Boolean(fieldErrors.district)}
                    disabled={isSubmitting || !divisionId}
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

                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="branch-area">Area / Locality</Label>
                  <Input
                    id="branch-area"
                    value={area}
                    onChange={(event) => setArea(event.target.value)}
                    placeholder="Uttara, Sector 10"
                    maxLength={100}
                    className="h-9"
                    aria-invalid={Boolean(fieldErrors.area)}
                    disabled={isSubmitting}
                  />
                  {fieldErrors.area ? (
                    <p className="text-xs text-rose-600">{fieldErrors.area}</p>
                  ) : (
                    <p className="text-xs text-slate-500">Enter the local area or neighborhood.</p>
                  )}
                </div>
              </div>
            </section>

            <div className="border-t border-slate-100" />

            {/* Contact information */}
            <section>
              <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900">
                <CheckCircle2 className="size-4 text-slate-400" />
                Contact information
              </h2>

              <div className="space-y-1.5">
                <Label htmlFor="branch-phone">Branch phone number</Label>
                <Input
                  id="branch-phone"
                  type="tel"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  placeholder="017XXXXXXXX"
                  autoComplete="tel"
                  className="h-9"
                  aria-invalid={Boolean(fieldErrors.phone)}
                  disabled={isSubmitting}
                />
                {fieldErrors.phone ? (
                  <p className="text-xs text-rose-600">{fieldErrors.phone}</p>
                ) : (
                  <p className="text-xs text-slate-500">Use a valid Bangladesh mobile number.</p>
                )}
              </div>
            </section>
          </div>

          <div className="mt-5 flex flex-col gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-slate-500">Branch code must be unique across all branches.</p>

            <div className="flex items-center gap-2">
              <Link
                href="/dashboard/admin/branches"
                className={buttonVariants({
                  variant: 'outline',
                  size: 'sm',
                })}
              >
                Cancel
              </Link>

              <Button
                type="submit"
                size="sm"
                disabled={isSubmitting}
                className="bg-emerald-600 text-white hover:bg-emerald-700"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" />
                    Creating...
                  </>
                ) : (
                  <>
                    <Plus className="size-3.5" />
                    Create branch
                  </>
                )}
              </Button>
            </div>
          </div>
        </form>

        {/* Preview and information */}
        <aside className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Building2 className="size-4 text-slate-400" />
              Branch preview
            </h2>

            <div className="mt-3 rounded-lg bg-slate-50 p-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">{name.trim() || 'Branch name'}</p>
                  <p className="mt-1 text-xs text-slate-500">{normalizedCode || 'BRANCH-CODE'}</p>
                </div>
                <Building2 className="size-8 shrink-0 text-slate-300" />
              </div>
            </div>

            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Division</dt>
                <dd className="text-right font-medium text-slate-900">{selectedDivision?.name || '—'}</dd>
              </div>

              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">District</dt>
                <dd className="text-right font-medium text-slate-900">{selectedDistrict?.name || '—'}</dd>
              </div>

              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Area</dt>
                <dd className="text-right font-medium text-slate-900">{area.trim() || '—'}</dd>
              </div>

              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Phone</dt>
                <dd className="text-right font-medium text-slate-900">{phone.trim() || '—'}</dd>
              </div>

              <div className="border-t border-slate-100 pt-3">
                <dt className="text-slate-500">Address</dt>
                <dd className="mt-1 font-medium text-slate-900">{address.trim() || 'No address provided'}</dd>
              </div>
            </dl>
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
            <div className="flex items-start gap-2">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-700" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-emerald-900">Branch management guidelines</p>
                <ul className="mt-2 space-y-1.5 text-xs leading-5 text-emerald-800">
                  <li>Every branch must have a unique branch code.</li>
                  <li>Branch location must include a valid division and district.</li>
                  <li>Each branch must have an official contact number.</li>
                  <li>Operators can be assigned to active branches only.</li>
                  <li>Branch activation and deactivation are managed separately.</li>
                </ul>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
