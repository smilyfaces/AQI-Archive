import { InsightsLoading } from "@/components/InsightsLoading";
import { InsightsRange } from "@/components/InsightsRange";
import { Suspense } from "react";
import Link from "next/link";

export default function InsightsPage() {
  return <main id="main-content" className="page-main"><div className="page-container all-insights-page">
    <Link className="button secondary back-link" href="/">← <span>All cities</span></Link>
    <div className="all-insights-heading"><p className="page-kicker">Cross-city analysis</p><h1>Air quality across cities</h1><p>Compare AQI and pollutant concentrations with weather conditions across cities for the selected time range. Use the metric relationship, scatter, and group comparison controls to explore combinations.</p></div>
    <Suspense fallback={<InsightsLoading />}>
      <InsightsRange />
    </Suspense>
  </div></main>;
}
