"use client";

import { FormEvent, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Mail,
  Save,
  ShieldCheck,
  UserCircle,
} from "lucide-react";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { RoleBadge, StatusBadge } from "@/components/dashboard/Badges";
import { ErrorState, LoadingState } from "@/components/dashboard/DataState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError, apiRequest } from "@/lib/api";
import type { AuthMe } from "@/lib/api-types";
import { formatDateTime, getInitials } from "@/lib/format";

const BD_PHONE_REGEX = /^(?:\+?88)?01[3-9]\d{8}$/;

const fieldFromApi = (field: string): string => {
  return field.startsWith("body.") ? field.slice(5) : field;
};

export default function CustomerProfilePage() {
  const [profile, setProfile] = useState<AuthMe | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [image, setImage] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      try {
        const result = await apiRequest<AuthMe>("/auth/me");
        if (cancelled) return;
        setProfile(result);
        setName(result.name);
        setPhone(result.phone ?? "");
        setImage(result.image ?? "");
        setLoadError(null);
      } catch (error) {
        if (cancelled) return;
        setLoadError(
          error instanceof Error ? error.message : "Unable to load your profile."
        );
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaveError(null);
    setSaveMessage(null);
    setFieldErrors({});

    const errors: Record<string, string> = {};
    if (name.trim().length < 2 || name.trim().length > 100) {
      errors.name = "Name must be between 2 and 100 characters.";
    }
    if (phone.trim() && !BD_PHONE_REGEX.test(phone.trim())) {
      errors.phone = "Enter a valid Bangladesh mobile number (e.g. 017XXXXXXXX).";
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setIsSaving(true);
    try {
      const updated = await apiRequest<AuthMe>("/auth/me", {
        method: "PATCH",
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim() ? phone.trim() : null,
          image: image.trim() ? image.trim() : null,
        }),
      });
      setProfile(updated);
      setName(updated.name);
      setPhone(updated.phone ?? "");
      setImage(updated.image ?? "");
      setSaveMessage("Profile updated successfully.");
    } catch (error) {
      if (error instanceof ApiError) {
        const nextFieldErrors: Record<string, string> = {};
        for (const detail of error.details) {
          nextFieldErrors[fieldFromApi(detail.field)] = detail.message;
        }
        setFieldErrors(nextFieldErrors);
        setSaveError(error.message);
      } else {
        setSaveError(
          error instanceof Error ? error.message : "Unable to update your profile."
        );
      }
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return <LoadingState label="Loading your profile..." />;
  }

  if (loadError || !profile) {
    return (
      <ErrorState
        message={loadError ?? "Profile not found."}
        onRetry={() => {
          setIsLoading(true);
          setLoadError(null);
          setReloadKey((key) => key + 1);
        }}
      />
    );
  }

  return (
    <div>
      <PageHeader
        title="My profile"
        description="Keep your contact details current. Your role, status, and account ownership are server-managed."
        actions={
          <div className="flex items-center gap-2">
            <RoleBadge role={profile.role} />
            <StatusBadge status={profile.status} />
          </div>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <form
          onSubmit={handleSubmit}
          noValidate
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          {saveMessage ? (
            <div className="mb-4 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{saveMessage}</span>
            </div>
          ) : null}
          {saveError ? (
            <div className="mb-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-700">
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{saveError}</span>
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="profile-name">Full name</Label>
              <Input
                id="profile-name"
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

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="profile-email">Email address</Label>
              <Input
                id="profile-email"
                value={profile.email}
                readOnly
                disabled
                className="h-9 bg-slate-50"
              />
              <p className="text-xs text-slate-500">
                Email changes are not available in this milestone.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="profile-phone">Phone number</Label>
              <Input
                id="profile-phone"
                type="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="017XXXXXXXX"
                className="h-9"
                disabled={isSaving}
                aria-invalid={Boolean(fieldErrors.phone)}
              />
              {fieldErrors.phone ? (
                <p className="text-xs text-rose-600">{fieldErrors.phone}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="profile-image">Profile image URL</Label>
              <Input
                id="profile-image"
                value={image}
                onChange={(event) => setImage(event.target.value)}
                placeholder="https://i.ibb.co/..."
                className="h-9"
                disabled={isSaving}
                aria-invalid={Boolean(fieldErrors.image)}
              />
              {fieldErrors.image ? (
                <p className="text-xs text-rose-600">{fieldErrors.image}</p>
              ) : null}
            </div>
          </div>

          <div className="mt-5 border-t border-slate-100 pt-4">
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
                  Save profile
                </>
              )}
            </Button>
          </div>
        </form>

        <aside className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-3">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-sm font-semibold text-white">
                {getInitials(profile.name)}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900">{profile.name}</p>
                <p className="truncate text-xs text-slate-500">{profile.email}</p>
              </div>
            </div>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Role</dt>
                <dd className="font-medium text-slate-900">Customer</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Status</dt>
                <dd className="font-medium text-slate-900">{profile.status}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Last login</dt>
                <dd className="text-right font-medium text-slate-900">
                  {profile.lastLoginAt ? formatDateTime(profile.lastLoginAt) : "Not recorded"}
                </dd>
              </div>
            </dl>
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
            <div className="flex items-start gap-2">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-700" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-emerald-900">What you can change</p>
                <p className="mt-1 text-xs leading-5 text-emerald-800">
                  Only your name, phone, and profile image. Role, account status, verification,
                  and ownership are never accepted from the browser.
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs leading-5 text-slate-500">
            <div className="flex items-center gap-2 font-semibold text-slate-700">
              <Mail className="size-3.5" aria-hidden="true" />
              Need to change your email?
            </div>
            <p className="mt-1">
              Email changes are intentionally disabled here. They require a dedicated verified
              change-email flow to prevent account takeover.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs leading-5 text-slate-500">
            <div className="flex items-center gap-2 font-semibold text-slate-700">
              <UserCircle className="size-3.5" aria-hidden="true" />
              Account ownership
            </div>
            <p className="mt-1">
              Customer data is scoped to your authenticated user ID. You cannot view another
              customer&apos;s parcels, payments, or profile.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
