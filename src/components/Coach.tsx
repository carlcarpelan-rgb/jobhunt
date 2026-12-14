"use client";

import { useState } from "react";
import { useStore, uid } from "@/lib/store";
import { CONTACT_TYPES, EVENT_TYPES, MEETING_FORMATS, ORIGINS, STAGES } from "@/lib/options";
import type { CvVersion, Job, Meeting } from "@/lib/types";
import { callApi, useAiStatus, type FollowUpResult, type LetterQuestionsResult, type LetterResult, type MatchResult, type PrepResult } from "@/lib/ai-client";
import { fmtDate } from "./ui";

type Store = ReturnType<typeof useStore>;

/** Det CV som hör till jobbet, annars det senast uppdaterade. */
function cvFor(store: Store, job: Job): CvVersion | undefined {
  return (
    store.cv(job.cvVersionId) ??
    [...store.data.cvVersions].filter((c) => c.content.trim()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0]
  );
}

function jobPayload(store: Store, job: Job) {
  return {
    title: job.title,
    company: store.company(job.companyId)?.name ?? "",
    adText: job.adText,
    origin: [job.origin ? ORIGINS[job.origin] : "Jag sökte själv", job.originNote].filter(Boolean).join(". "),
    stage: STAGES.find((s) => s.key === job.stage)?.label ?? job.stage,
    appliedDate: job.appliedDate,
  };
}

function logLines(store: Store, job: Job) {
  return store
    .eventsFor(job.id)
    .filter((e) => e.type !== "statusbyte")
    .slice(0, 15)
    .map((e) => `${e.date} ${EVENT_TYPES[e.type]}: ${e.note}`);
}

