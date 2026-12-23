import { Chart, Legend, LinearScale, LineController, LineElement, PointElement, Tooltip } from "chart.js";
import { useEffect, useRef } from "react";
import { formatBps, formatTime, type Point } from "../model";

Chart.register(Legend, LinearScale, LineController, LineElement, PointElement, Tooltip);

/** Checked against the card colour for contrast and colour-blind separation. */
const COLORS = { binance: "#c98500", coinbase: "#3987e5" };
const AXIS = "#94a3b8";
const GRID = "#334155";

interface Props {
  binance: Point[];
  coinbase: Point[];
}

export function SpreadChart({ binance, coinbase }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const chart = useRef<Chart<"line", Point[]> | null>(null);

  useEffect(() => {
    if (!canvas.current) return;
    const axis = { type: "linear" as const, grid: { color: GRID } };
    chart.current = new Chart<"line", Point[]>(canvas.current, {
      type: "line",
      data: {
        datasets: [
          { label: "Binance Spread (bps)", data: [], borderColor: COLORS.binance, backgroundColor: COLORS.binance },
          { label: "Coinbase Spread (bps)", data: [], borderColor: COLORS.coinbase, backgroundColor: COLORS.coinbase },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        elements: { line: { borderWidth: 2 }, point: { radius: 2, hitRadius: 8 } },
        interaction: { mode: "nearest", axis: "x", intersect: false },
        scales: {
          // A time value per point, so the two exchanges line up by time and not by row number.
          x: {
            ...axis,
            bounds: "data",
            ticks: { color: AXIS, maxTicksLimit: 8, callback: (value) => formatTime(Number(value)) },
          },
          y: { ...axis, ticks: { color: AXIS } },
        },
        plugins: {
          legend: { labels: { color: "#f8fafc" } },
          tooltip: {
            callbacks: {
              title: (items) => (items[0] ? formatTime(Number(items[0].parsed.x)) : ""),
              label: (item) => `${item.dataset.label}: ${formatBps(item.parsed.y)}`,
            },
          },
        },
      },
    });
    return () => {
      chart.current?.destroy();
      chart.current = null;
    };
  }, []);

  useEffect(() => {
    const current = chart.current;
    if (!current) return;
    current.data.datasets[0]!.data = binance;
    current.data.datasets[1]!.data = coinbase;
    current.update();
  }, [binance, coinbase]);

  return (
    <div className="chart-box">
      <canvas ref={canvas} role="img" aria-label="Spread in basis points over time, per exchange" />
    </div>
  );
}
