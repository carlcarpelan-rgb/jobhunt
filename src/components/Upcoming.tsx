"use client";

import Link from "next/link";
import { useStore, today, daysSince, addDays } from "@/lib/store";
import { MEETING_FORMATS } from "@/lib/options";
import { fmtDate, fmtDateTime } from "./ui";

function greeting() {
  const h = new Date().getHours();
  return h < 5 ? "God natt" : h < 10 ? "God morgon" : h < 18 ? "Hej" : "God kväll";
}

/** Dagens brief: möten, deadlines, väntade besked och jobb som legat tysta. */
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

  const name = data.profile.preferredName || data.profile.name.split(" ")[0];
  const todays = meetings.filter((m) => m.start.slice(0, 10) === t);
  const unprepared = meetings.filter((m) => m.talkingPoints.length === 0);
  const summary = [
    todays.length ? `${todays.length} ${todays.length === 1 ? "möte" : "möten"} i dag` : "",
    unprepared.length ? `${unprepared.length} ${unprepared.length === 1 ? "möte" : "möten"} att förbereda` : "",
    quiet.length ? `${quiet.length} jobb att följa upp` : "",
    deadlines.length ? `${deadlines.length} ${deadlines.length === 1 ? "ansökan" : "ansökningar"} med deadline i veckan` : "",
  ].filter(Boolean);

  if (!meetings.length && !deadlines.length && !decisions.length && !quiet.length)
    return (
      <section className="card mb-5 p-4 text-sm">
        <b>{greeting()}{name ? `, ${name}` : ""}!</b> Inget som brådskar de närmaste sju dagarna.
      </section>
    );

  return (
    <section className="card mb-5 p-4">
      <h2 className="text-sm font-semibold">
        {greeting()}
        {name ? `, ${name}` : ""}!
      </h2>
      <p className="mb-3 text-sm text-zinc-600">{summary.length ? `Du har ${summary.join(", ")}.` : "Det här händer de närmaste sju dagarna."}</p>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {meetings.length > 0 && (
          <List title="Möten">
            {meetings.map((m) => (
              <li key={m.id}>
                <Link href={`/jobb/${m.jobId}/mote/${m.id}`} className="hover:underline">
                  <b>{fmtDateTime(m.start)}</b> · {MEETING_FORMATS[m.format]}
                  <div className="text-zinc-500">{jobName(m.jobId)}</div>
                  {m.talkingPoints.length === 0 && <div className="text-xs text-amber-700">Inte förberett än</div>}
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
