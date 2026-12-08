'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  ArrowLeft,
  Building2,
  Calculator,
  CheckCircle2,
  Loader2,
  MapPin,
  Package,
  Truck,
} from 'lucide-react';
import { toast } from 'sonner';

import { apiRequest, ApiError } from '@/lib/api';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

interface Branch {
  _id: string;
  name: string;
  branchCode: string;
  district: string;
  isActive?: boolean;
}

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

interface CreatedParcel {
  _id: string;
  trackingId: string;
}

type PaymentMethod = 'PREPAID' | 'COD';

interface BookingForm {
  originBranch: string;
  destinationBranch: string;

  recipientName: string;
  recipientPhone: string;
  recipientAddress: string;
  recipientDistrict: string;
  recipientArea: string;

  description: string;
  weight: string;

  length: string;
  width: string;
  height: string;

  paymentMethod: PaymentMethod;
  codAmount: string;
}

const initialForm: BookingForm = {
  originBranch: '',
  destinationBranch: '',

  recipientName: '',
  recipientPhone: '',
  recipientAddress: '',
  recipientDistrict: '',
  recipientArea: '',

  description: '',
  weight: '',

  length: '',
  width: '',
  height: '',

  paymentMethod: 'COD',
  codAmount: '',
};

const INSIDE_DHAKA_CHARGE = 60;
const OUTSIDE_DHAKA_CHARGE = 120;

