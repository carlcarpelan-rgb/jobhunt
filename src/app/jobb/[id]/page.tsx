"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useStore, today, uid } from "@/lib/store";
import {
  CHANNELS,
  CLOSE_REASONS,
  CONTACT_TYPES,
  EVENT_TYPES,
  MEETING_FORMATS,
  ORIGINS,
  detectFormat,
  stageIndex,
} from "@/lib/options";
import type { CoverLetter, EventType, Job, Meeting, MeetingFormat } from "@/lib/types";
import { OptionSelect, StageIndicator, StageSelect, TagPicker, fmtDate, fmtDateTime } from "@/components/ui";
import { ContactPicker } from "@/components/ContactPicker";
import { OriginField } from "@/components/OriginField";
import { CoverLetterButton, FollowUpCard, MatchCard } from "@/components/Coach";

function JobPageInner() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const store = useStore();
  const { job: getJob, updateJob, setStage, company, loaded } = store;
  const job = getJob(id);

  if (!loaded) return null;
  if (!job)
    return (
      <div className="text-sm text-zinc-500">
        Jobbet finns inte. <Link href="/" className="underline">Till översikten</Link>
      </div>
    );

  const set = (patch: Partial<Job>) => updateJob(job.id, patch);

  return (
    <div className="mx-auto max-w-6xl">
      {/* Huvud */}
      <header className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <input
            className="w-full bg-transparent text-2xl font-semibold outline-none"
            value={job.title}
            placeholder="Titel"
            onChange={(e) => set({ title: e.target.value })}
          />
          <div className="mt-1 flex items-center gap-3 text-sm text-zinc-600">
            <span>{company(job.companyId)?.name ?? "Okänt företag"}</span>
            {job.location && <span>· {job.location}</span>}
          </div>
          <div className="mt-2">
            <StageIndicator job={job} />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/jobb/${job.id}/pdf`} className="btn">
            Arkiv-PDF
          </Link>
          <button className="btn" onClick={() => set({ archived: !job.archived })}>
            {job.archived ? "Återställ från arkiv" : "Arkivera"}
          </button>
          <button
            className="btn text-rose-700"
            onClick={() => {
              if (confirm("Ta bort jobbet och all dess historik?")) {
                store.remove("jobs", job.id);
                router.push("/");
              }
            }}
          >
            Ta bort
          </button>
        </div>
      </header>

      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          <ApplyBar job={job} />
          <MatchCard job={job} />
          <Premises job={job} set={set} />
          <Meetings job={job} />
          <FollowUpCard job={job} />
          <Log job={job} />
          <Submitted job={job} set={set} />
          <Ad job={job} set={set} />
          <Section title="Anteckningar">
            <textarea className="input h-32" value={job.notes} onChange={(e) => set({ notes: e.target.value })} />
          </Section>
        </div>

        <aside className="space-y-5">
          <Section title="Status">
            <StageSelect value={job.stage} onChange={(s) => setStage(job.id, s)} />
            {job.stage === "intervju" && (
              <div className="mt-2 flex items-center gap-2 text-sm">
                Intervjurunda
                <input
                  type="number"
                  min={1}
                  className="input w-20"
                  value={job.interviewRound || 1}
                  onChange={(e) => set({ interviewRound: Number(e.target.value) })}
                />
              </div>
            )}
            {job.stage === "avslutad" && (
              <div className="mt-2">
                <OptionSelect
                  options={CLOSE_REASONS}
                  value={job.closeReason}
                  onChange={(v) => set({ closeReason: v })}
                  placeholder="Orsak…"
                />
              </div>
            )}
          </Section>
          <Details job={job} set={set} />
          <Contacts job={job} set={set} />
        </aside>
      </div>
    </div>
  );
}

function Section({ title, children, right }: { title: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <section className="card p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold">{title}</h2>
        {right}
      </div>
      {children}
    </section>
  );
}

type SetFn = (p: Partial<Job>) => void;

function Premises({ job, set }: { job: Job; set: SetFn }) {
  const highlight = job.origin && job.origin !== "jag_sokte";
  return (
    <section className={`card p-4 ${highlight ? "border-amber-300 bg-amber-50" : ""}`}>
      <h2 className="mb-3 text-sm font-semibold">Premisser</h2>
      {highlight && (
        <p className="mb-3 text-sm text-amber-900">
          <b>Obs:</b> det var inte du som sökte det här jobbet först. {ORIGINS[job.origin!]}.
        </p>
      )}
      <div className="space-y-3">
        <OriginField origin={job.origin} note={job.originNote} onChange={(origin, originNote) => set({ origin, originNote })} />
        <div className="max-w-xs">
          <label className="label">Kanal</label>
          <OptionSelect options={CHANNELS} value={job.channel} onChange={(v) => set({ channel: v })} />
        </div>
      </div>
    </section>
  );
}

/** Steg 1 i flödet: sök jobbet direkt från appen. */
function ApplyBar({ job }: { job: Job }) {
  const { setStage, addEvent } = useStore();
  const [opened, setOpened] = useState(false);
  if (job.stage !== "intresserad") return null;
  const markApplied = () => {
    addEvent({ jobId: job.id, date: today(), type: "ansokan", contactIds: [], note: "Skickade in ansökan" });
    setStage(job.id, "sokt");
  };
  return (
    <section className="card flex flex-wrap items-center justify-between gap-3 border-sky-300 bg-sky-50 p-4">
      {!opened ? (
        <>
          <div className="text-sm">
            <b>Redo att söka?</b>{" "}
            {job.deadline ? `Sista dag ${fmtDate(job.deadline)}.` : ""} Välj CV-version och skriv eventuellt brev nedan, och sök sedan.
          </div>
          <div className="flex gap-2">
            {job.adUrl && (
              <a href={job.adUrl} target="_blank" rel="noreferrer" className="btn-primary" onClick={() => setOpened(true)}>
                Sök jobbet ↗
              </a>
            )}
            <button className="btn" onClick={markApplied}>
              Jag har redan sökt
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="text-sm">
            <b>Skickade du in ansökan?</b> Då flyttar jag jobbet till Sökt.
          </div>
          <div className="flex gap-2">
            <button className="btn-primary" onClick={markApplied}>
              Ja, ansökan skickad
            </button>
            <button className="btn" onClick={() => setOpened(false)}>
              Inte än
            </button>
          </div>
        </>
      )}
    </section>
  );
}

function Details({ job, set }: { job: Job; set: SetFn }) {
  const { company, ensureCompany, data } = useStore();
  const [companyName, setCompanyName] = useState(company(job.companyId)?.name ?? "");
  return (
    <Section title="Uppgifter">
      <div className="space-y-3">
        <div>
          <label className="label">Företag</label>
          <input
            className="input"
            list="companies-d"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            onBlur={() => set({ companyId: ensureCompany(companyName)?.id ?? null })}
          />
          <datalist id="companies-d">
            {data.companies.map((c) => (
              <option key={c.id} value={c.name} />
            ))}
          </datalist>
        </div>
        <div>
          <label className="label">Bransch</label>
          <TagPicker kind="bransch" value={job.tagIds} onChange={(tagIds) => set({ tagIds })} />
        </div>
        <div>
          <label className="label">Rolltyp</label>
          <TagPicker kind="roll" value={job.tagIds} onChange={(tagIds) => set({ tagIds })} />
        </div>
        <div>
          <label className="label">Övriga taggar</label>
          <TagPicker kind="ovrigt" value={job.tagIds} onChange={(tagIds) => set({ tagIds })} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="label">Ort</label>
            <input className="input" value={job.location} onChange={(e) => set({ location: e.target.value })} />
          </div>
          <div>
            <label className="label">Lön</label>
            <input className="input" value={job.salary} onChange={(e) => set({ salary: e.target.value })} />
          </div>
          <div>
            <label className="label">Sökt datum</label>
            <input
              type="date"
              className="input"
              value={job.appliedDate ?? ""}
              onChange={(e) => set({ appliedDate: e.target.value || null })}
            />
          </div>
          <div>
            <label className="label">Sista ans.dag</label>
            <input type="date" className="input" value={job.deadline ?? ""} onChange={(e) => set({ deadline: e.target.value || null })} />
          </div>
          <div>
            <label className="label">Väntat besked</label>
            <input
              type="date"
              className="input"
              value={job.expectedDecision ?? ""}
              onChange={(e) => set({ expectedDecision: e.target.value || null })}
            />
          </div>
          <label className="mt-5 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={job.longProcess} onChange={(e) => set({ longProcess: e.target.checked })} />
            Lång process
          </label>
        </div>
      </div>
    </Section>
  );
}

function Contacts({ job, set }: { job: Job; set: SetFn }) {
  const { contact } = useStore();
  return (
    <Section title="Kontakter">
      <ul className="mb-3 space-y-2">
        {job.contactIds.map((id) => {
          const c = contact(id);
          if (!c) return null;
          return (
            <li key={id} className="flex items-start justify-between gap-2 text-sm">
              <div>
                <div className="font-medium">{c.name}</div>
                <div className="text-xs text-zinc-500">
                  {CONTACT_TYPES[c.type]}
                  {c.title && ` · ${c.title}`}
                </div>
                <div className="text-xs">
                  {c.email && (
                    <a className="text-sky-700 hover:underline" href={`mailto:${c.email}`}>
                      {c.email}
                    </a>
                  )}
                  {c.phone && <span className="ml-2 text-zinc-600">{c.phone}</span>}
                </div>
              </div>
              <button
                className="text-xs text-zinc-400 hover:text-rose-600"
                onClick={() => set({ contactIds: job.contactIds.filter((x) => x !== id) })}
              >
                ta bort
              </button>
            </li>
          );
        })}
      </ul>
      <ContactPicker
        exclude={job.contactIds}
        defaultCompanyId={job.companyId}
        onPick={(id) => set({ contactIds: [...job.contactIds, id] })}
      />
    </Section>
  );
}

function Meetings({ job }: { job: Job }) {
  const { meetingsFor, upsert, contact, setStage } = useStore();
  const [adding, setAdding] = useState(false);
  const [start, setStart] = useState("");
  const [link, setLink] = useState("");
  const [format, setFormat] = useState<MeetingFormat | null>("teams");
  const meetings = meetingsFor(job.id);

  const save = () => {
    const m: Meeting = {
      id: uid(),
      jobId: job.id,
      start,
      durationMin: 45,
      format: format ?? "annat",
      link,
      location: "",
      contactIds: [...job.contactIds],
      talkingPoints: [],
      notes: "",
      completed: false,
    };
    upsert("meetings", m);
    // Ett bokat möte betyder att processen är igång.
    if (stageIndex(job.stage) < stageIndex("intervju") && job.stage !== "avslutad") setStage(job.id, "intervju");
    setAdding(false);
    setStart("");
    setLink("");
  };

  return (
    <Section
      title="Möten"
      right={
        !adding && (
          <button className="btn" onClick={() => setAdding(true)}>
            + Möte
          </button>
        )
      }
    >
      {adding && (
        <div className="mb-3 grid gap-2 rounded-md border border-zinc-200 bg-zinc-50 p-3 sm:grid-cols-3">
          <input type="datetime-local" className="input" value={start} onChange={(e) => setStart(e.target.value)} />
          <input
            className="input"
            placeholder="Möteslänk (Teams, Meet, Zoom…)"
            value={link}
            onChange={(e) => {
              setLink(e.target.value);
              const f = detectFormat(e.target.value);
              if (f) setFormat(f);
            }}
          />
          <OptionSelect options={MEETING_FORMATS} value={format} onChange={setFormat} />
          <div className="flex gap-2 sm:col-span-3">
            <button className="btn-primary" disabled={!start} onClick={save}>
              Spara möte
            </button>
            <button className="btn" onClick={() => setAdding(false)}>
              Avbryt
            </button>
          </div>
        </div>
      )}
      {meetings.length === 0 && !adding && <p className="text-sm text-zinc-500">Inga möten bokade.</p>}
      <ul className="space-y-2">
        {meetings.map((m) => {
          const past = m.completed || m.start < new Date().toISOString().slice(0, 16);
          return (
            <li key={m.id} className={`flex items-center justify-between gap-3 rounded-md border border-zinc-200 p-3 ${past ? "opacity-60" : ""}`}>
              <div className="text-sm">
                <div className="font-medium">
                  {fmtDateTime(m.start)} · {MEETING_FORMATS[m.format]}
                </div>
                <div className="text-xs text-zinc-500">
                  {m.contactIds.map((id) => contact(id)?.name).filter(Boolean).join(", ") || "Inga deltagare"} ·{" "}
                  {m.talkingPoints.length} talpunkter
                </div>
              </div>
              <div className="flex shrink-0 gap-2">
                {m.link && !past && (
                  <a href={m.link} target="_blank" rel="noreferrer" className="btn">
                    Anslut
                  </a>
                )}
                <Link href={`/jobb/${job.id}/mote/${m.id}`} className="btn-primary">
                  {past ? "Visa" : "Förbered"}
                </Link>
              </div>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

function Log({ job }: { job: Job }) {
  const { eventsFor, addEvent, remove, contact } = useStore();
  const [type, setType] = useState<EventType | null>("mejl");
  const [date, setDate] = useState(today());
  const [note, setNote] = useState("");
  const events = eventsFor(job.id);
  return (
    <Section title="Logg">
      <div className="mb-3 grid gap-2 sm:grid-cols-[140px_150px_1fr_auto]">
        <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
        <OptionSelect options={EVENT_TYPES} value={type} onChange={setType} />
        <input
          className="input"
          placeholder="Vad hände?"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && note.trim() && (addEvent({ jobId: job.id, date, type: type ?? "annat", contactIds: [], note }), setNote(""))}
        />
        <button
          className="btn"
          disabled={!note.trim()}
          onClick={() => {
            addEvent({ jobId: job.id, date, type: type ?? "annat", contactIds: [], note });
            setNote("");
          }}
        >
          Lägg till
        </button>
      </div>
      {events.length === 0 ? (
        <p className="text-sm text-zinc-500">Ingen historik än.</p>
      ) : (
        <ol className="space-y-1.5 border-l border-zinc-200 pl-4">
          {events.map((e) => (
            <li key={e.id} className="group relative text-sm">
              <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-zinc-400" />
              <span className="text-zinc-500">{fmtDate(e.date)}</span> · <b>{EVENT_TYPES[e.type]}</b> {e.note}
              {e.contactIds.length > 0 && (
                <span className="text-zinc-500"> ({e.contactIds.map((c) => contact(c)?.name).join(", ")})</span>
              )}
              <button className="ml-2 hidden text-xs text-zinc-400 hover:text-rose-600 group-hover:inline" onClick={() => remove("events", e.id)}>
                ta bort
              </button>
            </li>
          ))}
        </ol>
      )}
    </Section>
  );
}

function Submitted({ job, set }: { job: Job; set: SetFn }) {
  const { data, letter, upsert } = useStore();
  const l = letter(job.coverLetterId);
  const newLetter = () => {
    const cl: CoverLetter = {
      id: uid(),
      title: `${job.title}`,
      content: "",
      cvVersionId: job.cvVersionId,
      updatedAt: new Date().toISOString(),
    };
    upsert("coverLetters", cl);
    set({ coverLetterId: cl.id });
  };
  return (
    <Section title="Inskickat material">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label">CV-version</label>
          <select className="input" value={job.cvVersionId ?? ""} onChange={(e) => set({ cvVersionId: e.target.value || null })}>
            <option value="">Ingen vald</option>
            {data.cvVersions.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          {data.cvVersions.length === 0 && (
            <p className="mt-1 text-xs text-zinc-500">
              Lägg upp dina CV-versioner under <Link href="/material" className="underline">Mitt material</Link>.
            </p>
          )}
        </div>
        <div>
          <label className="label">Personligt brev</label>
          <div className="flex gap-2">
            <select className="input" value={job.coverLetterId ?? ""} onChange={(e) => set({ coverLetterId: e.target.value || null })}>
              <option value="">Inget</option>
              {data.coverLetters
                .filter((c) => !c.template || c.id === job.coverLetterId)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
            </select>
            {!l && (
              <button className="btn shrink-0" onClick={newLetter}>
                + Nytt
              </button>
            )}
          </div>
          <CoverLetterButton job={job} />
        </div>
      </div>
      {l && (
        <div className="mt-3">
          <label className="label">Brevet</label>
          <textarea
            className="input h-80"
            value={l.content}
            onChange={(e) => upsert("coverLetters", { ...l, content: e.target.value, updatedAt: new Date().toISOString() })}
          />
        </div>
      )}
      <div className="mt-3">
        <label className="label">Svar på screeningfrågor</label>
        <textarea
          className="input h-24"
          placeholder="Klistra in frågorna och dina svar"
          value={job.screeningAnswers}
          onChange={(e) => set({ screeningAnswers: e.target.value })}
        />
      </div>
    </Section>
  );
}

function Ad({ job, set }: { job: Job; set: SetFn }) {
  const [open, setOpen] = useState(false);
  return (
    <Section
      title="Annonsen"
      right={
        <div className="flex gap-2">
          {job.adUrl && (
            <a href={job.adUrl} target="_blank" rel="noreferrer" className="btn">
              Öppna original
            </a>
          )}
          <Link href={`/jobb/${job.id}/pdf?bara=annons`} className="btn">
            Som PDF
          </Link>
          <button className="btn" onClick={() => setOpen(!open)}>
            {open ? "Dölj" : "Visa/redigera"}
          </button>
        </div>
      }
    >
      {open ? (
        <div className="space-y-2">
          <input className="input" placeholder="Länk" value={job.adUrl} onChange={(e) => set({ adUrl: e.target.value })} />
          <textarea className="input h-96 font-mono text-xs" value={job.adText} onChange={(e) => set({ adText: e.target.value })} />
        </div>
      ) : (
        <p className="line-clamp-3 whitespace-pre-line text-sm text-zinc-600">{job.adText || "Ingen annonstext sparad."}</p>
      )}
    </Section>
  );
}

export default function JobPage() {
  return (
    <Suspense>
      <JobPageInner />
    </Suspense>
  );
}
