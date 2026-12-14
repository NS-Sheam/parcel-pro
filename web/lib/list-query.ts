'use client';

import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ApiError, apiRequestPaginated, type Paginated } from './api';

export const PAGE_SIZES = [10, 20, 50] as const;

/**
 * Page, page size, search and filters, all kept in the URL.
 * Callers must be inside a <Suspense> boundary (it reads the search params).
 */
export function useListQuery() {
  const params = useSearchParams();

  const rawPage = Number(params.get('page'));
  const page = Number.isInteger(rawPage) && rawPage > 0 ? Math.min(rawPage, 100_000) : 1;
  const rawLimit = Number(params.get('limit'));
  const limit = PAGE_SIZES.find((size) => size === rawLimit) ?? PAGE_SIZES[0];

  /** Changing anything other than the page goes back to page 1. */
  const update = useCallback((changes: Record<string, string>) => {
    // Read the live URL so quick successive changes do not overwrite each other.
    const next = new URLSearchParams(window.location.search);
    if (!('page' in changes)) next.delete('page');
    for (const [name, value] of Object.entries(changes)) {
      if (value && !(name === 'page' && value === '1')) next.set(name, value);
      else next.delete(name);
    }
    const query = next.toString();
    window.history.replaceState(null, '', query ? `?${query}` : window.location.pathname);
  }, []);

  /** A filter value from the URL, ignored unless it is one of the allowed options. */
  const filter = (name: string, allowed?: readonly string[]): string => {
    const value = params.get(name) ?? '';
    return !allowed || allowed.includes(value) ? value : '';
  };

  return { page, limit, search: (params.get('search') ?? '').trim().slice(0, 100), filter, update };
}

/** The text box for a search that is applied to the URL after a short pause. */
export function useSearchInput(search: string, update: (changes: Record<string, string>) => void) {
  const [input, setInput] = useState(search);
  const [applied, setApplied] = useState(search);

  // The URL changed elsewhere (filters cleared, back button): show what it says.
  if (applied !== search) {
    setApplied(search);
    if (input.trim() !== search) setInput(search);
  }

  useEffect(() => {
    if (input.trim() === search) return;
    const timer = setTimeout(() => update({ search: input.trim() }), 300);
    return () => clearTimeout(timer);
  }, [input, search, update]);

  return [input, setInput] as const;
}

type Result<T, S> = { key: string; response?: Paginated<T, S>; error?: string };

/** Loads one server page. `filters` are the query params besides page and limit. */
export function usePaginatedList<T, S = undefined>(
  endpoint: string,
  { page, limit, update }: Pick<ReturnType<typeof useListQuery>, 'page' | 'limit' | 'update'>,
  filters: Record<string, string>
) {
  const [reloadKey, setReloadKey] = useState(0);
  const [result, setResult] = useState<Result<T, S> | null>(null);

  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  for (const [name, value] of Object.entries(filters)) {
    if (value) params.set(name, value);
  }
  const path = `${endpoint}?${params.toString()}`;
  const key = `${path}#${reloadKey}`;

  useEffect(() => {
    let active = true;
    apiRequestPaginated<T, S>(path)
      .then((response) => active && setResult({ key, response }))
      .catch(
        (error: unknown) =>
          active && setResult({ key, error: error instanceof ApiError ? error.message : 'Unable to load this list.' })
      );
    return () => {
      active = false;
    };
  }, [path, key]);

  const current = result?.key === key ? result : null;
  const totalPages = current?.response?.pagination.totalPages ?? 0;
  const isOutOfRange = totalPages > 0 && page > totalPages;

  // A page past the end (old link, or records removed) moves to the last page.
  useEffect(() => {
    if (isOutOfRange) update({ page: String(totalPages) });
  }, [isOutOfRange, totalPages, update]);

  return {
    response: isOutOfRange ? undefined : current?.response,
    /** The last summary received, so stat cards do not flicker while paging. */
    summary: result?.response?.summary,
    isLoading: !current || isOutOfRange,
    error: current?.error ?? null,
    reload: useCallback(() => setReloadKey((value) => value + 1), []),
  };
}
