import { z } from "zod";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { COACH_MODEL, MODEL, aiEnabled, aiError, checkAccess, parseStructured } from "@/lib/server/ai";

export const maxDuration = 120;

const Match = z.object({
  score: z.number().int().min(1).max(5).describe("1 = passar dåligt, 5 = passar mycket bra"),
  summary: z.string().describe("Två-tre meningar om hur väl jobbet passar"),
  strengths: z.array(z.string()).describe("3-5 konkreta styrkor ur CV:t som matchar annonsens krav"),
  gaps: z.array(z.string()).describe("0-4 krav i annonsen som CV:t inte tydligt visar"),
  tips: z.array(z.string()).describe("2-4 konkreta råd för ansökan, t.ex. vad som bör lyftas fram"),
  bestCv: z.string().describe("Namnet på det CV som passar bäst, exakt som det står i listan, eller tom sträng"),
});

const Prep = z.object({
  say: z.array(z.string()).describe("4-6 saker jag vill få fram: konkreta erfarenheter eller exempel ur CV:t kopplade till jobbet, korta och skrivna som stödord"),
  ask: z.array(z.string()).describe("4-6 bra frågor att ställa, anpassade efter vem jag pratar med och vilken runda det är"),
  likelyQuestions: z
    .array(z.object({ question: z.string(), hint: z.string().describe("Kort tips om vad svaret bör innehålla, utifrån CV:t") }))
    .describe("4-6 frågor jag sannolikt får"),
});

const FollowUp = z.object({
  subject: z.string(),
  body: z.string().describe("Kort, vänligt uppföljningsmejl, högst 120 ord, utan platshållare som [Namn] om uppgiften saknas"),
});

const LetterQuestions = z.object({
  questions: z
    .array(z.string())
    .describe("2-3 korta, konkreta frågor till mig om just det här jobbet, som bara jag kan svara på"),
});

const Letter = z.object({
  title: z.string().describe("Kort namn på brevet, t.ex. rollen och företaget"),
  body: z.string().describe("Själva brevet, 200-300 ord, utan underskrift"),
  cvClaims: z
    .array(z.object({ claim: z.string(), quote: z.string().describe("Ordagrant citat ur CV-texten som styrker påståendet") }))
    .describe("Varje påstående i brevet om min erfarenhet, mina titlar, arbetsgivare, siffror eller resultat, med citat ur CV:t"),
});

export type LetterQuestionsResult = z.infer<typeof LetterQuestions>;
export type LetterResult = Omit<z.infer<typeof Letter>, "cvClaims"> & { unverified: string[] };
export type MatchResult = z.infer<typeof Match>;
export type PrepResult = z.infer<typeof Prep>;
export type FollowUpResult = z.infer<typeof FollowUp>;

interface Body {
  mode?: "match" | "prep" | "followup" | "letter" | "letterQuestions" | "adapt";
  job?: { title: string; company: string; adText: string; origin: string; stage: string; appliedDate: string | null };
  cv?: string;
  cvVersions?: { name: string; focus: string }[];
  meeting?: { format: string; round: number; participants: string[] };
  log?: string[];
  contactName?: string;
  match?: string;
  styleExample?: string;
  answers?: { question: string; answer: string }[];
  template?: { style: string; content: string };
}

const SYSTEM =
  "Du är en erfaren, rak och uppmuntrande jobbcoach åt en svensk jobbsökare. " +
  "Bygg allt på det som faktiskt står i CV:t och annonsen, och hitta aldrig på erfarenheter. " +
  "Skriv på svenska, kort och konkret.";

const LETTER_STYLE =
  "När du skriver brev: skriv som en människa som har något att säga, inte som en mall. Variera meningslängden. " +
  "Börja inte med 'Jag heter', 'Härmed söker jag' eller en allmän fras om företaget; börja med något konkret. " +
  "Undvik klichéer som 'brinner för', 'passionerad', 'driven', 'spännande', 'dynamisk', 'jag är övertygad om', " +
  "'perfekt match', 'i en föränderlig värld', 'ser fram emot att höra från er', och undvik tankstreck. " +
  "Hellre ett konkret exempel än tre allmänna egenskaper. Hellre kortare än uppblåst.";

const norm = (s: string) => s.toLowerCase().replace(/[\u00ad\-–—]\s*\n\s*/g, "").replace(/\s+/g, " ").trim();

