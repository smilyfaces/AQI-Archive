"use client";

import { useEffect, useState } from "react";
import { analysisPeriods, type AnalysisPeriod } from "@/lib/analysis-periods";
import type { InsightsReport } from "@/lib/insights-analysis";
import type { CityAqiRank } from "@/lib/statistics";

export type ArchiveResult = {
  source: { asOf: number; archivePeriod: AnalysisPeriod };
  initialReport: InsightsReport;
  ranking: CityAqiRank[];
  localFallback: boolean;
};

type LoadProgress = { completed: number; total: number };

export function InsightsLoading({ completed = 0, total = 0, period }: Partial<LoadProgress> & { period?: AnalysisPeriod }) {
  const progress = completed / (total + 1);
  const percent = Math.floor(progress * 100);
  const range = analysisPeriods.find(item => item.key === period)?.label;
  const timeSpan = period === "all" ? "the full archive" : range ? `the past ${range}` : "the selected period";
  const [label, detail] = progress === 1
    ? ["City rankings and statistics ready", `Showing results for ${timeSpan}`]
    : total > 0 && completed === total
      ? ["Calculating city rankings and statistics", "Comparing average AQI across cities and summarizing weather conditions"]
      : ["Loading air quality and weather readings", total
        ? `${completed} of ${total} batches loaded for ${timeSpan}`
        : `Retrieving hourly observations for ${timeSpan}`];
  return (
    <div className="chart-panel insights-loading" style={{ "--loaded": progress } as React.CSSProperties}>
      <div className="skeleton-line large" />
      <div className="skeleton-chart" />
      <p className="insights-loading-status">
        <span><span role="status">{label}</span><small> - {detail}</small></span>
        <strong role="progressbar" aria-label={label} aria-valuenow={percent}>{percent}%</strong>
      </p>
    </div>
  );
}

export function ArchiveLoader({ period, onReady }: {
  period: AnalysisPeriod;
  onReady: (result: ArchiveResult) => void;
}) {
  const [progress, setProgress] = useState<LoadProgress>({ completed: 0, total: 0 });
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const stream = new EventSource("/api/insights/archive?period=" + period);
    let timer: number | undefined;
    stream.addEventListener("progress", event => setProgress(JSON.parse(event.data)));
    stream.addEventListener("report", event => {
      stream.close();
      const result: ArchiveResult = JSON.parse(event.data);
      setProgress(({ total }) => ({ completed: total + 1, total }));
      // Allow the final 220ms fill transition to finish before replacing the card.
      timer = window.setTimeout(() => onReady(result), 250);
    });
    stream.onerror = () => {
      stream.close();
      setFailed(true);
    };
    stream.addEventListener("failed", stream.onerror);
    return () => {
      stream.close();
      window.clearTimeout(timer);
    };
  }, [period, attempt, onReady]);

  if (failed) return <div className="error-panel" role="alert">
    Could not load the archive.
    <button className="button secondary" onClick={() => {
      setProgress({ completed: 0, total: 0 });
      setFailed(false);
      setAttempt(value => value + 1);
    }}>Try again</button>
  </div>;
  return <InsightsLoading period={period} {...progress} />;
}
