"use client";

import { useState } from "react";
import Link from "next/link";
import { useStore, today } from "@/lib/store";
import { MEETING_FORMATS } from "@/lib/options";

type Item = { date: string; time?: string; label: string; href: string; kind: "mote" | "deadline" | "besked" };

const KIND_STYLE: Record<Item["kind"], string> = {
  mote: "bg-violet-100 text-violet-900",
  deadline: "bg-amber-100 text-amber-900",
  besked: "bg-sky-100 text-sky-900",
};

export default function CalendarPage() {
  const { data, company, loaded } = useStore();
  const [offset, setOffset] = useState(0);
  if (!loaded) return null;

  const base = new Date();
  const first = new Date(base.getFullYear(), base.getMonth() + offset, 1);
  const monthName = first.toLocaleDateString("sv-SE", { month: "long", year: "numeric" });
  const startPad = (first.getDay() + 6) % 7; // måndag först
  const daysInMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const iso = (d: number) =>
    `${first.getFullYear()}-${String(first.getMonth() + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

  const name = (jobId: string) => {
    const j = data.jobs.find((x) => x.id === jobId);
    return j ? company(j.companyId)?.name || j.title : "";
  };
  const items: Item[] = [
    ...data.meetings.map((m) => ({
      date: m.start.slice(0, 10),
      time: m.start.slice(11, 16),
      label: `${name(m.jobId)} (${MEETING_FORMATS[m.format]})`,
      href: `/jobb/${m.jobId}/mote/${m.id}`,
      kind: "mote" as const,
    })),
    ...data.jobs
      .filter((j) => !j.archived && j.deadline && j.stage === "intresserad")
      .map((j) => ({ date: j.deadline!, label: `Sista dag: ${company(j.companyId)?.name || j.title}`, href: `/jobb/${j.id}`, kind: "deadline" as const })),
    ...data.jobs
      .filter((j) => !j.archived && j.expectedDecision && j.stage !== "avslutad")
      .map((j) => ({ date: j.expectedDecision!, label: `Besked: ${company(j.companyId)?.name || j.title}`, href: `/jobb/${j.id}`, kind: "besked" as const })),
  ];

  const t = today();
  return (
    <div>
      <header className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-semibold capitalize">{monthName}</h1>
        <div className="flex gap-2">
          <button className="btn" onClick={() => setOffset(offset - 1)}>
            ←
          </button>
          <button className="btn" onClick={() => setOffset(0)}>
            Idag
          </button>
          <button className="btn" onClick={() => setOffset(offset + 1)}>
            →
          </button>
        </div>
      </header>
      <div className="mb-3 flex gap-3 text-xs">
        <span className={`rounded px-1.5 ${KIND_STYLE.mote}`}>Möte</span>
        <span className={`rounded px-1.5 ${KIND_STYLE.deadline}`}>Sista ansökningsdag</span>
        <span className={`rounded px-1.5 ${KIND_STYLE.besked}`}>Väntat besked</span>
      </div>
      <div className="grid grid-cols-7 gap-px overflow-hidden rounded-lg border border-zinc-200 bg-zinc-200 text-sm">
        {["Mån", "Tis", "Ons", "Tor", "Fre", "Lör", "Sön"].map((d) => (
          <div key={d} className="bg-zinc-50 px-2 py-1 text-xs font-medium text-zinc-500">
            {d}
          </div>
        ))}
        {Array.from({ length: startPad }).map((_, i) => (
          <div key={"p" + i} className="min-h-28 bg-zinc-50" />
        ))}
        {Array.from({ length: daysInMonth }).map((_, i) => {
          const date = iso(i + 1);
          const dayItems = items.filter((it) => it.date === date).sort((a, b) => (a.time ?? "").localeCompare(b.time ?? ""));
          return (
            <div key={date} className={`min-h-28 bg-white p-1.5 ${date === t ? "ring-2 ring-inset ring-zinc-900" : ""}`}>
              <div className="mb-1 text-xs text-zinc-500">{i + 1}</div>
              <div className="space-y-1">
                {dayItems.map((it, k) => (
                  <Link key={k} href={it.href} className={`block truncate rounded px-1 py-0.5 text-xs ${KIND_STYLE[it.kind]}`}>
                    {it.time && <b>{it.time} </b>}
                    {it.label}
                  </Link>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
