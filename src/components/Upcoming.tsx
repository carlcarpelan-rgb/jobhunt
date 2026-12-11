"use client";

import Link from "next/link";
import { useStore, today, daysSince, addDays } from "@/lib/store";
import { MEETING_FORMATS } from "@/lib/options";
import { fmtDate, fmtDateTime } from "./ui";

/** "Närmaste 7 dagarna": möten, deadlines, väntade besked och jobb som legat tysta. */
export function Upcoming() {
  const { data, company, lastActivity } = useStore();
  const t = today();
  const in7 = addDays(7);
  const active = data.jobs.filter((j) => !j.archived && j.stage !== "avslutad");
  const jobName = (id: string) => {
    const j = data.jobs.find((x) => x.id === id);
    return j ? `${j.title}${company(j.companyId) ? " · " + company(j.companyId)!.name : ""}` : "";
  };

  const meetings = data.meetings
    .filter((m) => !m.completed && m.start.slice(0, 10) >= t && m.start.slice(0, 10) <= in7)
    .sort((a, b) => a.start.localeCompare(b.start));
  const deadlines = active.filter((j) => j.stage === "intresserad" && j.deadline && j.deadline >= t && j.deadline <= in7);
  const decisions = active.filter((j) => j.expectedDecision && j.expectedDecision <= in7);
  const quiet = active.filter((j) => {
    if (j.stage === "intresserad") return false;
    const d = daysSince(lastActivity(j.id));
    const limit = j.longProcess ? 28 : 14;
    return d !== null && d >= limit;
  });

  if (!meetings.length && !deadlines.length && !decisions.length && !quiet.length) return null;

  return (
    <section className="card mb-5 p-4">
      <h2 className="mb-3 text-sm font-semibold">Närmaste 7 dagarna</h2>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {meetings.length > 0 && (
          <List title="Möten">
            {meetings.map((m) => (
              <li key={m.id}>
                <Link href={`/jobb/${m.jobId}/mote/${m.id}`} className="hover:underline">
                  <b>{fmtDateTime(m.start)}</b> · {MEETING_FORMATS[m.format]}
                  <div className="text-zinc-500">{jobName(m.jobId)}</div>
                </Link>
              </li>
            ))}
          </List>
        )}
        {deadlines.length > 0 && (
          <List title="Sista ansökningsdag">
            {deadlines.map((j) => (
              <li key={j.id}>
                <Link href={`/jobb/${j.id}`} className="hover:underline">
                  <b>{fmtDate(j.deadline)}</b> · {jobName(j.id)}
                </Link>
              </li>
            ))}
          </List>
        )}
        {decisions.length > 0 && (
          <List title="Väntat besked">
            {decisions.map((j) => (
              <li key={j.id}>
                <Link href={`/jobb/${j.id}`} className="hover:underline">
                  <b>{fmtDate(j.expectedDecision)}</b> · {jobName(j.id)}
                </Link>
              </li>
            ))}
          </List>
        )}
        {quiet.length > 0 && (
          <List title="Tyst länge, följ upp?">
            {quiet.map((j) => (
              <li key={j.id}>
                <Link href={`/jobb/${j.id}`} className="hover:underline">
                  {jobName(j.id)} <span className="text-zinc-500">({daysSince(lastActivity(j.id))} dagar)</span>
                </Link>
              </li>
            ))}
          </List>
        )}
      </div>
    </section>
  );
}

function List({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="label">{title}</div>
      <ul className="space-y-1.5 text-sm">{children}</ul>
    </div>
  );
}
