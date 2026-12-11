"use client";

import { useState } from "react";
import Link from "next/link";
import { useStore } from "@/lib/store";
import { CLOSE_REASONS } from "@/lib/options";
import { Empty, JobTags, fmtDate } from "@/components/ui";

export default function ArchivePage() {
  const { data, company, contact, loaded } = useStore();
  const [q, setQ] = useState("");
  if (!loaded) return null;
  const ql = q.toLowerCase();
  const jobs = data.jobs
    .filter((j) => j.archived || j.stage === "avslutad")
    .filter((j) => {
      if (!ql) return true;
      const hay = [
        j.title,
        company(j.companyId)?.name,
        j.notes,
        j.adText,
        ...j.contactIds.map((c) => contact(c)?.name),
        ...j.tagIds.map((t) => data.tags.find((x) => x.id === t)?.name),
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(ql);
    })
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="mb-4 text-xl font-semibold">Arkiv</h1>
      <input
        className="input mb-4 max-w-md"
        placeholder="Sök på företag, kontakt, tagg eller fritext"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      {jobs.length === 0 ? (
        <Empty>Inga avslutade eller arkiverade jobb.</Empty>
      ) : (
        <div className="card divide-y divide-zinc-100">
          {jobs.map((j) => (
            <div key={j.id} className="flex items-center justify-between gap-3 p-3">
              <div className="min-w-0">
                <Link href={`/jobb/${j.id}`} className="font-medium hover:underline">
                  {j.title}
                </Link>
                <div className="text-xs text-zinc-500">
                  {company(j.companyId)?.name} · sökt {fmtDate(j.appliedDate)} ·{" "}
                  {j.closeReason ? CLOSE_REASONS[j.closeReason] : j.archived ? "Arkiverad" : "Avslutad"}
                </div>
                <div className="mt-1">
                  <JobTags job={j} />
                </div>
              </div>
              <Link href={`/jobb/${j.id}/pdf`} className="btn shrink-0">
                Arkiv-PDF
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
