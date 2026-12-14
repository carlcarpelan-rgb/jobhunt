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

export type MatchResult = z.infer<typeof Match>;
export type PrepResult = z.infer<typeof Prep>;
export type FollowUpResult = z.infer<typeof FollowUp>;

interface Body {
  mode?: "match" | "prep" | "followup";
  job?: { title: string; company: string; adText: string; origin: string; stage: string; appliedDate: string | null };
  cv?: string;
  cvVersions?: { name: string; focus: string }[];
  meeting?: { format: string; round: number; participants: string[] };
  log?: string[];
  contactName?: string;
}

const SYSTEM =
  "Du är en erfaren, rak och uppmuntrande jobbcoach åt en svensk jobbsökare. " +
  "Bygg allt på det som faktiskt står i CV:t och annonsen, och hitta aldrig på erfarenheter. " +
  "Skriv på svenska, kort och konkret.";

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
