import { z } from "zod";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { MODEL, aiEnabled, aiError, checkAccess, fetchPageText, parseWithFallback } from "@/lib/server/ai";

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
  adStart: z
    .string()
    .describe("De första 8-12 orden i själva annonsen (rubrik eller första stycket), kopierade exakt som de står i texten"),
  adEnd: z
    .string()
    .describe("De sista 8-12 orden i själva annonsen, kopierade exakt som de står i texten. Inte sidfot, menyer eller andra annonser."),
});

/** Hittar en bit text och tål att mellanrum och radbrytningar skiljer sig. */
function locate(text: string, needle: string, fromEnd = false): { start: number; end: number } | null {
  const n = needle.trim();
  if (n.length < 8) return null;
  const pattern = n
    .split(/\s+/)
    .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("\\s+");
  const re = new RegExp(pattern, "g");
  let hit: RegExpExecArray | null = null;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    hit = m;
    if (!fromEnd) break;
  }
  return hit ? { start: hit.index, end: hit.index + hit[0].length } : null;
}

/** Klipper ut själva annonsen ur sidans text. Faller tillbaka på hela texten om det inte går. */
function cleanAd(text: string, adStart: string, adEnd: string): string {
  // LinkedIn: själva annonsen börjar efter rubriken "About the job" / "Om jobbet".
  const li = /^[ \t]*(About the job|Om jobbet)[ \t]*$/im.exec(text);
  const a = li ? { start: li.index + li[0].length, end: li.index + li[0].length } : locate(text, adStart);
  if (!a) return text;
  const b = locate(text.slice(a.start), adEnd, true);
  const end = b ? a.start + b.end : text.length;
  const cut = text.slice(a.start, end).replace(/\n{3,}/g, "\n\n").trim();
  return cut.length >= 200 ? cut : text;
}

export type ExtractResult = Omit<z.infer<typeof Extracted>, "adStart" | "adEnd"> & { source: "url" | "text"; adText: string };

export const maxDuration = 60;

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
    const res = await parseWithFallback({
      model: MODEL,
      max_tokens: 4000,
      output_config: { effort: "low", format: betaZodOutputFormat(Extracted) },
      system:
        "Du läser ut strukturerad information ur jobbannonser åt en svensk jobbsökare. " +
        "Svara på samma språk som annonsen för titel och text, men branscher och rolltyper på svenska. " +
        "Hitta inte på uppgifter: lämna fält tomma om de inte står i texten. " +
        "Texten kan vara en hel webbsida med menyer, sökresultat och andra annonser; ange var själva annonsen börjar och slutar i adStart och adEnd. " +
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
    const { adStart, adEnd, ...fields } = res.parsed_output;
    return Response.json({ ...fields, source, adText: cleanAd(text, adStart, adEnd) } satisfies ExtractResult);
  } catch (err) {
    return aiError(err);
  }
}
