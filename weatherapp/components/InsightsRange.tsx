"use client";

import { createContext, useLayoutEffect, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { AnalysisPeriod } from "@/lib/analysis-periods";
import { InsightsLoading } from "./InsightsLoading";

export const ChangeInsightsRange = createContext<((period: AnalysisPeriod) => void) | null>(null);

export function InsightsRange({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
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
    startTransition(() => router.replace(url.pathname + url.search + url.hash, { scroll: false }));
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

  return <ChangeInsightsRange.Provider value={changeRange}>
    {pending && <InsightsLoading label="Loading readings for the selected range..." />}
    <div className="insights-results" ref={content} hidden={pending}>{children}</div>
  </ChangeInsightsRange.Provider>;
}
