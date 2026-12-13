import { z } from "zod";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { MODEL, aiEnabled, aiError, checkAccess, getClient } from "@/lib/server/ai";

export const maxDuration = 60;

const CvInfo = z.object({
  name: z.string(),
  location: z.string(),
  headline: z.string().describe("En mening som sammanfattar personens profil"),
  suggestedRoles: z.array(z.string()).describe("3-6 rolltyper personen verkar söka eller passa för, på svenska"),
  suggestedIndustries: z.array(z.string()).describe("3-6 branscher personen har erfarenhet av, på svenska"),
});

export type CvResult = z.infer<typeof CvInfo> & { text: string };

/** Tar emot CV-text (PDF:er läses i webbläsaren) och föreslår profiluppgifter. */
export async function POST(req: Request) {
  const denied = checkAccess(req);
  if (denied) return denied;
  if (!aiEnabled()) return Response.json({ error: "AI är inte aktiverat." }, { status: 503 });

  const body = (await req.json().catch(() => ({}))) as { text?: string };
  const text = body.text?.trim() ?? "";
  if (!text) return Response.json({ error: "Inget CV." }, { status: 400 });

  try {
    const res = await getClient().beta.messages.parse({
      model: MODEL,
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: betaZodOutputFormat(CvInfo) },
      messages: [{ role: "user", content: `Det här är mitt CV. Läs ut uppgifterna enligt schemat.\n\n<cv>\n${text.slice(0, 100000)}\n</cv>` }],
    });
    if (res.stop_reason === "refusal" || !res.parsed_output) return Response.json({ error: "Kunde inte läsa CV:t." }, { status: 422 });
    return Response.json({ ...res.parsed_output, text } satisfies CvResult);
  } catch (err) {
    return aiError(err);
  }
}
