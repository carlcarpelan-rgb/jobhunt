"use client";

import Link from "next/link";
import type { Job } from "@/lib/types";
import { useStore, daysSince } from "@/lib/store";
import { ORIGINS } from "@/lib/options";
import { JobTags, StageIndicator } from "./ui";

export function JobCard({ job, draggable = false }: { job: Job; draggable?: boolean }) {
  const { company, lastActivity } = useStore();
  const d = daysSince(lastActivity(job.id));
  return (
    <Link
      href={`/jobb/${job.id}`}
      draggable={draggable}
      onDragStart={(e) => e.dataTransfer.setData("text/job-id", job.id)}
      className="card block space-y-2 p-3 shadow-sm transition hover:border-zinc-400"
    >
      <div>
        <div className="text-sm font-medium leading-snug">{job.title || "Namnlöst jobb"}</div>
        <div className="text-xs text-zinc-500">{company(job.companyId)?.name ?? "Okänt företag"}</div>
      </div>
      <JobTags job={job} />
      <StageIndicator job={job} compact />
      <div className="flex justify-between text-xs text-zinc-500">
        <span>{job.origin && job.origin !== "jag_sokte" ? "↘ " + ORIGINS[job.origin].split(" kontaktade")[0] : ""}</span>
        <span>{d !== null ? (d === 0 ? "idag" : `${d} d sedan`) : ""}</span>
      </div>
    </Link>
  );
}
