import { analysisPeriods } from "@/lib/analysis-periods";
import { getAllReadings } from "@/lib/data";
import { calculateInsights, type InsightsDataset } from "@/lib/insights-analysis";
import { rememberInsightsDataset } from "@/lib/insights-data";
import { rankCitiesByAqi } from "@/lib/statistics";
import type { ArchiveResult } from "@/components/InsightsLoading";

export async function GET(request: Request) {
  const key = new URL(request.url).searchParams.get("period");
  const period = analysisPeriods.find(item => item.key === key);
  if (!period) return new Response("Invalid period", { status: 400 });

  const abort = new AbortController();
  const signal = AbortSignal.any([request.signal, abort.signal]);
  const stream = new ReadableStream({
    async start(controller) {
      const encoder = new TextEncoder();
      function send(event: string, data: unknown) {
        signal.throwIfAborted();
        controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      }
      try {
        // Reserve the last step for computing the rankings and report.
        const { readings, cities, error, localFallback, asOf } = await getAllReadings(
          period.duration, Date.now(),
          (completed, total) => send("progress", { completed, total }), signal,
        );
        if (error) return send("failed", {});
        await new Promise<void>(resolve => setImmediate(resolve));
        signal.throwIfAborted();
        const source = { asOf, archivePeriod: period.key };
        const dataset: InsightsDataset = { readings, cities, now: asOf, timezone: "UTC", scope: { kind: "global" } };
        const initialReport = calculateInsights(dataset, {
          period: period.key, includeManual: false, sampleSize: null, sampleSeed: 0,
        });
        const ranks = rankCitiesByAqi(readings, cities, dataset.scope);
        rememberInsightsDataset(source, dataset);
        send("report", {
          source, initialReport, localFallback, ranking: ranks.status === "ok" ? ranks.value : [],
        } satisfies ArchiveResult);
      } catch (error) {
        if (!signal.aborted) {
          console.error("Insights archive failed", error);
          send("failed", {});
        }
      } finally {
        if (!signal.aborted) controller.close();
      }
    },
    cancel() { abort.abort(); },
  });
  return new Response(stream, { headers: {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-store, no-transform",
    "X-Accel-Buffering": "no",
  } });
}
