import { createClient } from "@supabase/supabase-js";
import { afterEach, expect, it, vi } from "vitest";
import { analysisPeriods, defaultInsightsPeriod } from "./analysis-periods";
import { getAllReadings } from "./data";

vi.mock("@supabase/supabase-js", () => ({ createClient: vi.fn() }));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

it("limits the default Insights query to 24 hours and allows an all-time query", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-11-18T15:00:00Z"));
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.test");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "test-key");
  const query = {
    select: vi.fn().mockReturnThis(),
    lte: vi.fn().mockReturnThis(),
    filter: vi.fn().mockReturnThis(),
    limit: vi.fn().mockResolvedValue({ data: [], error: null }),
    order: vi.fn().mockReturnThis(),
    range: vi.fn().mockResolvedValue({ data: [], error: null }),
  };
  const from = vi.fn((table: string) => table === "readings" ? query : {
    select: () => ({ eq: async () => ({ data: [], error: null }) }),
  });
  vi.mocked(createClient).mockReturnValue({ from } as unknown as ReturnType<typeof createClient>);

  const defaultPeriod = analysisPeriods.find(item => item.key === defaultInsightsPeriod)!;
  await getAllReadings(defaultPeriod.duration);
  expect(query.filter).toHaveBeenCalledWith("recorded_at", "gte", "2026-11-17T15:00:00.000Z");
  expect(query.lte).toHaveBeenCalledWith("recorded_at", "2026-11-18T15:00:00.000Z");

  query.filter.mockClear();
  await getAllReadings();
  expect(query.limit).toHaveBeenCalledWith(1);
  expect(query.filter).not.toHaveBeenCalled();
});

it("pages within each day and includes shared timestamps only once", async () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.test");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "test-key");
  const day = 86_400_000;
  const rows = [0, ...Array(1001).fill(day), 2 * day].map((time, id) => ({
    id, recorded_at: new Date(time).toISOString(),
  }));
  const from = (table: string) => {
    if (table === "cities") return { select: () => ({ eq: async () => ({ data: [] }) }) };
    let selected = rows;
    return {
      select(columns: string) {
        expect(columns).not.toContain("*");
        return this;
      },
      order() { return this; },
      lte(_: string, upper: string) {
        selected = selected.filter(row => row.recorded_at <= upper);
        return this;
      },
      filter(_: string, op: string, lower: string) {
        selected = selected.filter(row => op === "gt" ? row.recorded_at > lower : row.recorded_at >= lower);
        return this;
      },
      async limit(n: number) { return { data: selected.slice(0, n) }; },
      async range(start: number, end: number) { return { data: selected.slice(start, end + 1) }; },
    };
  };
  vi.mocked(createClient).mockReturnValue({ from } as unknown as ReturnType<typeof createClient>);
  for (const duration of [2 * day, Infinity]) {
    const progress = vi.fn();
    const result = await getAllReadings(duration, 2 * day, progress);
    expect(progress.mock.calls).toEqual([[1, 2], [2, 2]]);
    expect(result.readings).toEqual(rows);
  }
});