function useCoach() {
  const store = useStore();
  const status = useAiStatus();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async <T,>(body: unknown, done: (r: T) => void) => {
    setBusy(true);
    setError("");
    try {
      done(await callApi<T>("/api/coach", body, store.data.profile.accessKey));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return { store, enabled: status?.ai ?? false, busy, error, run };
}

const SCORE = ["", "Passar dåligt", "Passar delvis", "Passar okej", "Passar bra", "Passar mycket bra"];

/** Matchning: hur väl jobbet passar ditt CV. */
export function MatchCard({ job }: { job: Job }) {
  const { store, enabled, busy, error, run } = useCoach();
  if (!enabled) return null;
  const cv = cvFor(store, job);
  const m = job.match;

  const analyze = () =>
    run<MatchResult>(
      {
        mode: "match",
        job: jobPayload(store, job),
        cv: cv?.content ?? "",
        cvVersions: store.data.cvVersions.map((v) => ({ name: v.name, focus: v.focus })),
      },
      (r) => {
        const best = store.data.cvVersions.find((v) => v.name === r.bestCv);
        store.updateJob(job.id, {
          match: {
            score: r.score,
            summary: r.summary,
            strengths: r.strengths,
            gaps: r.gaps,
            tips: r.tips,
            cvVersionId: best?.id ?? null,
            createdAt: new Date().toISOString(),
          },
        });
      },
    );

  return (
    <section className="card border-violet-200 p-4">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold">Coachen: matchning</h2>
        <button className="btn" disabled={busy || !job.adText.trim()} onClick={analyze}>
          {busy ? "Analyserar…" : m ? "Analysera igen" : "Hur väl passar jobbet mig?"}
        </button>
      </div>
      {!job.adText.trim() && <p className="text-sm text-zinc-500">Spara annonstexten först, så kan coachen jämföra den med ditt CV.</p>}
      {!cv && <p className="text-sm text-zinc-500">Ladda upp ditt CV under Material för en bättre bedömning.</p>}
      {error && <p className="text-sm text-rose-700">{error}</p>}
      {m && (
        <div className="space-y-3 text-sm">
          <div className="flex items-center gap-3">
            <span className="text-lg tracking-widest text-violet-600">{"●".repeat(m.score)}<span className="text-zinc-300">{"●".repeat(5 - m.score)}</span></span>
            <b>{SCORE[m.score]}</b>
            <span className="text-xs text-zinc-400">{fmtDate(m.createdAt.slice(0, 10))}</span>
          </div>
          <p>{m.summary}</p>
          <Bullets title="Styrkor" items={m.strengths} />
          <Bullets title="Luckor" items={m.gaps} />
          <Bullets title="Råd" items={m.tips} />
          {m.cvVersionId && m.cvVersionId !== job.cvVersionId && store.cv(m.cvVersionId) && (
            <p className="rounded-md bg-violet-50 p-2">
              Bäst passande CV: <b>{store.cv(m.cvVersionId)!.name}</b>{" "}
              <button className="underline" onClick={() => store.updateJob(job.id, { cvVersionId: m.cvVersionId })}>
                Använd det för det här jobbet
              </button>
            </p>
          )}
        </div>
      )}
    </section>
  );
}

function Bullets({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <div>
      <div className="label">{title}</div>
      <ul className="list-disc space-y-0.5 pl-5">
        {items.map((s, i) => (
          <li key={i}>{s}</li>
        ))}
      </ul>
    </div>
  );
}

/** Förbered ett möte: fyller på talpunkter och troliga frågor. */
export function PrepButton({ job, meeting }: { job: Job; meeting: Meeting }) {
  const { store, enabled, busy, error, run } = useCoach();
  if (!enabled) return null;

  const prep = () =>
    run<PrepResult>(
      {
        mode: "prep",
        job: jobPayload(store, job),
        cv: cvFor(store, job)?.content ?? "",
        meeting: {
          format: MEETING_FORMATS[meeting.format],
          round: job.interviewRound || 1,
          participants: meeting.contactIds
            .map((id) => store.contact(id))
            .filter(Boolean)
            .map((c) => [c!.title, CONTACT_TYPES[c!.type]].filter(Boolean).join(", ")),
        },
        log: logLines(store, job),
      },
      (r) => {
        const existing = new Set(meeting.talkingPoints.map((p) => p.text));
        const fresh = [
          ...r.say.map((text) => ({ id: uid(), text, kind: "saga" as const, done: false })),
          ...r.ask.map((text) => ({ id: uid(), text, kind: "fraga" as const, done: false })),
        ].filter((p) => !existing.has(p.text));
        store.upsert("meetings", {
          ...meeting,
          talkingPoints: [...meeting.talkingPoints, ...fresh],
          likelyQuestions: r.likelyQuestions,
        });
      },
    );

  return (
    <div className="flex items-center gap-3">
      <button className="btn" disabled={busy} onClick={prep}>
        {busy ? "Coachen förbereder…" : meeting.likelyQuestions?.length ? "Förbered igen med coachen" : "Förbered med coachen"}
      </button>
      {error && <span className="text-sm text-rose-700">{error}</span>}
    </div>
  );
}

/** Utkast till uppföljningsmejl när det varit tyst länge. */
export function FollowUpCard({ job }: { job: Job }) {
  const { store, enabled, busy, error, run } = useCoach();
  const [draft, setDraft] = useState<FollowUpResult | null>(null);
  if (!enabled || job.stage === "intresserad" || job.stage === "avslutad") return null;
  const to = job.contactIds.map((id) => store.contact(id)).find((c) => c?.email);
  const signed = (body: string) => {
    const name = store.data.profile.preferredName || store.data.profile.name;
    return name ? `${body}\n\n${name}` : body;
  };

  const write = () =>
    run<FollowUpResult>(
      { mode: "followup", job: jobPayload(store, job), log: logLines(store, job), contactName: to?.name ?? "" },
      setDraft,
    );

  const logIt = () => {
    store.addEvent({ jobId: job.id, date: new Date().toISOString().slice(0, 10), type: "mejl", contactIds: to ? [to.id] : [], note: `Uppföljning: ${draft?.subject}` });
    setDraft(null);
  };

  return (
    <section className="card p-4">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold">Följ upp</h2>
        <button className="btn" disabled={busy} onClick={write}>
          {busy ? "Skriver…" : draft ? "Skriv nytt utkast" : "Skriv uppföljningsmejl"}
        </button>
      </div>
      {error && <p className="text-sm text-rose-700">{error}</p>}
      {draft && (
        <div className="space-y-2 text-sm">
          <input className="input" value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} />
          <textarea className="input h-48" value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} />
          <div className="flex flex-wrap gap-2">
            {to?.email && (
              <a
                className="btn-primary"
                href={`mailto:${to.email}?subject=${encodeURIComponent(draft.subject)}&body=${encodeURIComponent(signed(draft.body))}`}
              >
                Öppna i mejlprogrammet
              </a>
            )}
            <button className="btn" onClick={() => navigator.clipboard.writeText(signed(draft.body))}>
              Kopiera texten
            </button>
            <button className="btn" onClick={logIt}>
              Jag har skickat det
            </button>
          </div>
          {!to?.email && <p className="text-xs text-zinc-500">Lägg till en kontakt med mejladress på jobbet, så kan du öppna mejlet direkt.</p>}
        </div>
      )}
    </section>
  );
}

/**
 * Personligt brev i två steg: coachen ställer först några frågor som bara du kan svara på,
 * och bygger sedan brevet runt dina svar. Påståenden som inte går att hitta i CV:t flaggas.
 */
