import type { ReactNode } from 'react';
import { Search, SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';

interface FilterBarProps {
  search: { label: string; placeholder: string; value: string; onChange: (value: string) => void };
  onClear?: () => void;
  /** FilterSelect / FilterDate controls. */
  children?: ReactNode;
}

export function FilterBar({ search, onClear, children }: FilterBarProps) {
  return (
    <div className="mb-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
        <div className="min-w-0 space-y-1.5 sm:min-w-64 sm:flex-1">
          <Label htmlFor="list-search">{search.label}</Label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <Input
              id="list-search"
              value={search.value}
              onChange={(event) => search.onChange(event.target.value)}
              placeholder={search.placeholder}
              maxLength={100}
              className="h-9 pl-8"
            />
          </div>
        </div>
        {children}
        {onClear ? (
          <Button type="button" variant="ghost" size="sm" onClick={onClear}>
            <SlidersHorizontal className="size-3.5" aria-hidden="true" />
            Clear
          </Button>
        ) : null}
      </div>
    </div>
  );
}

interface FilterSelectProps {
  label: string;
  value: string;
  allLabel: string;
  options: ReadonlyArray<readonly [value: string, label: string]>;
  onChange: (value: string) => void;
}

export function FilterSelect({ label, value, allLabel, options, onChange }: FilterSelectProps) {
  const id = `filter-${label.toLowerCase().replace(/\W+/g, '-')}`;
  return (
    <div className="space-y-1.5 sm:w-44">
      <Label htmlFor={id}>{label}</Label>
      <Select id={id} className="h-9" value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">{allLabel}</option>
        {options.map(([optionValue, optionLabel]) => (
          <option key={optionValue} value={optionValue}>
            {optionLabel}
          </option>
        ))}
      </Select>
    </div>
  );
}

interface FilterDateProps {
  label: string;
  value: string;
  min?: string;
  max?: string;
  onChange: (value: string) => void;
}

export function FilterDate({ label, value, min, max, onChange }: FilterDateProps) {
  const id = `filter-${label.toLowerCase().replace(/\W+/g, '-')}`;
  return (
    <div className="space-y-1.5 sm:w-40">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="date"
        className="h-9"
        value={value}
        min={min || undefined}
        max={max || undefined}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}
