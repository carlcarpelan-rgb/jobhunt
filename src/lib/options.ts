import type {
  Channel,
  CloseReason,
  ContactType,
  EventType,
  MeetingFormat,
  Origin,
  StageKey,
} from "./types";

export const STAGES: { key: StageKey; label: string; color: string }[] = [
  { key: "intresserad", label: "Intresserad", color: "bg-slate-400" },
  { key: "sokt", label: "Sökt", color: "bg-sky-500" },
  { key: "bekraftad", label: "Bekräftad", color: "bg-sky-600" },
  { key: "forsta_kontakt", label: "Första kontakt", color: "bg-indigo-500" },
  { key: "intervju", label: "Intervju", color: "bg-violet-500" },
  { key: "case", label: "Case/test", color: "bg-purple-500" },
  { key: "referenser", label: "Referenser", color: "bg-fuchsia-500" },
  { key: "bakgrundskontroll", label: "Bakgrundskontroll", color: "bg-pink-500" },
  { key: "erbjudande", label: "Erbjudande", color: "bg-emerald-500" },
  { key: "avslutad", label: "Avslutad", color: "bg-zinc-500" },
];

// Stegen som räknas i processindikatorn (allt utom Avslutad).
export const PROGRESS_STAGES = STAGES.filter((s) => s.key !== "avslutad");

export const stageIndex = (k: StageKey) => STAGES.findIndex((s) => s.key === k);
export const stageLabel = (k: StageKey) => STAGES.find((s) => s.key === k)?.label ?? k;

export const CLOSE_REASONS: Record<CloseReason, string> = {
  avslag: "Avslag",
  drog_mig_ur: "Jag drog mig ur",
  tackade_nej: "Tackade nej",
  anstalld: "Anställd!",
};

export const CHANNELS: Record<Channel, string> = {
  linkedin_easy_apply: "LinkedIn Easy Apply",
  rekryteringssajt: "Företagets rekryteringssajt",
  annan_jobbsajt: "Annan jobbsajt",
  foretagets_hemsida: "Företagets hemsida",
  direktkontakt: "Direktkontakt",
};

export const ORIGINS: Record<Origin, string> = {
  jag_sokte: "Jag sökte själv",
  intern_rekryterare: "Intern rekryterare kontaktade mig",
  extern_rekryterare: "Extern rekryterare kontaktade mig",
  tips: "Tips från kontakt",
};

export const CONTACT_TYPES: Record<ContactType, string> = {
  intern_rekryterare: "Intern rekryterare",
  intern: "Intern (ej rekryterare)",
  extern_rekryterare: "Extern rekryterare",
};

export const MEETING_FORMATS: Record<MeetingFormat, string> = {
  teams: "Microsoft Teams",
  meet: "Google Meet",
  zoom: "Zoom",
  telefon: "Telefon",
  pa_plats: "På plats",
  annat: "Annat",
};

export const EVENT_TYPES: Record<EventType, string> = {
  ansokan: "Ansökan",
  mejl: "Mejl",
  samtal: "Samtal",
  intervju: "Intervju",
  avslag: "Avslag",
  erbjudande: "Erbjudande",
  statusbyte: "Statusbyte",
  annat: "Annat",
};

export const TAG_COLORS = [
  "bg-sky-100 text-sky-800",
  "bg-emerald-100 text-emerald-800",
  "bg-amber-100 text-amber-800",
  "bg-rose-100 text-rose-800",
  "bg-violet-100 text-violet-800",
  "bg-teal-100 text-teal-800",
  "bg-orange-100 text-orange-800",
  "bg-lime-100 text-lime-800",
];

/** Känner igen mötesplattform från en länk. */
export function detectFormat(link: string): MeetingFormat | null {
  const l = link.toLowerCase();
  if (l.includes("teams.microsoft") || l.includes("teams.live")) return "teams";
  if (l.includes("meet.google")) return "meet";
  if (l.includes("zoom.us")) return "zoom";
  return null;
}

/** Gissar kanal från annonslänk. */
export function detectChannel(url: string): Channel | null {
  const l = url.toLowerCase();
  if (!l) return null;
  if (l.includes("linkedin.com")) return "linkedin_easy_apply";
  if (
    ["teamtailor", "varbi", "reachmee", "workday", "greenhouse", "lever.co", "jobylon", "smartrecruiters"].some((d) =>
      l.includes(d),
    )
  )
    return "rekryteringssajt";
  if (["arbetsformedlingen", "platsbanken", "indeed", "monster", "stepstone", "academicwork"].some((d) => l.includes(d)))
    return "annan_jobbsajt";
  return "foretagets_hemsida";
}
