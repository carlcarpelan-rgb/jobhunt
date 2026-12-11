"use client";

import { useState } from "react";
import Link from "next/link";
import { useStore } from "@/lib/store";
import { STAGES } from "@/lib/options";
import type { StageKey } from "@/lib/types";
import { JobCard } from "@/components/JobCard";
import { Upcoming } from "@/components/Upcoming";
import { Empty } from "@/components/ui";

export default function KanbanPage() {
  const { data, loaded, setStage } = useStore();
  const [over, setOver] = useState<StageKey | null>(null);
  const jobs = data.jobs.filter((j) => !j.archived);

  if (!loaded) return null;

  return (
    <div>
      <header className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-semibold">Kanban</h1>
        <span className="text-sm text-zinc-500">{jobs.filter((j) => j.stage !== "avslutad").length} aktiva jobb</span>
      </header>
      <Upcoming />
      {jobs.length === 0 ? (
        <Empty>
          Inga jobb än. <Link href="/jobb/ny" className="underline">Lägg till ditt första</Link>, eller ladda exempeldata under{" "}
          <Link href="/installningar" className="underline">Inställningar</Link>.
        </Empty>
      ) : (
        <div className="flex gap-3 overflow-x-auto pb-4">
          {STAGES.map((s) => {
            const col = jobs.filter((j) => j.stage === s.key);
            return (
              <div
                key={s.key}
                onDragOver={(e) => {
                  e.preventDefault();
                  setOver(s.key);
                }}
                onDragLeave={() => setOver(null)}
                onDrop={(e) => {
                  const id = e.dataTransfer.getData("text/job-id");
                  if (id) setStage(id, s.key);
                  setOver(null);
                }}
                className={`flex w-60 shrink-0 flex-col gap-2 rounded-lg p-2 ${over === s.key ? "bg-zinc-200" : "bg-zinc-100"}`}
              >
                <div className="flex items-center gap-2 px-1 text-xs font-semibold uppercase tracking-wide text-zinc-600">
                  <span className={`h-2 w-2 rounded-full ${s.color}`} />
                  {s.label}
                  <span className="ml-auto font-normal text-zinc-400">{col.length}</span>
                </div>
                {col.map((j) => (
                  <JobCard key={j.id} job={j} draggable />
                ))}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