export default function BookParcelPage() {
  const router = useRouter();

  const [form, setForm] = useState<BookingForm>(initialForm);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loadingBranches, setLoadingBranches] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Load available branches.
  useEffect(() => {
    const fetchBranches = async () => {
      try {
        const response = await apiRequest<ApiResponse<Branch[]>>('/branches');

        setBranches(response.data);
      } catch (error) {
        const message = error instanceof ApiError ? error.message : 'Unable to load branches';

        toast.error(message);
      } finally {
        setLoadingBranches(false);
      }
    };

    fetchBranches();
  }, []);

  const selectedDestination = useMemo(
    () => branches.find((branch) => branch._id === form.destinationBranch),
    [branches, form.destinationBranch]
  );

  const deliveryCharge = useMemo(() => {
    if (!selectedDestination) return 0;

    const isInsideDhaka = selectedDestination.district.trim().toLowerCase() === 'dhaka';

    return isInsideDhaka ? INSIDE_DHAKA_CHARGE : OUTSIDE_DHAKA_CHARGE;
  }, [selectedDestination]);

  const updateField = <K extends keyof BookingForm>(field: K, value: BookingForm[K]) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (submitting) return;

    // Branch validation
    if (!form.originBranch || !form.destinationBranch) {
      toast.error('Please select both origin and destination branches');
      return;
    }

    if (form.originBranch === form.destinationBranch) {
      toast.error('Origin and destination branches must be different');
      return;
    }

    if (!selectedDestination) {
      toast.error('Please select a valid destination branch');
      return;
    }

    // Recipient validation
    const recipientName = form.recipientName.trim();
    const recipientPhone = form.recipientPhone.trim();
    const recipientAddress = form.recipientAddress.trim();
    const recipientDistrict = form.recipientDistrict.trim();
    const recipientArea = form.recipientArea.trim();

    if (recipientName.length < 2 || recipientName.length > 120) {
      toast.error('Recipient name must be between 2 and 120 characters');
      return;
    }

    if (!/^[0-9+\-\s()]{6,20}$/.test(recipientPhone)) {
      toast.error('Please enter a valid recipient phone number');
      return;
    }

    if (recipientAddress.length < 5 || recipientAddress.length > 250) {
      toast.error('Address must be between 5 and 250 characters');
      return;
    }

    if (recipientDistrict.length < 2 || recipientDistrict.length > 64) {
      toast.error('Please enter a valid recipient district');
      return;
    }

    if (recipientArea && (recipientArea.length < 2 || recipientArea.length > 100)) {
      toast.error('Area must be between 2 and 100 characters');
      return;
    }

    // Parcel validation
    const description = form.description.trim();
    const weight = Number(form.weight);

    if (description.length < 2 || description.length > 500) {
      toast.error('Parcel description must be between 2 and 500 characters');
      return;
    }

    if (!Number.isFinite(weight) || weight <= 0 || weight > 100000) {
      toast.error('Weight must be greater than 0 and cannot exceed 100 kg');
      return;
    }

    // Dimensions: all three values or none.
    const dimensionValues = [form.length, form.width, form.height];
    const hasAnyDimension = dimensionValues.some((value) => value.trim() !== '');
    const hasAllDimensions = dimensionValues.every((value) => value.trim() !== '');

    if (hasAnyDimension && !hasAllDimensions) {
      toast.error('Please provide all three dimensions or leave them empty');
      return;
    }

    let dimensions: { length: number; width: number; height: number } | undefined;

    if (hasAllDimensions) {
      const length = Number(form.length);
      const width = Number(form.width);
      const height = Number(form.height);

      if (![length, width, height].every((value) => Number.isFinite(value) && value > 0)) {
        toast.error('All dimensions must be greater than 0');
        return;
      }

      dimensions = { length, width, height };
    }

    // Payment validation
    let codAmount = 0;

    if (form.paymentMethod === 'COD') {
      const codAmountBDT = Number(form.codAmount);

      if (!Number.isFinite(codAmountBDT) || codAmountBDT <= 0) {
        toast.error('COD amount must be greater than 0');
        return;
      }

      // Convert BDT to poisha.
      codAmount = Math.round(codAmountBDT * 100);

      if (!Number.isSafeInteger(codAmount) || codAmount <= 0) {
        toast.error('Please enter a valid COD amount');
        return;
      }
    }

    // Payload must match createParcelSchema exactly.
    const payload = {
      originBranch: form.originBranch,
      destinationBranch: form.destinationBranch,

      recipient: {
        name: recipientName,
        phone: recipientPhone,
        address: recipientAddress,
        district: recipientDistrict,
        ...(recipientArea ? { area: recipientArea } : {}),
      },

      description,
      weight,

      ...(dimensions ? { dimensions } : {}),

      paymentMethod: form.paymentMethod,
      codAmount,
    };

    try {
      setSubmitting(true);

      const response = await apiRequest<ApiResponse<CreatedParcel>>('/parcels', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      toast.success(`Parcel booked successfully! Tracking ID: ${response.data.trackingId}`);

      setForm(initialForm);

      router.push('/dashboard/parcels');
    } catch (error) {
      const message = error instanceof ApiError ? error.message : 'Unable to book parcel. Please try again.';

      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Package className="h-4 w-4" />
            Customer Dashboard
            <span>/</span>
            Book Parcel
          </div>

          <h1 className="text-2xl font-semibold tracking-tight">Book a Parcel</h1>

          <p className="text-sm text-muted-foreground">Fill in the parcel details to create a new delivery booking.</p>
        </div>

        <Button variant="outline" onClick={() => router.push('/dashboard/parcels')}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          My Parcels
        </Button>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
          {/* Main form */}
          <div className="space-y-6">
            {/* Branch selection */}
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Building2 className="h-5 w-5 text-primary" />
                  <CardTitle className="text-lg">Delivery Route</CardTitle>
                </div>

                <CardDescription>Select the branches for sending and receiving your parcel.</CardDescription>
              </CardHeader>

              <CardContent>
                <div className="grid gap-5 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="originBranch">
                      Origin Branch <span className="text-destructive">*</span>
                    </Label>

                    <div className="space-y-2">
                      <Label htmlFor="originBranch">Origin Branch *</Label>

                      <select
                        id="originBranch"
                        value={form.originBranch}
                        onChange={(event) => updateField('originBranch', event.target.value)}
                        disabled={loadingBranches}
                        required
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <option value="">{loadingBranches ? 'Loading branches...' : 'Select origin branch'}</option>

                        {branches.map((branch) => (
                          <option key={branch._id} value={branch._id} disabled={branch._id === form.destinationBranch}>
                            {branch.name} ({branch.branchCode})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="destinationBranch">
                      Destination Branch <span className="text-destructive">*</span>
                    </Label>

                    <div className="space-y-2">
                      <Label htmlFor="destinationBranch">Destination Branch *</Label>

                      <select
                        id="destinationBranch"
                        value={form.destinationBranch}
                        onChange={(event) => updateField('destinationBranch', event.target.value)}
                        disabled={loadingBranches}
                        required
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <option value="">
                          {loadingBranches ? 'Loading branches...' : 'Select destination branch'}
                        </option>

                        {branches.map((branch) => (
                          <option key={branch._id} value={branch._id} disabled={branch._id === form.originBranch}>
                            {branch.name} ({branch.branchCode})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {selectedDestination && (
                  <div className="mt-4 flex items-center gap-2 rounded-lg bg-muted/50 p-3 text-sm">
                    <MapPin className="h-4 w-4 shrink-0 text-primary" />
                    <span className="text-muted-foreground">Destination district:</span>
                    <span className="font-medium">{selectedDestination.district}</span>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Recipient information */}
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <MapPin className="h-5 w-5 text-primary" />
                  <CardTitle className="text-lg">Recipient Information</CardTitle>
                </div>

                <CardDescription>Provide the recipient&apos;s contact and delivery address.</CardDescription>
              </CardHeader>

              <CardContent>
                <div className="grid gap-5 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="recipientName">Recipient Name *</Label>

                    <Input
                      id="recipientName"
                      placeholder="Enter recipient name"
                      value={form.recipientName}
                      onChange={(event) => updateField('recipientName', event.target.value)}
                      required
                      minLength={2}
                      maxLength={120}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="recipientPhone">Phone Number *</Label>

                    <Input
                      id="recipientPhone"
                      type="tel"
                      placeholder="01XXXXXXXXX"
                      value={form.recipientPhone}
                      onChange={(event) => updateField('recipientPhone', event.target.value)}
                      required
                      maxLength={20}
                    />
                  </div>

                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="recipientAddress">Full Address *</Label>

                    <Textarea
                      id="recipientAddress"
                      placeholder="House, road, block, village, or other address details"
                      value={form.recipientAddress}
                      onChange={(event) => updateField('recipientAddress', event.target.value)}
                      required
                      minLength={5}
                      maxLength={250}
                      rows={3}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="recipientDistrict">Recipient District *</Label>

                    <Input
                      id="recipientDistrict"
                      placeholder="e.g. Dhaka"
                      value={form.recipientDistrict}
                      onChange={(event) => updateField('recipientDistrict', event.target.value)}
                      required
                      minLength={2}
                      maxLength={64}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="recipientArea">Area / Thana</Label>

                    <Input
                      id="recipientArea"
                      placeholder="e.g. Mirpur"
                      value={form.recipientArea}
                      onChange={(event) => updateField('recipientArea', event.target.value)}
                      maxLength={100}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Parcel information */}
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Package className="h-5 w-5 text-primary" />
                  <CardTitle className="text-lg">Parcel Information</CardTitle>
                </div>

                <CardDescription>Enter the details of the item you want to send.</CardDescription>
              </CardHeader>

              <CardContent className="space-y-5">
                <div className="space-y-2">
                  <Label htmlFor="description">Parcel Description *</Label>

                  <Textarea
                    id="description"
                    placeholder="Describe the parcel contents"
                    value={form.description}
                    onChange={(event) => updateField('description', event.target.value)}
                    required
                    minLength={2}
                    maxLength={500}
                    rows={3}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="weight">Weight (grams) *</Label>

                  <Input
                    id="weight"
                    type="number"
                    placeholder="e.g. 1500"
                    min="1"
                    max="100000"
                    step="1"
                    value={form.weight}
                    onChange={(event) => updateField('weight', event.target.value)}
                    required
                  />

                  <p className="text-xs text-muted-foreground">Enter weight in grams. Maximum 100 kg.</p>
                </div>

                <div className="border-t" />

                <div className="space-y-3">
                  <div>
                    <h3 className="text-sm font-medium">Parcel Dimensions</h3>
                    <p className="text-xs text-muted-foreground">Optional. Enter dimensions in centimeters.</p>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div className="space-y-2">
                      <Label htmlFor="length">Length</Label>
                      <Input
                        id="length"
                        type="number"
                        min="0.01"
                        step="0.01"
                        placeholder="L"
                        value={form.length}
                        onChange={(event) => updateField('length', event.target.value)}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="width">Width</Label>
                      <Input
                        id="width"
                        type="number"
                        min="0.01"
                        step="0.01"
                        placeholder="W"
                        value={form.width}
                        onChange={(event) => updateField('width', event.target.value)}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="height">Height</Label>
                      <Input
                        id="height"
                        type="number"
                        min="0.01"
                        step="0.01"
                        placeholder="H"
                        value={form.height}
                        onChange={(event) => updateField('height', event.target.value)}
                      />
                    </div>
                  </div>

                  <p className="text-xs text-muted-foreground">If you enter dimensions, provide all three values.</p>
                </div>
              </CardContent>
            </Card>

            {/* Payment information */}
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Calculator className="h-5 w-5 text-primary" />
                  <CardTitle className="text-lg">Payment Information</CardTitle>
                </div>

                <CardDescription>Choose how the parcel delivery will be paid.</CardDescription>
              </CardHeader>

              <CardContent className="space-y-5">
                <div className="space-y-2">
                  <Label>Payment Method *</Label>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => {
                        updateField('paymentMethod', 'COD');
                      }}
                      className={`rounded-lg border p-4 text-left transition-colors ${
                        form.paymentMethod === 'COD' ? 'border-primary bg-primary/5' : 'border-border hover:bg-muted/50'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-medium">Cash on Delivery</span>
                        {form.paymentMethod === 'COD' && <CheckCircle2 className="h-5 w-5 text-primary" />}
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">Recipient pays the COD amount upon delivery.</p>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        updateField('paymentMethod', 'PREPAID');
                        updateField('codAmount', '');
                      }}
                      className={`rounded-lg border p-4 text-left transition-colors ${
                        form.paymentMethod === 'PREPAID'
                          ? 'border-primary bg-primary/5'
                          : 'border-border hover:bg-muted/50'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-medium">Prepaid</span>
                        {form.paymentMethod === 'PREPAID' && <CheckCircle2 className="h-5 w-5 text-primary" />}
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">Payment is made in advance.</p>
                    </button>
                  </div>
                </div>

                {form.paymentMethod === 'COD' && (
                  <div className="space-y-2">
                    <Label htmlFor="codAmount">Cash on Delivery Amount (BDT) *</Label>

                    <Input
                      id="codAmount"
                      type="number"
                      placeholder="Enter COD amount"
                      min="0.01"
                      step="0.01"
                      value={form.codAmount}
                      onChange={(event) => updateField('codAmount', event.target.value)}
                      required
                    />

                    <p className="text-xs text-muted-foreground">
                      This is the amount the recipient will pay when receiving the parcel.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Booking summary */}
          <div className="space-y-6">
            <Card className="lg:sticky lg:top-6">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Calculator className="h-5 w-5 text-primary" />
                  <CardTitle className="text-lg">Booking Summary</CardTitle>
                </div>

                <CardDescription>Review your delivery information before booking.</CardDescription>
              </CardHeader>

              <CardContent className="space-y-5">
                <div className="space-y-3">
                  <div className="flex items-start gap-3">
                    <div className="rounded-full bg-primary/10 p-2">
                      <Building2 className="h-4 w-4 text-primary" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-muted-foreground">Origin</p>
                      <p className="break-words text-sm font-medium">
                        {branches.find((branch) => branch._id === form.originBranch)?.name ?? 'Not selected'}
                      </p>
                    </div>
                  </div>

                  <div className="ml-4 border-l border-dashed py-1" />

                  <div className="flex items-start gap-3">
                    <div className="rounded-full bg-primary/10 p-2">
                      <MapPin className="h-4 w-4 text-primary" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-muted-foreground">Destination</p>
                      <p className="break-words text-sm font-medium">{selectedDestination?.name ?? 'Not selected'}</p>
                      {selectedDestination && (
                        <p className="text-xs text-muted-foreground">{selectedDestination.district}</p>
                      )}
                    </div>
                  </div>
                </div>

                <div className="border-t" />

                <div className="space-y-3 text-sm">
                  <div className="flex justify-between gap-3">
                    <span className="text-muted-foreground">Delivery charge</span>
                    <span className="font-medium">৳{deliveryCharge.toFixed(2)}</span>
                  </div>

                  <div className="flex justify-between gap-3">
                    <span className="text-muted-foreground">Payment method</span>
                    <span className="font-medium">{form.paymentMethod === 'COD' ? 'Cash on Delivery' : 'Prepaid'}</span>
                  </div>

                  {form.paymentMethod === 'COD' && (
                    <div className="flex justify-between gap-3">
                      <span className="text-muted-foreground">COD amount</span>
                      <span className="font-medium">৳{(Number(form.codAmount) || 0).toFixed(2)}</span>
                    </div>
                  )}
                </div>

                <div className="border-t" />

                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">Delivery charge</span>
                    <span className="text-xl font-bold text-primary">৳{deliveryCharge.toFixed(2)}</span>
                  </div>

                  <p className="text-xs text-muted-foreground">
                    {selectedDestination
                      ? selectedDestination.district.toLowerCase() === 'dhaka'
                        ? 'Inside Dhaka delivery rate'
                        : 'Outside Dhaka delivery rate'
                      : 'Select a destination to calculate the charge'}
                  </p>
                </div>

                <div className="rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">
                  <div className="mb-1 flex items-center gap-2 font-medium text-foreground">
                    <Truck className="h-4 w-4" />
                    Delivery charge policy
                  </div>
                  <div className="flex justify-between">
                    <span>Inside Dhaka</span>
                    <span>৳60</span>
                  </div>
                  <div className="mt-1 flex justify-between">
                    <span>Outside Dhaka</span>
                    <span>৳120</span>
                  </div>
                </div>

                <Button
                  type="submit"
                  className="w-full"
                  disabled={submitting || loadingBranches || branches.length === 0}
                >
                  {submitting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Booking Parcel...
                    </>
                  ) : (
                    <>
                      Book Parcel
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </>
                  )}
                </Button>

                <p className="text-center text-xs text-muted-foreground">
                  By booking, you confirm that the provided parcel and recipient information is correct.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </form>
    </div>
  );
}
