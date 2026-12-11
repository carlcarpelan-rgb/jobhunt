"use client";

// Lagring för v1: allt sparas i webbläsarens localStorage.
// Gränssnittet (useStore) är byggt så att lagret kan bytas mot en databas
// (t.ex. Supabase) i fas 4 utan att vyerna behöver skrivas om.

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type {
  AppData,
  Company,
  Contact,
  CoverLetter,
  CvVersion,
  ID,
  Job,
  JobEvent,
  Meeting,
  Profile,
  StageKey,
  Tag,
} from "./types";
import { TAG_COLORS, stageIndex, stageLabel } from "./options";
import type { Channel } from "./types";

const STORAGE_KEY = "jobhunt:v1";

export const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);

export const today = () => new Date().toISOString().slice(0, 10);
/** Datum (YYYY-MM-DD) om `offset` dagar från idag. */
export const addDays = (offset: number) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
const now = () => new Date().toISOString();

export const emptyProfile = (): Profile => ({
  name: "",
  preferredName: "",
  pronouns: "",
  location: "",
  headline: "",
  targetTagIds: [],
  onboarded: false,
  accessKey: "",
});

export const emptyData = (): AppData => ({
  version: 2,
  profile: emptyProfile(),
  jobs: [],
  companies: [],
  contacts: [],
  tags: [],
  events: [],
  meetings: [],
  cvVersions: [],
  coverLetters: [],
});

export function newJob(partial: Partial<Job> = {}): Job {
  return {
    id: uid(),
    title: "",
    companyId: null,
    location: "",
    adUrl: "",
    adText: "",
    appliedDate: null,
    deadline: null,
    salary: "",
    channel: null,
    origin: null,
    originNote: "",
    stage: "intresserad",
    interviewRound: 0,
    closeReason: null,
    expectedDecision: null,
    longProcess: false,
    tagIds: [],
    contactIds: [],
    cvVersionId: null,
    coverLetterId: null,
    screeningAnswers: "",
    notes: "",
    archived: false,
    createdAt: now(),
    updatedAt: now(),
    ...partial,
  };
}

type Collection = Exclude<keyof AppData, "version" | "profile">;
type ItemOf<C extends Collection> = AppData[C][number];

interface StoreApi {
  data: AppData;
  loaded: boolean;
  upsert: <C extends Collection>(col: C, item: ItemOf<C>) => void;
  remove: (col: Collection, id: ID) => void;
  updateJob: (id: ID, patch: Partial<Job>) => void;
  setStage: (id: ID, stage: StageKey) => void;
  addEvent: (e: Omit<JobEvent, "id">) => void;
  ensureTag: (name: string, kind: Tag["kind"]) => Tag;
  ensureCompany: (name: string) => Company | null;
  replaceAll: (d: AppData) => void;
  setProfile: (p: Partial<Profile>) => void;
  // uppslag
  job: (id: ID) => Job | undefined;
  company: (id: ID | null) => Company | undefined;
  contact: (id: ID) => Contact | undefined;
  tag: (id: ID) => Tag | undefined;
  cv: (id: ID | null) => CvVersion | undefined;
  letter: (id: ID | null) => CoverLetter | undefined;
  meetingsFor: (jobId: ID) => Meeting[];
  eventsFor: (jobId: ID) => JobEvent[];
  lastActivity: (jobId: ID) => string;
}

const OLD_CHANNELS: Record<string, Channel> = {
  linkedin_easy_apply: "linkedin",
  rekryteringssajt: "foretaget",
  foretagets_hemsida: "foretaget",
  annan_jobbsajt: "jobbsajt",
  direktkontakt: "rekryterare",
};

/** Uppgraderar sparad data från äldre versioner. */
function migrate(raw: Partial<AppData> & { version?: number }): AppData {
  const d: AppData = { ...emptyData(), ...raw, version: 2 } as AppData;
  // Den som redan har data från v1 behöver inte onboardas från noll, men profilen är tom.
  d.profile = { ...emptyProfile(), ...(raw.profile ?? {}) };
  d.jobs = d.jobs.map((j) => ({ ...j, channel: j.channel ? (OLD_CHANNELS[j.channel] ?? j.channel) : null }));
  return d;
}

