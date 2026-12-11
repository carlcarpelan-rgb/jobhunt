"use client";

import { Suspense } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { useStore } from "@/lib/store";
import { CHANNELS, CLOSE_REASONS, CONTACT_TYPES, EVENT_TYPES, MEETING_FORMATS, ORIGINS, stageLabel } from "@/lib/options";
import { fmtDate, fmtDateTime } from "@/components/ui";

export default function PdfPage() {
  return (
    <Suspense>
      <PdfView />
    </Suspense>
  );
}

/**
 * Utskriftsvy. "Spara som PDF" i webbläsarens utskriftsdialog ger arkiv-PDF:en.
 * ?bara=annons skriver bara ut annonsen.
 */
function PdfView() {
  const { id } = useParams<{ id: string }>();
  const onlyAd = useSearchParams().get("bara") === "annons";
  const { job: getJob, company, contact, tag, cv, letter, eventsFor, meetingsFor, loaded } = useStore();
  const job = getJob(id);
  if (!loaded) return null;
  if (!job) return <div>Jobbet finns inte.</div>;

  const co = company(job.companyId)?.name ?? "";
  const tags = job.tagIds.map((t) => tag(t)?.name).filter(Boolean).join(", ");

  return (
    <div className="mx-auto max-w-3xl bg-white p-8 text-sm leading-relaxed text-black print:p-0">
      <div className="no-print mb-6 flex items-center justify-between rounded-md bg-zinc-100 p-3 text-sm">
        <span>Välj &quot;Spara som PDF&quot; i utskriftsdialogen.</span>
        <button className="btn-primary" onClick={() => window.print()}>
          Skriv ut / spara PDF
        </button>
      </div>

      <h1 className="text-2xl font-semibold">{job.title}</h1>
      <p className="mb-4 text-zinc-700">
        {co}
        {job.location && ` · ${job.location}`}
      </p>

      {!onlyAd && (
        <>
          <Table
            rows={[
              ["Status", job.stage === "avslutad" ? `Avslutad${job.closeReason ? " – " + CLOSE_REASONS[job.closeReason] : ""}` : stageLabel(job.stage)],
              ["Ursprung", job.origin ? ORIGINS[job.origin] : "–"],
              ["Bakgrund", job.originNote || "–"],
              ["Kanal", job.channel ? CHANNELS[job.channel] : "–"],
              ["Sökt", fmtDate(job.appliedDate)],
              ["Taggar", tags || "–"],
              ["Lön", job.salary || "–"],
              ["CV-version", cv(job.cvVersionId)?.name ?? "–"],
              ["Annons", job.adUrl || "–"],
            ]}
          />

          <H>Kontakter</H>
          {job.contactIds.length === 0 ? (
            <p>–</p>
          ) : (
            <ul className="list-disc pl-5">
              {job.contactIds.map((cid) => {
                const c = contact(cid);
                return c ? (
                  <li key={cid}>
                    {c.name}, {CONTACT_TYPES[c.type]}
                    {c.title && `, ${c.title}`} {c.email && `· ${c.email}`} {c.phone && `· ${c.phone}`}
                  </li>
                ) : null;
              })}
            </ul>
          )}

          <H>Logg</H>
          <ul className="space-y-0.5">
            {eventsFor(job.id)
              .slice()
              .reverse()
              .map((e) => (
                <li key={e.id}>
                  {e.date} · <b>{EVENT_TYPES[e.type]}</b> {e.note}
                </li>
              ))}
          </ul>

          <H>Möten</H>
          {meetingsFor(job.id).map((m) => (
            <div key={m.id} className="mb-3 break-inside-avoid">
              <b>
                {fmtDateTime(m.start)} · {MEETING_FORMATS[m.format]}
              </b>
              {m.talkingPoints.length > 0 && (
                <ul className="pl-5">
                  {m.talkingPoints.map((p) => (
                    <li key={p.id}>
                      {p.done ? "☑" : "☐"} {p.text}
                    </li>
                  ))}
                </ul>
              )}
              {m.notes && <p className="whitespace-pre-line">{m.notes}</p>}
            </div>
          ))}

          {letter(job.coverLetterId) && (
            <>
              <H>Personligt brev</H>
              <p className="whitespace-pre-line">{letter(job.coverLetterId)!.content}</p>
            </>
          )}
          {job.screeningAnswers && (
            <>
              <H>Screeningfrågor</H>
              <p className="whitespace-pre-line">{job.screeningAnswers}</p>
            </>
          )}
          {job.notes && (
            <>
              <H>Anteckningar</H>
              <p className="whitespace-pre-line">{job.notes}</p>
            </>
          )}
        </>
      )}

      <H>Annonsen</H>
      {job.adUrl && <p className="mb-2 break-all text-xs text-zinc-600">{job.adUrl}</p>}
      <p className="whitespace-pre-line">{job.adText || "Ingen annonstext sparad."}</p>

      <p className="mt-8 text-xs text-zinc-500">Utskriven {new Date().toLocaleDateString("sv-SE")} från jobhunt</p>
    </div>
  );
}

const H = ({ children }: { children: React.ReactNode }) => (
  <h2 className="mb-1 mt-6 border-b border-zinc-300 pb-1 text-base font-semibold">{children}</h2>
);

function Table({ rows }: { rows: [string, string][] }) {
  return (
    <table className="w-full">
      <tbody>
        {rows.map(([k, v]) => (
          <tr key={k}>
            <td className="w-32 py-0.5 align-top text-zinc-600">{k}</td>
            <td className="break-all py-0.5">{v}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
