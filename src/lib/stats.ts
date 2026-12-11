import type { AppData, Job } from "./types";
import { STAGES, stageIndex } from "./options";

const FIRST_CONTACT = stageIndex("forsta_kontakt");
const INTERVIEW = stageIndex("intervju");
const OFFER = stageIndex("erbjudande");

/** Längsta steg jobbet nått, utifrån nuvarande steg och statusbyten i loggen. */
export function maxStageReached(job: Job, data: AppData): number {
  let max = job.stage === "avslutad" ? -1 : stageIndex(job.stage);
  for (const e of data.events) {
    if (e.jobId !== job.id || e.type !== "statusbyte") continue;
    for (const s of STAGES) {
      if (s.key !== "avslutad" && e.note.includes(s.label)) max = Math.max(max, stageIndex(s.key));
    }
  }
  if (job.closeReason === "anstalld" || job.closeReason === "tackade_nej") max = Math.max(max, OFFER);
  if (job.interviewRound > 0) max = Math.max(max, INTERVIEW);
  // möten räknas som att man nått första kontakt
  if (data.meetings.some((m) => m.jobId === job.id)) max = Math.max(max, FIRST_CONTACT);
  return max;
}

export function gotResponse(job: Job, data: AppData) {
  return (
    maxStageReached(job, data) >= FIRST_CONTACT ||
    job.closeReason === "avslag" ||
    data.events.some((e) => e.jobId === job.id && ["avslag", "samtal", "intervju", "erbjudande"].includes(e.type))
  );
}

export const gotCallback = (job: Job, data: AppData) => maxStageReached(job, data) >= FIRST_CONTACT;
export const gotInterview = (job: Job, data: AppData) => maxStageReached(job, data) >= INTERVIEW;
export const gotOffer = (job: Job, data: AppData) => maxStageReached(job, data) >= OFFER;

/** Dagar från ansökan till första svar (mejl, samtal, avslag osv). */
export function daysToFirstResponse(job: Job, data: AppData): number | null {
  if (!job.appliedDate) return null;
  const evs = data.events
    .filter(
      (e) =>
        e.jobId === job.id &&
        e.date > job.appliedDate! &&
        (["mejl", "samtal", "intervju", "avslag", "erbjudande"].includes(e.type) ||
          (e.type === "statusbyte" && !e.note.endsWith("Bekräftad") && !e.note.endsWith("Sökt"))),
    )
    .map((e) => e.date)
    .sort();
  if (!evs.length) return null;
  return Math.round((new Date(evs[0]).getTime() - new Date(job.appliedDate).getTime()) / 86400000);
}

export const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
};

export const pct = (n: number, d: number) => (d ? Math.round((100 * n) / d) : 0);

/** ISO-vecka som "2026-v50". */
export function isoWeek(dateStr: string) {
  const d = new Date(dateStr + "T00:00:00");
  const day = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - day + 3);
  const firstThursday = new Date(d.getFullYear(), 0, 4);
  const week = 1 + Math.round(((d.getTime() - firstThursday.getTime()) / 86400000 - 3 + ((firstThursday.getDay() + 6) % 7)) / 7);
  return { year: d.getFullYear(), week };
}
