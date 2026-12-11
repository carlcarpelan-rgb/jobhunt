"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useStore, daysSince } from "@/lib/store";
import { CHANNELS, ORIGINS, STAGES, stageIndex } from "@/lib/options";
import type { Channel, Origin, StageKey } from "@/lib/types";
import { Empty, JobTags, OptionSelect, StageIndicator, fmtDate } from "@/components/ui";

type SortKey = "stage" | "activity" | "applied" | "company" | "title";

export default function ListPage() {
  const { data, loaded, company, lastActivity } = useStore();
  const [q, setQ] = useState("");
  const [stage, setStage] = useState<StageKey | "">("");
  const [tagId, setTagId] = useState("");
  const [origin, setOrigin] = useState<Origin | null>(null);
  const [channel, setChannel] = useState<Channel | null>(null);
  const [showClosed, setShowClosed] = useState(false);
  const [sort, setSort] = useState<SortKey>("stage");
  const [asc, setAsc] = useState(false);

  const rows = useMemo(() => {
    const ql = q.toLowerCase();
    const list = data.jobs
      .filter((j) => !j.archived)
      .filter((j) => showClosed || j.stage !== "avslutad")
      .filter((j) => !stage || j.stage === stage)
      .filter((j) => !tagId || j.tagIds.includes(tagId))
      .filter((j) => !origin || j.origin === origin)
      .filter((j) => !channel || j.channel === channel)
      .filter(
        (j) =>
          !ql ||
          j.title.toLowerCase().includes(ql) ||
          (company(j.companyId)?.name ?? "").toLowerCase().includes(ql) ||
          j.notes.toLowerCase().includes(ql),
      )
      .map((j) => ({ job: j, company: company(j.companyId)?.name ?? "", activity: lastActivity(j.id) }));
    const cmp: Record<SortKey, (a: (typeof list)[0], b: (typeof list)[0]) => number> = {
      stage: (a, b) => stageIndex(a.job.stage) - stageIndex(b.job.stage),
      activity: (a, b) => a.activity.localeCompare(b.activity),
      applied: (a, b) => (a.job.appliedDate ?? "").localeCompare(b.job.appliedDate ?? ""),
      company: (a, b) => a.company.localeCompare(b.company, "sv"),
      title: (a, b) => a.job.title.localeCompare(b.job.title, "sv"),
    };
    list.sort((a, b) => cmp[sort](a, b) * (asc ? 1 : -1));
    return list;
  }, [data.jobs, q, stage, tagId, origin, channel, showClosed, sort, asc, company, lastActivity]);

  if (!loaded) return null;

  const onSort = (k: SortKey) => {
    if (sort === k) setAsc(!asc);
    else {
      setSort(k);
      setAsc(k === "company" || k === "title");
    }
  };

  return (
    <div>
      <h1 className="mb-4 text-xl font-semibold">Lista</h1>
      <div className="mb-4 grid gap-2 md:grid-cols-3 xl:grid-cols-6">
        <input className="input" placeholder="Sök titel, företag, anteckning…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input" value={stage} onChange={(e) => setStage(e.target.value as StageKey | "")}>
          <option value="">Alla steg</option>
          {STAGES.map((s) => (
            <option key={s.key} value={s.key}>
              {s.label}
            </option>
          ))}
        </select>
        <select className="input" value={tagId} onChange={(e) => setTagId(e.target.value)}>
          <option value="">Alla taggar</option>
          {data.tags.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        <OptionSelect options={ORIGINS} value={origin} onChange={setOrigin} placeholder="Alla ursprung" />
        <OptionSelect options={CHANNELS} value={channel} onChange={setChannel} placeholder="Alla kanaler" />
        <label className="flex items-center gap-2 text-sm text-zinc-600">
          <input type="checkbox" checked={showClosed} onChange={(e) => setShowClosed(e.target.checked)} /> Visa avslutade
        </label>
      </div>
      {rows.length === 0 ? (
        <Empty>Inga jobb matchar.</Empty>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-zinc-200 text-xs uppercase tracking-wide text-zinc-500">
              <tr>
                <Th sort={sort} asc={asc} onSort={onSort} k="title">Jobb</Th>
                <Th sort={sort} asc={asc} onSort={onSort} k="company">Företag</Th>
                <Th sort={sort} asc={asc} onSort={onSort} k="stage">Steg</Th>
                <th className="px-3 py-2 text-left font-medium">Taggar</th>
                <th className="px-3 py-2 text-left font-medium">Ursprung</th>
                <Th sort={sort} asc={asc} onSort={onSort} k="applied">Sökt</Th>
                <Th sort={sort} asc={asc} onSort={onSort} k="activity">Senast</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ job, company, activity }) => (
                <tr key={job.id} className="border-b border-zinc-100 last:border-0 hover:bg-zinc-50">
                  <td className="px-3 py-2 font-medium">
                    <Link href={`/jobb/${job.id}`} className="hover:underline">
                      {job.title || "Namnlöst jobb"}
                    </Link>
                  </td>
                  <td className="px-3 py-2">{company}</td>
                  <td className="px-3 py-2">
                    <div className="text-xs text-zinc-600">{STAGES[stageIndex(job.stage)].label}</div>
                    <StageIndicator job={job} compact />
                  </td>
                  <td className="px-3 py-2">
                    <JobTags job={job} />
                  </td>
                  <td className="px-3 py-2 text-xs text-zinc-600">{job.origin ? ORIGINS[job.origin] : "–"}</td>
                  <td className="px-3 py-2 text-zinc-600">{fmtDate(job.appliedDate)}</td>
                  <td className="px-3 py-2 text-zinc-600">{activity ? `${daysSince(activity)} d` : "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Th({
  k,
  sort,
  asc,
  onSort,
  children,
}: {
  k: SortKey;
  sort: SortKey;
  asc: boolean;
  onSort: (k: SortKey) => void;
  children: React.ReactNode;
}) {
  return (
    <th className="px-3 py-2 text-left font-medium">
      <button onClick={() => onSort(k)} className="hover:text-zinc-900">
        {children} {sort === k ? (asc ? "↑" : "↓") : ""}
      </button>
    </th>
  );
}
