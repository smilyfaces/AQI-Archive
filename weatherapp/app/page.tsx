import { Suspense } from "react";
import { HomeDashboard } from "@/components/HomeDashboard";
import { getCities } from "@/lib/data";

export const revalidate = 300;

export default function Home() {
  return (
    <main id="main-content" className="page-main">
      <Suspense fallback={
        <div className="page-container city-list" role="status" aria-label="Loading cities">
          <div className="skeleton skeleton-line large" />
          {Array.from({ length: 3 }, (_, index) => (
            <div className="skeleton city-row-skeleton" key={index} />
          ))}
        </div>
      }>
        <HomeContent />
      </Suspense>
    </main>
  );
}

async function HomeContent() {
  const data = await getCities();
  return <HomeDashboard {...data} />;
}
