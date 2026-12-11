import type { AppData, Company, Contact, JobEvent, Meeting, Tag } from "./types";
import { emptyData, newJob, uid } from "./store";
import { TAG_COLORS } from "./options";

/** Exempeldata så att man kan prova appen. Alla namn är påhittade. */
export function sampleData(): AppData {
  const d = emptyData();
  const day = (offset: number) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
  const tag = (name: string, kind: Tag["kind"]): Tag => {
    const t = { id: uid(), name, kind, color: TAG_COLORS[d.tags.length % TAG_COLORS.length] };
    d.tags.push(t);
    return t;
  };
  const co = (name: string): Company => {
    const c = { id: uid(), name, website: "", tagIds: [], notes: "" };
    d.companies.push(c);
    return c;
  };
  const person = (name: string, type: Contact["type"], companyId: string, title = ""): Contact => {
    const c: Contact = { id: uid(), name, type, title, companyId, email: "", phone: "", linkedin: "", notes: "" };
    d.contacts.push(c);
    return c;
  };
  const ev = (jobId: string, offset: number, type: JobEvent["type"], note: string, contactIds: string[] = []) =>
    d.events.push({ id: uid(), jobId, date: day(offset), type, note, contactIds });

  const ai = tag("AI", "bransch");
  const media = tag("Broadcast/TV", "bransch");
  const it = tag("IT", "bransch");
  const stat = tag("Offentlig sektor", "bransch");
  const vu = tag("Verksamhetsutveckling", "roll");
  const koord = tag("Koordinator", "roll");
  const pm = tag("Projektledare", "roll");

  const cA = co("Nordljus Media");
  const cB = co("Datakraft AB");
  const cC = co("Myndigheten för exempel");
  const cD = co("Molnbolaget");
  const cE = co("Kanal Syd");
  const rec = co("Talangpartner Rekrytering");

  const anna = person("Anna Exempel", "extern_rekryterare", rec.id, "Konsultchef");
  const erik = person("Erik Prov", "intern", cB.id, "Head of AI Ops");
  const sara = person("Sara Test", "intern_rekryterare", cB.id, "Talent Acquisition");
  const lena = person("Lena Demo", "intern_rekryterare", cC.id, "HR-specialist");

  const j1 = newJob({
    title: "AI Operations Lead",
    companyId: cB.id,
    location: "Stockholm",
    stage: "intervju",
    interviewRound: 1,
    origin: "extern_rekryterare",
    originNote: "Anna på Talangpartner hörde av sig och tyckte att mitt CV passade. Jag har inte sökt själv.",
    channel: "direktkontakt",
    appliedDate: day(-12),
    tagIds: [ai.id, vu.id],
    contactIds: [anna.id, erik.id, sara.id],
    adText: "AI Operations Lead\nDatakraft AB\n\nVi söker en person som kan driva införandet av AI-stöd i verksamheten…",
  });
  ev(j1.id, -12, "samtal", "Anna ringde och presenterade rollen", [anna.id]);
  ev(j1.id, -6, "intervju", "Första samtal med Sara, gick bra", [sara.id]);
  const m1: Meeting = {
    id: uid(),
    jobId: j1.id,
    start: `${day(3)}T10:00`,
    durationMin: 45,
    format: "teams",
    link: "https://teams.microsoft.com/l/meetup-join/exempel",
    location: "",
    contactIds: [erik.id, sara.id],
    talkingPoints: [
      { id: uid(), text: "Hur ser teamet ut idag och vem rapporterar rollen till?", kind: "fraga", done: false },
      { id: uid(), text: "Hur mäter ni att AI-införandet lyckas?", kind: "fraga", done: false },
      { id: uid(), text: "Exempel: införandet av AI-stöd i förra rollen", kind: "saga", done: false },
    ],
    notes: "",
    completed: false,
  };
  d.meetings.push(m1);

  const j2 = newJob({
    title: "Produktionskoordinator",
    companyId: cA.id,
    location: "Göteborg",
    stage: "bekraftad",
    origin: "jag_sokte",
    channel: "linkedin_easy_apply",
    appliedDate: day(-9),
    tagIds: [media.id, koord.id],
  });
  ev(j2.id, -9, "ansokan", "Sökte via Easy Apply");
  ev(j2.id, -9, "mejl", "Bekräftelse på ansökan");

  const j3 = newJob({
    title: "Utredare digitalisering",
    companyId: cC.id,
    location: "Stockholm",
    stage: "forsta_kontakt",
    origin: "jag_sokte",
    channel: "rekryteringssajt",
    appliedDate: day(-30),
    expectedDecision: day(20),
    longProcess: true,
    tagIds: [stat.id, vu.id],
    contactIds: [lena.id],
  });
  ev(j3.id, -30, "ansokan", "Sökte via Varbi");
  ev(j3.id, -10, "mejl", "Lena meddelar att urvalet pågår, besked inom några veckor", [lena.id]);

  const j4 = newJob({
    title: "IT-projektledare",
    companyId: cD.id,
    stage: "avslutad",
    closeReason: "avslag",
    origin: "jag_sokte",
    channel: "foretagets_hemsida",
    appliedDate: day(-25),
    tagIds: [it.id, pm.id],
  });
  ev(j4.id, -20, "avslag", "Tack men nej tack");

  const j5 = newJob({
    title: "Sändningsledare",
    companyId: cE.id,
    stage: "sokt",
    origin: "jag_sokte",
    channel: "annan_jobbsajt",
    appliedDate: day(-26),
    tagIds: [media.id, koord.id],
  });

  const j6 = newJob({
    title: "AI-strateg",
    companyId: cD.id,
    stage: "intresserad",
    origin: "jag_sokte",
    deadline: day(5),
    tagIds: [ai.id, vu.id],
  });

  d.jobs.push(j1, j2, j3, j4, j5, j6);
  return d;
}
