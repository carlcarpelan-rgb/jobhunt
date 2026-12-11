import { z } from "zod";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { MODEL, aiEnabled, aiError, checkAccess, getClient } from "@/lib/server/ai";

const CvInfo = z.object({
  name: z.string(),
  location: z.string(),
  headline: z.string().describe("En mening som sammanfattar personens profil"),
  suggestedRoles: z.array(z.string()).describe("3-6 rolltyper personen verkar söka eller passa för, på svenska"),
  suggestedIndustries: z.array(z.string()).describe("3-6 branscher personen har erfarenhet av, på svenska"),
  text: z.string().describe("Hela CV:ts innehåll som ren text, ordagrant och komplett, med radbrytningar"),
});

export type CvResult = z.infer<typeof CvInfo>;

export async function POST(req: Request) {
  const denied = checkAccess(req);
  if (denied) return denied;
  if (!aiEnabled()) return Response.json({ error: "AI är inte aktiverat." }, { status: 503 });

  const body = (await req.json().catch(() => ({}))) as { pdfBase64?: string; text?: string };
  if (!body.pdfBase64 && !body.text?.trim()) return Response.json({ error: "Inget CV." }, { status: 400 });

  try {
    const res = await getClient().beta.messages.parse({
      model: MODEL,
      max_tokens: 32000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: betaZodOutputFormat(CvInfo) },
      messages: [
        {
          role: "user",
          content: [
            ...(body.pdfBase64
              ? [{ type: "document" as const, source: { type: "base64" as const, media_type: "application/pdf" as const, data: body.pdfBase64 } }]
              : [{ type: "text" as const, text: `<cv>\n${body.text}\n</cv>` }]),
            { type: "text" as const, text: "Det här är mitt CV. Läs ut uppgifterna enligt schemat." },
          ],
        },
      ],
    });
    if (res.stop_reason === "refusal" || !res.parsed_output) return Response.json({ error: "Kunde inte läsa CV:t." }, { status: 422 });
    return Response.json(res.parsed_output satisfies CvResult);
  } catch (err) {
    return aiError(err);
  }
}
