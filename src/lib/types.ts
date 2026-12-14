// Datamodell för Jobbsökar-CRM. Se specen i projektet.

export type ID = string;

export type StageKey =
  | "intresserad"
  | "sokt"
  | "bekraftad"
  | "forsta_kontakt"
  | "intervju"
  | "case"
  | "referenser"
  | "bakgrundskontroll"
  | "erbjudande"
  | "avslutad";

export type CloseReason = "avslag" | "drog_mig_ur" | "tackade_nej" | "anstalld";

export type Channel = "linkedin" | "jobbsajt" | "foretaget" | "rekryterare";

export type Origin =
  | "jag_sokte"
  | "intern_rekryterare"
  | "extern_rekryterare"
  | "tips";

export type ContactType = "intern_rekryterare" | "intern" | "extern_rekryterare";

export type MeetingFormat = "teams" | "meet" | "zoom" | "telefon" | "pa_plats" | "annat";

export type EventType =
  | "ansokan"
  | "mejl"
  | "samtal"
  | "intervju"
  | "avslag"
  | "erbjudande"
  | "statusbyte"
  | "annat";

export interface Job {
  id: ID;
  title: string;
  companyId: ID | null;
  location: string;
  adUrl: string;
  adText: string;
  appliedDate: string | null; // YYYY-MM-DD
  deadline: string | null;
  salary: string;
  channel: Channel | null;
  origin: Origin | null;
  originNote: string;
  stage: StageKey;
  interviewRound: number;
  closeReason: CloseReason | null;
  expectedDecision: string | null; // YYYY-MM-DD
  longProcess: boolean;
  tagIds: ID[];
  contactIds: ID[];
  cvVersionId: ID | null;
  coverLetterId: ID | null;
  screeningAnswers: string;
  notes: string;
  archived: boolean;
  createdAt: string; // ISO
  updatedAt: string; // ISO
  match?: JobMatch;
}

/** AI-coachens bedömning av hur väl jobbet passar ditt CV. */
export interface JobMatch {
  score: number; // 1-5
  summary: string;
  strengths: string[];
  gaps: string[];
  tips: string[];
  cvVersionId: ID | null; // det CV som passar bäst
  createdAt: string; // ISO
}

export interface LikelyQuestion {
  question: string;
  hint: string;
}

export interface Company {
  id: ID;
  name: string;
  website: string;
  tagIds: ID[];
  notes: string;
}

export interface Contact {
  id: ID;
  name: string;
  type: ContactType;
  title: string;
  companyId: ID | null;
  email: string;
  phone: string;
  linkedin: string;
  notes: string;
}

export interface Tag {
  id: ID;
  name: string;
  kind: "bransch" | "roll" | "ovrigt";
  color: string;
}

export interface JobEvent {
  id: ID;
  jobId: ID;
  date: string; // YYYY-MM-DD
  type: EventType;
  contactIds: ID[];
  note: string;
}

export interface TalkingPoint {
  id: ID;
  text: string;
  kind: "fraga" | "saga";
  done: boolean;
}

export interface Meeting {
  id: ID;
  jobId: ID;
  start: string; // ISO local "YYYY-MM-DDTHH:mm"
  durationMin: number;
  format: MeetingFormat;
  link: string;
  location: string;
  contactIds: ID[];
  talkingPoints: TalkingPoint[];
  likelyQuestions?: LikelyQuestion[];
  notes: string;
  completed: boolean;
}

export interface CvVersion {
  id: ID;
  name: string;
  focus: string;
  content: string;
  fileUrl: string;
  tagIds: ID[];
  updatedAt: string;
}

export interface CoverLetter {
  id: ID;
  title: string;
  content: string;
  cvVersionId: ID | null;
  updatedAt: string;
  template?: boolean; // mallbrev som återanvänds och anpassas per jobb
  style?: string; // t.ex. "Offensivt", "Defensivt", "Säljande"
}

export interface Profile {
  name: string;
  preferredName: string;
  pronouns: string;
  location: string;
  headline: string;
  targetTagIds: ID[];
  onboarded: boolean;
  accessKey: string; // matchar JOBHUNT_ACCESS_KEY i Vercel, om satt
}

export interface AppData {
  version: 2;
  profile: Profile;
  jobs: Job[];
  companies: Company[];
  contacts: Contact[];
  tags: Tag[];
  events: JobEvent[];
  meetings: Meeting[];
  cvVersions: CvVersion[];
  coverLetters: CoverLetter[];
}
