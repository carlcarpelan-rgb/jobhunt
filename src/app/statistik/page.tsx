"use client";

import { useStore, addDays, daysSince } from "@/lib/store";
import { ORIGINS, STAGES } from "@/lib/options";
import type { Job } from "@/lib/types";
import {
  daysToFirstResponse,
  gotCallback,
  gotInterview,
  gotOffer,
  gotResponse,
  isoWeek,
  maxStageReached,
  median,
  pct,
} from "@/lib/stats";
import { Empty } from "@/components/ui";

export default function StatsPage() {
  const { data, tag, cv, loaded } = useStore();
  if (!loaded) return null;

  // Statistiken räknar alla jobb du faktiskt sökt (även arkiverade).
  const applied = data.jobs.filter((j) => j.stage !== "intresserad" || j.appliedDate);
  if (applied.length === 0)
    return (
      <div>
        <h1 className="mb-4 text-xl font-semibold">Statistik</h1>
        <Empty>Statistiken fylls på när du har sökt några jobb.</Empty>
      </div>
    );

  const responses = applied.filter((j) => gotResponse(j, data));
  const callbacks = applied.filter((j) => gotCallback(j, data));
  const interviews = applied.filter((j) => gotInterview(j, data));
  const ttr = applied.map((j) => daysToFirstResponse(j, data)).filter((x): x is number => x !== null);

  // Ansökningar per vecka, senaste 12 veckorna
  const weeks: { label: string; key: string; n: number }[] = [];
  for (let i = 11; i >= 0; i--) {
    const d = addDays(-i * 7);
    const w = isoWeek(d);
    weeks.push({ label: `v${w.week}`, key: `${w.year}-${w.week}`, n: 0 });
  }
  for (const j of applied) {
    if (!j.appliedDate) continue;
    const w = isoWeek(j.appliedDate);
    const slot = weeks.find((x) => x.key === `${w.year}-${w.week}`);
    if (slot) slot.n++;
  }
  const maxWeek = Math.max(1, ...weeks.map((w) => w.n));

  // Tratt
  const funnel = STAGES.filter((s) => ["sokt", "forsta_kontakt", "intervju", "erbjudande"].includes(s.key)).map((s, i) => ({
    label: s.label,
    n: i === 0 ? applied.length : applied.filter((j) => maxStageReached(j, data) >= STAGES.findIndex((x) => x.key === s.key)).length,
  }));

  // Grupperingar
  const groupBy = (keyFn: (j: Job) => string[]) => {
    const m = new Map<string, Job[]>();
    for (const j of applied) for (const k of keyFn(j)) m.set(k, [...(m.get(k) ?? []), j]);
    return [...m.entries()]
      .map(([k, jobs]) => ({
        key: k,
        n: jobs.length,
        callback: pct(jobs.filter((j) => gotCallback(j, data)).length, jobs.length),
        interview: pct(jobs.filter((j) => gotInterview(j, data)).length, jobs.length),
        ttr: median(jobs.map((j) => daysToFirstResponse(j, data)).filter((x): x is number => x !== null)),
      }))
      .sort((a, b) => b.n - a.n);
  };
  const tagsOf = (j: Job, kind: string) => {
    const names = j.tagIds.map(tag).filter((t) => t && t.kind === kind).map((t) => t!.name);
    return names.length ? names : ["Ej taggad"];
  };

  const ghosted = applied.filter(
    (j) =>
      j.stage !== "avslutad" &&
      !gotResponse(j, data) &&
      j.appliedDate &&
      (daysSince(j.appliedDate) ?? 0) > (j.longProcess ? 42 : 21),
  );

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <h1 className="text-xl font-semibold">Statistik</h1>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
        <Kpi label="Sökta jobb" value={applied.length} />
        <Kpi label="Fått svar" value={`${pct(responses.length, applied.length)} %`} sub={`${responses.length} st, inkl. avslag`} />
        <Kpi label="Callback" value={`${pct(callbacks.length, applied.length)} %`} sub={`${callbacks.length} st`} />
        <Kpi label="Intervju" value={`${pct(interviews.length, applied.length)} %`} sub={`${interviews.length} st`} />
        <Kpi label="Erbjudanden" value={applied.filter((j) => gotOffer(j, data)).length} />
        <Kpi label="Tid till svar" value={median(ttr) !== null ? `${median(ttr)} d` : "–"} sub="median" />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Ansökningar per vecka">
          <div className="flex h-40 items-end gap-1.5">
            {weeks.map((w) => (
              <div key={w.key} className="flex flex-1 flex-col items-center gap-1">
                <span className="text-xs text-zinc-500">{w.n || ""}</span>
                <div className="w-full rounded-t bg-sky-500" style={{ height: `${(w.n / maxWeek) * 110}px` }} />
                <span className="text-[10px] text-zinc-500">{w.label}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card title="Tratt">
          <div className="space-y-2">
            {funnel.map((f, i) => (
              <div key={f.label}>
                <div className="mb-0.5 flex justify-between text-xs">
                  <span>{f.label}</span>
                  <span className="text-zinc-500">
                    {f.n} {i > 0 && `(${pct(f.n, funnel[i - 1].n)} % av föregående)`}
                  </span>
                </div>
                <div className="h-5 rounded bg-zinc-100">
                  <div className="h-5 rounded bg-violet-500" style={{ width: `${pct(f.n, funnel[0].n)}%` }} />
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Breakdown title="Per bransch" rows={groupBy((j) => tagsOf(j, "bransch"))} />
        <Breakdown title="Per rolltyp" rows={groupBy((j) => tagsOf(j, "roll"))} />
        <Breakdown title="Egen ansökan eller kontaktad" rows={groupBy((j) => [j.origin ? ORIGINS[j.origin] : "Ej angivet"])} />
        <Breakdown title="Per CV-version" rows={groupBy((j) => [cv(j.cvVersionId)?.name ?? "Ingen vald"])} />
      </div>

      <Card title={`Inget svar på länge (${ghosted.length})`}>
        {ghosted.length === 0 ? (
          <p className="text-sm text-zinc-500">Inga. Snyggt.</p>
        ) : (
          <ul className="text-sm">
            {ghosted.map((j) => (
              <li key={j.id}>
                <a href={`/jobb/${j.id}`} className="hover:underline">
                  {j.title}
                </a>{" "}
                <span className="text-zinc-500">
                  sökt {j.appliedDate}, {daysSince(j.appliedDate!)} dagar sedan
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-2 text-xs text-zinc-500">Mer än 3 veckor utan svar, eller 6 veckor för jobb markerade som lång process.</p>
      </Card>
    </div>
  );
}

function Kpi({ label, value, sub }: { label: string; value: React.ReactNode; sub?: string }) {
  return (
    <div className="card p-4">
      <div className="label">{label}</div>
      <div className="text-2xl font-semibold">{value}</div>
      {sub && <div className="text-xs text-zinc-500">{sub}</div>}
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="card p-4">
      <h2 className="mb-3 text-sm font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Breakdown({
  title,
  rows,
}: {
  title: string;
  rows: { key: string; n: number; callback: number; interview: number; ttr: number | null }[];
}) {
  return (
    <Card title={title}>
      <table className="w-full text-sm">
        <thead className="text-xs text-zinc-500">
          <tr>
            <th className="pb-1 text-left font-medium" />
            <th className="pb-1 text-right font-medium">Sökta</th>
            <th className="w-40 pb-1 pl-3 text-left font-medium">Callback</th>
            <th className="pb-1 text-right font-medium">Intervju</th>
            <th className="pb-1 text-right font-medium">Svarstid</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="border-t border-zinc-100">
              <td className="py-1.5">{r.key}</td>
              <td className="py-1.5 text-right">{r.n}</td>
              <td className="py-1.5 pl-3">
                <div className="flex items-center gap-2">
                  <div className="h-2 flex-1 rounded bg-zinc-100">
                    <div className="h-2 rounded bg-emerald-500" style={{ width: `${r.callback}%` }} />
                  </div>
                  <span className="w-9 text-right text-xs">{r.callback} %</span>
                </div>
              </td>
              <td className="py-1.5 text-right text-xs">{r.interview} %</td>
              <td className="py-1.5 text-right text-xs">{r.ttr !== null ? `${r.ttr} d` : "–"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
