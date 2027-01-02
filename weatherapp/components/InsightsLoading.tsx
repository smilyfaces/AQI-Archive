export function InsightsLoading({ label = "Loading city rankings and insights..." }: { label?: string }) {
  return (
    <div className="chart-panel insights-loading" role="status" aria-label={label}>
      <div className="skeleton skeleton-line large" />
      <div className="skeleton skeleton-chart" />
    </div>
  );
}
