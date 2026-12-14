"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useStore, uid } from "@/lib/store";
import { CONTACT_TYPES, MEETING_FORMATS, ORIGINS, detectFormat } from "@/lib/options";
import type { Meeting, TalkingPoint } from "@/lib/types";
import { OptionSelect, fmtDate, fmtDateTime } from "@/components/ui";
import { PrepButton } from "@/components/Coach";

/** Intervjuvy: allt du behöver framför dig under samtalet. */
function MeetingPageInner() {
  const { id, mid } = useParams<{ id: string; mid: string }>();
  const router = useRouter();
  const store = useStore();
  const { job: getJob, company, contact, upsert, addEvent, eventsFor, cv, loaded } = store;
  const job = getJob(id);
  const meeting = store.data.meetings.find((m) => m.id === mid);
  const [text, setText] = useState("");
  const [kind, setKind] = useState<TalkingPoint["kind"]>("fraga");
  const [edit, setEdit] = useState(false);

  if (!loaded) return null;
  if (!job || !meeting) return <div className="text-sm text-zinc-500">Mötet finns inte.</div>;

  const set = (patch: Partial<Meeting>) => upsert("meetings", { ...meeting, ...patch });
  const addPoint = () => {
    if (!text.trim()) return;
    set({ talkingPoints: [...meeting.talkingPoints, { id: uid(), text: text.trim(), kind, done: false }] });
    setText("");
  };
  const togglePoint = (pid: string) =>
    set({ talkingPoints: meeting.talkingPoints.map((p) => (p.id === pid ? { ...p, done: !p.done } : p)) });
  const removePoint = (pid: string) => set({ talkingPoints: meeting.talkingPoints.filter((p) => p.id !== pid) });

  const finish = () => {
    const covered = meeting.talkingPoints.filter((p) => p.done).length;
    addEvent({
      jobId: job.id,
      date: meeting.start.slice(0, 10),
      type: "intervju",
      contactIds: meeting.contactIds,
      note: `${MEETING_FORMATS[meeting.format]}-möte (${covered}/${meeting.talkingPoints.length} talpunkter). ${meeting.notes}`.trim(),
    });
    set({ completed: true });
    router.push(`/jobb/${job.id}`);
  };

  const recent = eventsFor(job.id).filter((e) => e.type !== "statusbyte").slice(0, 5);
  const isRecruited = job.origin && job.origin !== "jag_sokte";
  const points = (k: TalkingPoint["kind"]) => meeting.talkingPoints.filter((p) => p.kind === k);

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-2 text-sm">
        <Link href={`/jobb/${job.id}`} className="text-zinc-500 hover:underline">
          ← {job.title}
        </Link>
      </div>
      <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">
            {company(job.companyId)?.name ?? ""} · {job.title}
          </h1>
          <div className="text-zinc-600">
            {fmtDateTime(meeting.start)} · {MEETING_FORMATS[meeting.format]} {meeting.completed && "· genomfört"}
          </div>
        </div>
        <div className="flex gap-2">
          {meeting.link && (
            <a href={meeting.link} target="_blank" rel="noreferrer" className="btn-primary px-5 py-2.5 text-base">
              Anslut till {MEETING_FORMATS[meeting.format]}
            </a>
          )}
          <button className="btn" onClick={() => setEdit(!edit)}>
            Ändra möte
          </button>
        </div>
      </header>

      {edit && (
        <div className="card mb-5 grid gap-2 p-4 sm:grid-cols-3">
          <input type="datetime-local" className="input" value={meeting.start} onChange={(e) => set({ start: e.target.value })} />
          <input
            className="input"
            placeholder="Möteslänk"
            value={meeting.link}
            onChange={(e) => set({ link: e.target.value, format: detectFormat(e.target.value) ?? meeting.format })}
          />
          <OptionSelect options={MEETING_FORMATS} value={meeting.format} onChange={(v) => set({ format: v ?? "annat" })} />
          <button
            className="btn text-rose-700 sm:col-span-3 sm:w-fit"
            onClick={() => {
              store.remove("meetings", meeting.id);
              router.push(`/jobb/${job.id}`);
            }}
          >
            Ta bort mötet
          </button>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
        <div className="space-y-5">
          {/* Talpunkter */}
          <section className="card p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold">Talpunkter</h2>
              {!meeting.completed && <PrepButton job={job} meeting={meeting} />}
            </div>
            <div className="mb-4 flex gap-2">
              <div className="w-36 shrink-0">
              <select className="input" value={kind} onChange={(e) => setKind(e.target.value as TalkingPoint["kind"])}>
                <option value="fraga">Fråga</option>
                <option value="saga">Vill säga</option>
              </select>
              </div>
              <input
                className="input"
                placeholder="Lägg till en punkt och tryck Enter"
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addPoint()}
              />
            </div>
            {(["saga", "fraga"] as const).map((k) => (
              <div key={k} className="mb-4">
                <div className="label">{k === "saga" ? "Det här vill jag få fram" : "Det här vill jag fråga"}</div>
                {points(k).length === 0 && <p className="text-sm text-zinc-400">Inget än.</p>}
                <ul className="space-y-1">
                  {points(k).map((p) => (
                    <li key={p.id} className="group flex items-center gap-3 rounded-md px-2 py-1.5 hover:bg-zinc-50">
                      <input type="checkbox" className="h-5 w-5" checked={p.done} onChange={() => togglePoint(p.id)} />
                      <span className={`flex-1 text-base ${p.done ? "text-zinc-400 line-through" : ""}`}>{p.text}</span>
                      <button className="hidden text-xs text-zinc-400 group-hover:inline" onClick={() => removePoint(p.id)}>
                        ta bort
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>

          {!!meeting.likelyQuestions?.length && (
            <section className="card p-5">
              <h2 className="mb-3 font-semibold">Frågor du troligen får</h2>
              <ul className="space-y-3">
                {meeting.likelyQuestions.map((q, i) => (
                  <li key={i}>
                    <div className="text-base font-medium">{q.question}</div>
                    <div className="text-sm text-zinc-600">{q.hint}</div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="card p-5">
            <h2 className="mb-3 font-semibold">Anteckningar under samtalet</h2>
            <textarea
              className="input h-48 text-base"
              value={meeting.notes}
              placeholder="Skriv fritt, det sparas direkt"
              onChange={(e) => set({ notes: e.target.value })}
            />
            {!meeting.completed && (
              <button className="btn-primary mt-3" onClick={finish}>
                Avsluta mötet och spara i loggen
              </button>
            )}
          </section>
        </div>

        <aside className="space-y-5">
          <section className={`card p-4 ${isRecruited ? "border-amber-300 bg-amber-50" : ""}`}>
            <h2 className="mb-2 text-sm font-semibold">Premisser</h2>
            <p className="text-sm">
              <b>{job.origin ? ORIGINS[job.origin] : "Ursprung ej angivet"}</b>
            </p>
            {job.originNote && <p className="mt-1 text-sm">{job.originNote}</p>}
            <p className="mt-2 text-xs text-zinc-600">
              Sökt {fmtDate(job.appliedDate)}
              {cv(job.cvVersionId) && <> · CV: {cv(job.cvVersionId)!.name}</>}
            </p>
          </section>

          <section className="card p-4">
            <h2 className="mb-2 text-sm font-semibold">Du pratar med</h2>
            <ul className="space-y-2">
              {meeting.contactIds.map((cid) => {
                const c = contact(cid);
                return c ? (
                  <li key={cid} className="text-sm">
                    <div className="font-medium">{c.name}</div>
                    <div className="text-xs text-zinc-500">
                      {CONTACT_TYPES[c.type]}
                      {c.title && ` · ${c.title}`}
                    </div>
                  </li>
                ) : null;
              })}
            </ul>
            {job.contactIds.some((c) => !meeting.contactIds.includes(c)) && (
              <select
                className="input mt-2"
                value=""
                onChange={(e) => e.target.value && set({ contactIds: [...meeting.contactIds, e.target.value] })}
              >
                <option value="">+ Lägg till deltagare…</option>
                {job.contactIds
                  .filter((c) => !meeting.contactIds.includes(c))
                  .map((c) => (
                    <option key={c} value={c}>
                      {contact(c)?.name}
                    </option>
                  ))}
              </select>
            )}
          </section>

          <section className="card p-4">
            <h2 className="mb-2 text-sm font-semibold">Senaste i loggen</h2>
            {recent.length === 0 ? (
              <p className="text-sm text-zinc-400">Inget än.</p>
            ) : (
              <ul className="space-y-1 text-sm">
                {recent.map((e) => (
                  <li key={e.id}>
                    <span className="text-zinc-500">{fmtDate(e.date)}</span> {e.note}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {job.adText && (
            <details className="card p-4">
              <summary className="cursor-pointer text-sm font-semibold">Annonsen</summary>
              <p className="mt-2 max-h-96 overflow-auto whitespace-pre-line text-xs text-zinc-600">{job.adText}</p>
            </details>
          )}
        </aside>
      </div>
    </div>
  );
}

export default function MeetingPage() {
  return (
    <Suspense>
      <MeetingPageInner />
    </Suspense>
  );
}
