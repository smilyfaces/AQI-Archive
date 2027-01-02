"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { analysisPeriods, defaultInsightsPeriod, type AnalysisPeriod } from "@/lib/analysis-periods";
import Link from "next/link";
import { formatNumber } from "@/lib/format-number";
import { CityInsights } from "./CityInsights";
import { ArchiveLoader, type ArchiveResult } from "./InsightsLoading";

export function InsightsRange() {
  const requested = useSearchParams().get("period");
  const period = analysisPeriods.find(item => item.key === requested)?.key ?? defaultInsightsPeriod;
  const [result, setResult] = useState<ArchiveResult>();
  const pending = result?.source.archivePeriod !== period;
  const content = useRef<HTMLDivElement>(null);
  const saved = useRef<{ top: number; focus: HTMLElement | null } | null>(null);

  function changeRange(period: AnalysisPeriod) {
    const toolbar = content.current?.querySelector(".insights-toolbar");
    if (toolbar) {
      saved.current = {
        top: toolbar.getBoundingClientRect().top,
        focus: document.activeElement instanceof HTMLElement && toolbar.contains(document.activeElement)
          ? document.activeElement : null,
      };
    }
    const url = new URL(window.location.href);
    url.searchParams.set("period", period);
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
  }

  useLayoutEffect(() => {
    if (pending) {
      window.scrollTo({ top: 0, behavior: "instant" });
    } else if (saved.current) {
      // The ranking above the controls can change height between periods.
      const toolbar = content.current?.querySelector(".insights-toolbar");
      if (toolbar) {
        window.scrollBy({ top: toolbar.getBoundingClientRect().top - saved.current.top, behavior: "instant" });
        saved.current.focus?.focus({ preventScroll: true });
      }
      saved.current = null;
    }
  }, [pending]);

  return <>
    {pending && <ArchiveLoader key={period} period={period} onReady={setResult} />}
    <div className="insights-results" ref={content} hidden={pending}>{result && <ArchiveReport changeRange={changeRange} result={result} />}</div>
  </>;
}

function ArchiveReport({ result, changeRange }: { result: ArchiveResult; changeRange: (period: AnalysisPeriod) => void }) {
  const { source, ranking, initialReport, localFallback } = result;
  const eligible = ranking.filter(city => city.eligible);
  const insufficient = ranking.filter(city => !city.eligible);
  return <>
    {localFallback && <div className="notice-panel"><span>Showing the available manual seed readings. Apply migrations and ingest observations to analyze the full city archive.</span></div>}
    <section className="insight-section" aria-labelledby="city-ranking-heading"><div className="insight-heading"><h2 id="city-ranking-heading">City AQI ranking</h2><p>Each city contributes one mean AQI for the selected time range. Cities need at least 10 AQI readings; lower coverage is listed separately. Rankings are descriptive, not causal.</p></div>
      {eligible.length?<div className="table-scroll"><table className="stats-table"><thead><tr><th scope="col">Rank</th><th scope="col">City</th><th scope="col">n</th><th scope="col">Mean AQI</th><th scope="col">Median AQI</th><th scope="col">95th percentile</th><th scope="col">Readings above 100</th></tr></thead><tbody>{eligible.map((city,index)=><tr key={city.cityId}><td>{index+1}</td><th scope="row"><Link href={`/city/${city.slug}`}>{city.name}, {city.state}</Link></th><td>{city.n}</td><td>{formatNumber(city.mean)}</td><td>{formatNumber(city.median)}</td><td>{formatNumber(city.p95)}</td><td>{formatNumber(city.above100Percent)}%</td></tr>)}</tbody></table></div>:<div className="empty-panel small-empty">No city currently meets the 10-reading minimum.</div>}
      {insufficient.length>0&&<details className="ranking-list"><summary>Not enough data to rank ({insufficient.length} cities)</summary><ul>{insufficient.map(city=><li key={city.cityId}><span>{city.name}, {city.state}</span><strong>n = {city.n} (need 10)</strong></li>)}</ul></details>}
    </section>
    <CityInsights changeRange={changeRange} source={source} timezone="UTC" initialReport={initialReport} title="All-city statistics and archive insights" />
  </>;
}