export async function POST(req: Request) {
  const denied = checkAccess(req);
  if (denied) return denied;
  if (!aiEnabled()) return Response.json({ error: "AI är inte aktiverat." }, { status: 503 });

  const b = (await req.json().catch(() => ({}))) as Body;
  if (!b.job) return Response.json({ error: "Inget jobb." }, { status: 400 });
  const ad = `<annons titel="${b.job.title}" foretag="${b.job.company}">\n${b.job.adText.slice(0, 30000) || "(ingen annonstext sparad)"}\n</annons>`;
  const cv = `<cv>\n${(b.cv ?? "").slice(0, 30000) || "(inget CV uppladdat)"}\n</cv>`;
  const log = b.log?.length ? `<logg>\n${b.log.join("\n")}\n</logg>` : "";

  try {
    if (b.mode === "match") {
      const res = await parseStructured({
        model: COACH_MODEL,
        max_tokens: 8000,
        output_config: { effort: "medium", format: betaZodOutputFormat(Match) },
        system: SYSTEM,
        messages: [
          {
            role: "user",
            content:
              `Bedöm hur väl jobbet passar mig utifrån mitt CV.\n` +
              `Mina CV-versioner: ${(b.cvVersions ?? []).map((v) => `${v.name}${v.focus ? ` (${v.focus})` : ""}`).join("; ") || "bara en"}\n\n${ad}\n\n${cv}`,
          },
        ],
      });
      if (!res.parsed_output) return Response.json({ error: "Coachen kunde inte svara just nu." }, { status: 422 });
      return Response.json(res.parsed_output satisfies MatchResult);
    }

    if (b.mode === "prep") {
      const m = b.meeting;
      const res = await parseStructured({
        model: COACH_MODEL,
        max_tokens: 8000,
        output_config: { effort: "medium", format: betaZodOutputFormat(Prep) },
        system: SYSTEM,
        messages: [
          {
            role: "user",
            content:
              `Hjälp mig förbereda ett möte om jobbet.\n` +
              `Möte: ${m?.format ?? "okänt format"}, intervjurunda ${m?.round ?? 1}.\n` +
              `Jag pratar med: ${m?.participants.join("; ") || "okänt"}.\n` +
              `Hur jobbet kom till: ${b.job.origin}. ` +
              "Om någon kontaktade mig, och jag alltså inte sökte själv, ska en av sakerna jag vill få fram vara att påminna om det på ett naturligt sätt.\n\n" +
              `${ad}\n\n${cv}\n\n${log}`,
          },
        ],
      });
      if (!res.parsed_output) return Response.json({ error: "Coachen kunde inte svara just nu." }, { status: 422 });
      return Response.json(res.parsed_output satisfies PrepResult);
    }

    if (b.mode === "letterQuestions") {
      const res = await parseStructured({
        model: COACH_MODEL,
        max_tokens: 4000,
        output_config: { effort: "low", format: betaZodOutputFormat(LetterQuestions) },
        system: SYSTEM,
        messages: [
          {
            role: "user",
            content:
              "Jag ska skriva ett personligt brev till jobbet nedan. Innan du skriver något: ställ 2-3 korta frågor som ger dig det " +
              "som inte står i CV:t eller annonsen, till exempel varför just den här arbetsgivaren lockar mig, vilket eget exempel jag " +
              "tycker passar bäst för rollen, eller vad jag vill att läsaren ska minnas. Frågorna ska vara specifika för det här jobbet, inte generiska. " +
              `Hur jobbet kom till: ${b.job.origin}.\n\n${ad}\n\n${cv}`,
          },
        ],
      });
      if (!res.parsed_output) return Response.json({ error: "Coachen kunde inte svara just nu." }, { status: 422 });
      return Response.json(res.parsed_output satisfies LetterQuestionsResult);
    }

    if (b.mode === "adapt") {
      if (!b.template?.content.trim()) return Response.json({ error: "Mallbrevet är tomt." }, { status: 400 });
      const res = await parseStructured({
        model: COACH_MODEL,
        max_tokens: 12000,
        output_config: { effort: "high", format: betaZodOutputFormat(Letter) },
        system: SYSTEM + " " + LETTER_STYLE,
        messages: [
          {
            role: "user",
            content:
              "Anpassa mitt mallbrev till jobbet nedan. Mallen är mitt eget brev som har fungerat, så behåll dess struktur, ton, längd och " +
              "så många av mina formuleringar som möjligt. Ändra bara det som måste ändras för att brevet ska handla om just den här " +
              "arbetsgivaren och rollen: mottagare, varför just de, och vilka av mina erfarenheter som lyfts fram. Byt ut exempel som inte " +
              "passar mot exempel ur CV:t som passar bättre, och återge fakta ur CV:t exakt. Skriv på annonsens språk; " +
              "om mallen är på ett annat språk, översätt den och behåll tonen. " +
              `Mallens stil: ${b.template.style || "inte angiven"}. ` +
              `Hur jobbet kom till: ${b.job.origin}. Om någon kontaktade mig ska brevet utgå från det.\n` +
              `<mallbrev>\n${b.template.content.slice(0, 8000)}\n</mallbrev>\n` +
              (b.match ? `Coachens tidigare matchning:\n${b.match}\n` : "") +
              `\n${ad}\n\n${cv}`,
          },
        ],
      });
      if (!res.parsed_output) return Response.json({ error: "Coachen kunde inte anpassa brevet just nu." }, { status: 422 });
      const { cvClaims, ...letter } = res.parsed_output;
      const cvNorm = norm(b.cv ?? "");
      const unverified = cvClaims.filter((c) => !c.quote.trim() || !cvNorm.includes(norm(c.quote))).map((c) => c.claim);
      return Response.json({ ...letter, unverified } satisfies LetterResult);
    }

    if (b.mode === "letter") {
      const answers = (b.answers ?? []).filter((x) => x.answer.trim());
      const res = await parseStructured({
        model: COACH_MODEL,
        max_tokens: 12000,
        output_config: { effort: "high", format: betaZodOutputFormat(Letter) },
        system: SYSTEM + " " + LETTER_STYLE,
        messages: [
          {
            role: "user",
            content:
              "Skriv ett utkast till personligt brev för jobbet, på samma språk som annonsen. " +
              "Brevet ska bygga på mina egna svar nedan: använd mina formuleringar och tankar så långt det går, och putsa bara lätt. " +
              "Hämta fakta om min erfarenhet enbart ur CV-texten och återge dem exakt (titlar, arbetsgivare, år, siffror). " +
              `Hur jobbet kom till: ${b.job.origin}. Om någon kontaktade mig ska brevet utgå från det i stället för att låta som en spontanansökan.\n` +
              (answers.length
                ? `<mina_svar>\n${answers.map((x) => `Fråga: ${x.question}\nSvar: ${x.answer}`).join("\n\n")}\n</mina_svar>\n`
                : "") +
              (b.match ? `Coachens tidigare matchning:\n${b.match}\n` : "") +
              (b.styleExample
                ? `Ett tidigare brev jag skrivit, för ton och stil (kopiera inte innehållet):\n<tidigare_brev>\n${b.styleExample.slice(0, 4000)}\n</tidigare_brev>\n`
                : "") +
              `\n${ad}\n\n${cv}`,
          },
        ],
      });
      if (!res.parsed_output) return Response.json({ error: "Coachen kunde inte skriva brevet just nu." }, { status: 422 });
      const { cvClaims, ...letter } = res.parsed_output;
      const cvNorm = norm(b.cv ?? "");
      const unverified = cvClaims.filter((c) => !c.quote.trim() || !cvNorm.includes(norm(c.quote))).map((c) => c.claim);
      return Response.json({ ...letter, unverified } satisfies LetterResult);
    }

    if (b.mode === "followup") {
      const res = await parseStructured({
        model: MODEL,
        max_tokens: 3000,
        output_config: { effort: "low", format: betaZodOutputFormat(FollowUp) },
        system: SYSTEM,
        messages: [
          {
            role: "user",
            content:
              `Skriv ett kort uppföljningsmejl om min ansökan. Jag sökte ${b.job.appliedDate ?? "för en tid sedan"} och har inte hört något på ett tag. ` +
              `Status: ${b.job.stage}. Mottagare: ${b.contactName || "rekryteraren (namn okänt, använd en neutral hälsning)"}. ` +
              "Skriv på samma språk som annonsen. Avsluta utan namn, jag lägger till det själv.\n\n" +
              `<annons titel="${b.job.title}" foretag="${b.job.company}">\n${b.job.adText.slice(0, 4000)}\n</annons>\n\n${log}`,
          },
        ],
      });
      if (!res.parsed_output) return Response.json({ error: "Kunde inte skriva mejlet." }, { status: 422 });
      return Response.json(res.parsed_output satisfies FollowUpResult);
    }

    return Response.json({ error: "Okänt läge." }, { status: 400 });
  } catch (err) {
    return aiError(err);
  }
}