const Ctx = createContext<StoreApi | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<AppData>(emptyData);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (raw) setData(migrate(JSON.parse(raw)));
    } catch {
      /* trasig data: börja om tomt */
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }, [data, loaded]);

  const upsert = useCallback(<C extends Collection>(col: C, item: ItemOf<C>) => {
    setData((d) => {
      const list = d[col] as ItemOf<C>[];
      const i = list.findIndex((x) => x.id === item.id);
      const next = i === -1 ? [...list, item] : list.map((x, j) => (j === i ? item : x));
      return { ...d, [col]: next };
    });
  }, []);

  const remove = useCallback((col: Collection, id: ID) => {
    setData((d) => {
      const next: AppData = { ...d, [col]: (d[col] as { id: ID }[]).filter((x) => x.id !== id) };
      if (col === "jobs") {
        next.events = d.events.filter((e) => e.jobId !== id);
        next.meetings = d.meetings.filter((m) => m.jobId !== id);
      }
      return next;
    });
  }, []);

  const updateJob = useCallback((id: ID, patch: Partial<Job>) => {
    setData((d) => ({
      ...d,
      jobs: d.jobs.map((j) => (j.id === id ? { ...j, ...patch, updatedAt: now() } : j)),
    }));
  }, []);

  const setStage = useCallback((id: ID, stage: StageKey) => {
    setData((d) => {
      const job = d.jobs.find((j) => j.id === id);
      if (!job || job.stage === stage) return d;
      const patch: Partial<Job> = { stage };
      if (stage === "sokt" && !job.appliedDate) patch.appliedDate = today();
      if (stage === "intervju" && job.interviewRound === 0) patch.interviewRound = 1;
      if (stage !== "avslutad") patch.closeReason = null;
      const ev: JobEvent = {
        id: uid(),
        jobId: id,
        date: today(),
        type: "statusbyte",
        contactIds: [],
        note: `${stageLabel(job.stage)} → ${stageLabel(stage)}`,
      };
      return {
        ...d,
        jobs: d.jobs.map((j) => (j.id === id ? { ...j, ...patch, updatedAt: now() } : j)),
        events: [...d.events, ev],
      };
    });
  }, []);

  /**
   * Loggar en händelse och flyttar jobbet framåt automatiskt när händelsen säger något om läget:
   * avslag avslutar, erbjudande ger Erbjudande, samtal ger Första kontakt, intervju ger Intervju.
   * Flyttar aldrig bakåt.
   */
  const addEvent = useCallback((e: Omit<JobEvent, "id">) => {
    setData((d) => {
      const events = [...d.events, { ...e, id: uid() }];
      const job = d.jobs.find((j) => j.id === e.jobId);
      if (!job || job.stage === "avslutad") return { ...d, events };
      const target: Partial<Record<JobEvent["type"], StageKey>> = {
        ansokan: "sokt",
        samtal: "forsta_kontakt",
        intervju: "intervju",
        erbjudande: "erbjudande",
        avslag: "avslutad",
      };
      const to = target[e.type];
      if (!to || (to !== "avslutad" && stageIndex(to) <= stageIndex(job.stage))) return { ...d, events };
      const patch: Partial<Job> = { stage: to, updatedAt: now() };
      if (to === "avslutad") patch.closeReason = "avslag";
      if (to === "sokt" && !job.appliedDate) patch.appliedDate = e.date;
      if (to === "intervju" && !job.interviewRound) patch.interviewRound = 1;
      events.push({
        id: uid(),
        jobId: job.id,
        date: e.date,
        type: "statusbyte",
        contactIds: [],
        note: `${stageLabel(job.stage)} → ${stageLabel(to)} (automatiskt)`,
      });
      return { ...d, events, jobs: d.jobs.map((j) => (j.id === job.id ? { ...j, ...patch } : j)) };
    });
  }, []);

  const ensureTag = useCallback(
    (name: string, kind: Tag["kind"]): Tag => {
      const clean = name.trim();
      const existing = data.tags.find((t) => t.name.toLowerCase() === clean.toLowerCase() && t.kind === kind);
      if (existing) return existing;
      const tag: Tag = { id: uid(), name: clean, kind, color: TAG_COLORS[data.tags.length % TAG_COLORS.length] };
      setData((d) => ({ ...d, tags: [...d.tags, tag] }));
      return tag;
    },
    [data.tags],
  );

  const ensureCompany = useCallback(
    (name: string): Company | null => {
      const clean = name.trim();
      if (!clean) return null;
      const existing = data.companies.find((c) => c.name.toLowerCase() === clean.toLowerCase());
      if (existing) return existing;
      const c: Company = { id: uid(), name: clean, website: "", tagIds: [], notes: "" };
      setData((d) => ({ ...d, companies: [...d.companies, c] }));
      return c;
    },
    [data.companies],
  );

  const api = useMemo<StoreApi>(() => {
    const byId = <T extends { id: ID }>(list: T[], id: ID | null) => (id ? list.find((x) => x.id === id) : undefined);
    const eventsFor = (jobId: ID) =>
      data.events.filter((e) => e.jobId === jobId).sort((a, b) => b.date.localeCompare(a.date));
    const meetingsFor = (jobId: ID) =>
      data.meetings.filter((m) => m.jobId === jobId).sort((a, b) => a.start.localeCompare(b.start));
    return {
      data,
      loaded,
      upsert,
      remove,
      updateJob,
      setStage,
      addEvent,
      ensureTag,
      ensureCompany,
      replaceAll: (d) => setData(migrate(d)),
      setProfile: (p) => setData((d) => ({ ...d, profile: { ...d.profile, ...p } })),
      job: (id) => byId(data.jobs, id),
      company: (id) => byId(data.companies, id),
      contact: (id) => byId(data.contacts, id),
      tag: (id) => byId(data.tags, id),
      cv: (id) => byId(data.cvVersions, id),
      letter: (id) => byId(data.coverLetters, id),
      eventsFor,
      meetingsFor,
      lastActivity: (jobId) => {
        const j = data.jobs.find((x) => x.id === jobId);
        const dates = [
          j?.appliedDate ?? j?.createdAt.slice(0, 10) ?? "",
          ...eventsFor(jobId).map((e) => e.date),
          ...meetingsFor(jobId)
            .filter((m) => m.start.slice(0, 10) <= today())
            .map((m) => m.start.slice(0, 10)),
        ];
        return dates.sort().at(-1) ?? "";
      },
    };
  }, [data, loaded, upsert, remove, updateJob, setStage, addEvent, ensureTag, ensureCompany]);

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore måste användas inom StoreProvider");
  return s;
}

export const daysSince = (date: string) => {
  if (!date) return null;
  const d = new Date(date + "T00:00:00");
  const t = new Date(today() + "T00:00:00");
  return Math.round((t.getTime() - d.getTime()) / 86400000);
};