export function CoverLetterButton({ job }: { job: Job }) {
  const { store, enabled, busy, error, run } = useCoach();
  const [qa, setQa] = useState<{ question: string; answer: string }[] | null>(null);
  const [unverified, setUnverified] = useState<string[] | null>(null);
  const templates = store.data.coverLetters.filter((l) => l.template && l.content.trim());
  const [templateId, setTemplateId] = useState("");
  const template = templates.find((t) => t.id === templateId) ?? templates[0];
  if (!enabled && !templates.length) return null;
  const m = job.match;
  const cvText = cvFor(store, job)?.content ?? "";
  const matchText = m ? [m.summary, ...m.strengths.map((s) => `Styrka: ${s}`), ...m.tips.map((t) => `Råd: ${t}`)].join("\n") : "";

  /** Sparar brevet på jobbet. Ett tomt brev fylls i, annars blir det ett nytt brev så inget skrivs över. */
  const saveLetter = (title: string, content: string) => {
    const current = store.letter(job.coverLetterId);
    const now = new Date().toISOString();
    if (current && !current.template && !current.content.trim()) {
      store.upsert("coverLetters", { ...current, content, updatedAt: now });
    } else {
      const id = uid();
      store.upsert("coverLetters", { id, title: current ? `${title} (nytt utkast)` : title, content, cvVersionId: job.cvVersionId, updatedAt: now });
      store.updateJob(job.id, { coverLetterId: id });
    }
  };
  const signed = (body: string) => {
    const name = store.data.profile.name;
    return name ? `${body.trim()}\n\n${name}` : body.trim();
  };
  const done = (r: LetterResult) => {
    saveLetter(r.title, signed(r.body));
    setQa(null);
    setUnverified(r.unverified);
  };
  const companyName = store.company(job.companyId)?.name;
  const jobTitle = [job.title, companyName].filter(Boolean).join(", ");

  const ask = () => {
    setUnverified(null);
    run<LetterQuestionsResult>(
      { mode: "letterQuestions", job: jobPayload(store, job), cv: cvText },
      (r) => setQa(r.questions.map((question) => ({ question, answer: "" }))),
    );
  };

  const write = () => {
    const example = [...store.data.coverLetters]
      .filter((l) => l.content.trim().length > 200 && l.id !== job.coverLetterId)
      .sort((a, b) => (b.template ? 1 : 0) - (a.template ? 1 : 0) || b.updatedAt.localeCompare(a.updatedAt))[0];
    run<LetterResult>(
      { mode: "letter", job: jobPayload(store, job), cv: cvText, answers: qa ?? [], match: matchText, styleExample: example?.content ?? "" },
      done,
    );
  };

  const adapt = () => {
    if (!template) return;
    setUnverified(null);
    run<LetterResult>(
      {
        mode: "adapt",
        job: jobPayload(store, job),
        cv: cvText,
        match: matchText,
        template: { style: template.style ?? "", content: template.content },
      },
      done,
    );
  };

  const copyTemplate = () => {
    if (!template) return;
    setUnverified(null);
    saveLetter(jobTitle || template.title, template.content);
  };

  if (qa)
    return (
      <div className="mt-3 space-y-3 rounded-md border border-violet-200 bg-violet-50 p-3">
        <p className="text-sm">Svara kort och med egna ord, gärna slarvigt. Det är dina svar som gör brevet personligt.</p>
        {qa.map((x, i) => (
          <div key={i}>
            <label className="mb-1 block text-sm font-medium">{x.question}</label>
            <textarea
              className="input h-20 bg-white"
              value={x.answer}
              onChange={(e) => setQa(qa.map((y, j) => (j === i ? { ...y, answer: e.target.value } : y)))}
            />
          </div>
        ))}
        <div className="flex flex-wrap items-center gap-2">
          <button className="btn-primary" disabled={busy || !qa.some((x) => x.answer.trim())} onClick={write}>
            {busy ? "Coachen skriver…" : "Skriv brevet"}
          </button>
          <button className="btn" disabled={busy} onClick={() => setQa(null)}>
            Avbryt
          </button>
          {error && <span className="text-sm text-rose-700">{error}</span>}
        </div>
      </div>
    );

  const noAd = !job.adText.trim();
  return (
    <div className="mt-2 space-y-2">
      {templates.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <select className="input w-auto" value={template?.id ?? ""} onChange={(e) => setTemplateId(e.target.value)}>
            {templates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.style ? `${t.style}: ` : ""}
                {t.title}
              </option>
            ))}
          </select>
          {enabled && (
            <button className="btn" disabled={busy || noAd} onClick={adapt}>
              {busy ? "Coachen anpassar…" : "Anpassa mallen till jobbet"}
            </button>
          )}
          <button className="btn" disabled={busy} onClick={copyTemplate}>
            Kopiera mallen
          </button>
        </div>
      )}
      {enabled && (
        <div className="flex flex-wrap items-center gap-3">
          <button className="btn" disabled={busy || noAd} onClick={ask}>
            {busy ? "Coachen arbetar…" : templates.length ? "Eller: skriv nytt brev med coachen" : "Skriv brev med coachen"}
          </button>
          {noAd && <span className="text-xs text-zinc-500">Spara annonstexten först.</span>}
        </div>
      )}
      {error && <p className="text-sm text-rose-700">{error}</p>}
      {unverified && unverified.length > 0 && (
        <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm">
          <b>Kontrollera mot ditt CV.</b> De här påståendena i brevet kunde coachen inte hitta ordagrant i CV:t:
          <ul className="mt-1 list-disc pl-5">
            {unverified.map((u, i) => (
              <li key={i}>{u}</li>
            ))}
          </ul>
        </div>
      )}
      {unverified && unverified.length === 0 && <p className="text-xs text-zinc-500">Allt brevet säger om din erfarenhet finns i ditt CV.</p>}
    </div>
  );
}
