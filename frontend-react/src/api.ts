import type { Comparison, Health, Snapshot } from "@orderbook/shared-types";

export class ApiError extends Error {
  constructor(readonly status: number) {
    super(`HTTP ${status}`);
  }
}

async function getJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(path, { signal });
  if (!response.ok) throw new ApiError(response.status);
  return (await response.json()) as T;
}

export const HISTORY_MINUTES = 60;
export const HISTORY_LIMIT = 500;

export const getHealth = (signal?: AbortSignal) => getJson<Health>("/health", signal);

export const getComparison = (symbol: string, signal?: AbortSignal) =>
  getJson<Comparison>(`/compare/${symbol}`, signal);

/** Newest first, as the API returns it. */
export const getHistory = (exchange: string, symbol: string, signal?: AbortSignal) =>
  getJson<Snapshot[]>(
    `/history/${exchange}/${symbol}?minutes=${HISTORY_MINUTES}&limit=${HISTORY_LIMIT}`,
    signal,
  );
