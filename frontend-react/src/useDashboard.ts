import { useEffect, useState } from "react";
import type { Comparison, Health, Snapshot } from "@orderbook/shared-types";
import { ApiError, getComparison, getHealth, getHistory } from "./api";
import type { ExchangeName } from "./model";

export const REFRESH_MS = 10_000;

/** undefined means "not loaded yet". */
export interface Dashboard {
  comparison?: Comparison;
  comparisonError?: string;
  history: Record<ExchangeName, Snapshot[]>;
  historyError?: string;
  historyAt?: number;
  health?: Health;
  healthError?: string;
}

const empty: Dashboard = { history: { binance: [], coinbase: [] } };

const describe = (error: unknown) =>
  error instanceof ApiError ? `Err (${error.status})` : "Err (network)";

export function useDashboard(symbol: string): Dashboard {
  const [state, setState] = useState<{ symbol: string; data: Dashboard }>({ symbol, data: empty });

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    const patch = (change: Partial<Dashboard>) => {
      if (signal.aborted) return; // a late answer for the previous symbol is dropped
      setState((previous) => ({
        symbol,
        data: { ...(previous.symbol === symbol ? previous.data : empty), ...change },
      }));
    };

    const refresh = () => {
      void getComparison(symbol, signal).then(
        (comparison) => patch({ comparison, comparisonError: undefined }),
        (error) => patch({ comparison: undefined, comparisonError: describe(error) }),
      );
      void Promise.all([
        getHistory("binance", symbol, signal),
        getHistory("coinbase", symbol, signal),
      ]).then(
        ([binance, coinbase]) => patch({ history: { binance, coinbase }, historyError: undefined, historyAt: Date.now() }),
        (error) => patch({ historyError: describe(error) }),
      );
      void getHealth(signal).then(
        (health) => patch({ health, healthError: undefined }),
        (error) => patch({ health: undefined, healthError: describe(error) }),
      );
    };

    refresh();
    const timer = setInterval(refresh, REFRESH_MS);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [symbol]);

  return state.symbol === symbol ? state.data : empty;
}
