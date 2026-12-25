import { cacheLife } from "next/cache";
import { profile } from "@/data/content";
import { ContributionGraph } from "./ContributionGraph";
import { rise } from "./rise";

const CELL = 8;
const STEP = 10.5; // cell plus gap

type Activity = { days: { date: string; level: number; count: number }[]; total: string };

/** Reads the public contribution calendar GitHub shows on a profile. No token needed. */
async function getActivity(): Promise<Activity | null> {
  "use cache";
  try {
    const user = new URL(profile.github).pathname.slice(1);
    const res = await fetch(`https://github.com/users/${user}/contributions`, {
      headers: { "X-Requested-With": "XMLHttpRequest" },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
    const html = await res.text();

    // The exact counts are only in the tooltips, which point back at each day by id
    const counts = new Map([...html.matchAll(/<tool-tip[^>]*\sfor="([^"]+)"[^>]*>\s*(\d[\d,]*|No) contribution/g)]
      .map(([, id, count]) => [id, Number(count.replace(/\D/g, ""))]));
    const days = [...html.matchAll(/<td[^>]*data-date="([\d-]+)"[^>]*\sid="([^"]+)"[^>]*data-level="(\d)"/g)]
      .map(([, date, id, level]) => ({ date, level: Number(level), count: counts.get(id) ?? NaN }))
      .sort((a, b) => a.date.localeCompare(b.date));
    const total = html.match(/([\d,]+)\s+contributions?\s+in the last year/)?.[1];
    if (days.length < 300 || !total || days.some((d) => Number.isNaN(d.count))) throw new Error("GitHub changed its calendar markup");

    cacheLife("hours");
    return { days, total };
  } catch (error) {
    console.warn("GitHub graph hidden:", error);
    cacheLife("minutes"); // try again soon
    return null;
  }
}

export async function GitHubGraph() {
  const activity = await getActivity();
  if (!activity) return null; // the page simply goes without it

  // One path per level keeps this to a few kilobytes instead of 370 elements.
  const paths = ["", "", "", "", ""];
  activity.days.forEach(({ level }, i) => {
    const x = Math.floor(i / 7) * STEP;
    const y = (i % 7) * STEP;
    paths[level] += `M${x} ${y}h${CELL}v${CELL}h-${CELL}z`;
  });
  const label = `${activity.total} contributions in the last year`;

  return (
    <section className="activity" aria-labelledby="github" data-reveal="">
      <h2 id="github" {...rise(0)}>GitHub</h2>
      <ContributionGraph
        start={activity.days[0].date}
        counts={activity.days.map((d) => d.count)}
        levels={paths}
        cell={CELL}
        step={STEP}
      />
      <div className="job" {...rise(3)}>
        <p className="role">{label}</p>
        <p className="links"><a href={profile.github} target="_blank" rel="noreferrer">Profile<span className="sr-only"> on GitHub</span></a></p>
      </div>
    </section>
  );
}
