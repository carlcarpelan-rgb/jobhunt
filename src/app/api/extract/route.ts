import { z } from "zod";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { MODEL, aiEnabled, aiError, checkAccess, fetchPageText, getClient } from "@/lib/server/ai";

const Extracted = z.object({
  isJobAd: z.boolean().describe("true om texten innehåller en jobbannons"),
  title: z.string(),
  company: z.string(),
  location: z.string(),
  deadline: z.string().describe("Sista ansökningsdag som YYYY-MM-DD, eller tom sträng om den saknas"),
  salary: z.string(),
  industries: z.array(z.string()).describe("1-2 branscher"),
  roleTypes: z.array(z.string()).describe("1-2 rolltyper"),
  channel: z.enum(["linkedin", "jobbsajt", "foretaget", "rekryterare"]),
  recruiterCompany: z.string().describe("Namn på rekryterings- eller bemanningsföretag om annonsen går via ett sådant, annars tom"),
  contactName: z.string().describe("Kontaktperson som nämns i annonsen, annars tom"),
  contactTitle: z.string(),
  contactEmail: z.string(),
  adText: z.string().describe("Själva annonstexten, rensad från menyer, cookies och annat brus. Behåll allt innehåll i annonsen ordagrant."),
});

export type ExtractResult = z.infer<typeof Extracted> & { source: "url" | "text" };

export async function POST(req: Request) {
  const denied = checkAccess(req);
  if (denied) return denied;
  if (!aiEnabled()) return Response.json({ error: "AI är inte aktiverat (ANTHROPIC_API_KEY saknas)." }, { status: 503 });

  const body = (await req.json().catch(() => ({}))) as {
    url?: string;
    text?: string;
    existingIndustries?: string[];
    existingRoles?: string[];
  };
  let text = (body.text ?? "").trim();
  let source: "url" | "text" = "text";
  if (!text && body.url) {
    const fetched = await fetchPageText(body.url);
    if (!fetched)
      return Response.json(
        { error: "fetch_failed", message: "Kunde inte läsa annonsen från länken. Klistra in annonstexten istället." },
        { status: 422 },
      );
    text = fetched;
    source = "url";
  }
  if (!text) return Response.json({ error: "Ingen länk eller text." }, { status: 400 });

  const today = new Date().toISOString().slice(0, 10);
  try {
    const res = await getClient().beta.messages.parse({
      model: MODEL,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: betaZodOutputFormat(Extracted) },
      system:
        "Du läser ut strukturerad information ur jobbannonser åt en svensk jobbsökare. " +
        "Svara på samma språk som annonsen för titel och text, men branscher och rolltyper på svenska. " +
        "Hitta inte på uppgifter: lämna fält tomma om de inte står i texten. " +
        `Dagens datum är ${today}; tolka relativa datum utifrån det.`,
      messages: [
        {
          role: "user",
          content:
            `Länk: ${body.url ?? "(ingen)"}\n` +
            `Befintliga branschtaggar (återanvänd exakt namn om någon passar): ${(body.existingIndustries ?? []).join(", ") || "inga"}\n` +
            `Befintliga rolltyper (återanvänd exakt namn om någon passar): ${(body.existingRoles ?? []).join(", ") || "inga"}\n` +
            "Kanal: linkedin om länken eller texten är från LinkedIn, jobbsajt för andra jobbsajter (Platsbanken, Indeed m.fl.), " +
            "rekryterare om annonsen går via ett rekryterings- eller bemanningsföretag, annars foretaget.\n\n" +
            `<annons>\n${text}\n</annons>`,
        },
      ],
    });
    if (res.stop_reason === "refusal" || !res.parsed_output)
      return Response.json({ error: "Kunde inte tolka annonsen." }, { status: 422 });
    return Response.json({ ...res.parsed_output, source } satisfies ExtractResult);
  } catch (err) {
    return aiError(err);
  }
}
