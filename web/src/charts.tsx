import { useEffect, useRef } from "react";
import {
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  Legend,
  LinearScale,
  Tooltip,
} from "chart.js";
import type { Bucket, TrendPoint } from "./types";

Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip, Legend);

function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

const TONE_VAR: Record<string, string> = {
  order: "--order",
  shipped: "--shipped",
  transit: "--transit",
  delivered: "--delivered",
  delayed: "--delayed",
};

function useChart(build: () => Chart, deps: unknown[]) {
  const ref = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<Chart | null>(null);
  useEffect(() => {
    chartRef.current?.destroy();
    chartRef.current = build();
    return () => chartRef.current?.destroy();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return ref;
}

const baseOpts = () => ({
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: { display: false },
    tooltip: {
      backgroundColor: cssVar("--ink"),
      titleColor: cssVar("--surface"),
      bodyColor: cssVar("--surface"),
      padding: 10,
      cornerRadius: 8,
      titleFont: { family: "Red Hat Mono", size: 11 },
      bodyFont: { family: "Albert Sans", size: 12 },
    },
  },
});

/* Status mix — grouped vertical bars (one bar per status, colored). */
export function StatusBars({ data }: { data: Bucket[] }) {
  const ref = useChart(() => {
    const ctx = ref.current!.getContext("2d")!;
    return new Chart(ctx, {
      type: "bar",
      data: {
        labels: data.map((d) => d.label),
        datasets: [
          {
            label: "Shipments",
            data: data.map((d) => d.count),
            backgroundColor: data.map((d) => cssVar(TONE_VAR[d.tone] || "--brand")),
            borderRadius: 6,
            maxBarThickness: 46,
          },
        ],
      },
      options: {
        ...baseOpts(),
        scales: {
          x: { grid: { display: false }, ticks: { color: cssVar("--ink-faint"), font: { family: "Red Hat Mono", size: 10 } } },
          y: { beginAtZero: true, grid: { color: cssVar("--line") }, ticks: { color: cssVar("--ink-faint"), precision: 0, font: { family: "Red Hat Mono", size: 10 } } },
        },
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(data)]);
  return <div style={{ height: 240 }}><canvas ref={ref} /></div>;
}

/* 7-day flow — grouped bars: delivered vs delayed. */
export function FlowBars({ data }: { data: TrendPoint[] }) {
  const ref = useChart(() => {
    const ctx = ref.current!.getContext("2d")!;
    return new Chart(ctx, {
      type: "bar",
      data: {
        labels: data.map((d) => d.label),
        datasets: [
          { label: "Delivered", data: data.map((d) => d.delivered), backgroundColor: cssVar("--delivered"), borderRadius: 5, maxBarThickness: 18 },
          { label: "Delay alerts", data: data.map((d) => d.delayed), backgroundColor: cssVar("--delayed"), borderRadius: 5, maxBarThickness: 18 },
        ],
      },
      options: {
        ...baseOpts(),
        plugins: { ...baseOpts().plugins, legend: { display: true, position: "bottom", labels: { color: cssVar("--ink-soft"), boxWidth: 10, boxHeight: 10, usePointStyle: true, font: { family: "Albert Sans", size: 11.5 } } } },
        scales: {
          x: { grid: { display: false }, ticks: { color: cssVar("--ink-faint"), font: { family: "Red Hat Mono", size: 10 } } },
          y: { beginAtZero: true, grid: { color: cssVar("--line") }, ticks: { color: cssVar("--ink-faint"), precision: 0, font: { family: "Red Hat Mono", size: 10 } } },
        },
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(data)]);
  return <div style={{ height: 240 }}><canvas ref={ref} /></div>;
}
