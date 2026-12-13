import "server-only";
import Anthropic from "@anthropic-ai/sdk";

export const MODEL = "claude-opus-5-5";

// NTHROPIC_API_KEY godtas också, eftersom variabeln råkade få det namnet i Vercel.
const apiKey = () => process.env.ANTHROPIC_API_KEY || process.env.NTHROPIC_API_KEY;

export const aiEnabled = () => Boolean(apiKey());

let client: Anthropic | null = null;
export function getClient() {
  if (!client) client = new Anthropic({ apiKey: apiKey() });
  return client;
}

/**
 * Enkel åtkomstspärr tills appen har inloggning: om JOBHUNT_ACCESS_KEY är satt
 * i Vercel måste anrop skicka samma värde, så att ingen annan kan använda din API-nyckel.
 */
export function checkAccess(req: Request): Response | null {
  const key = process.env.JOBHUNT_ACCESS_KEY;
  if (!key) return null;
  if (req.headers.get("x-jobhunt-key") === key) return null;
  return Response.json({ error: "Fel eller saknad åtkomstnyckel. Ange den under Inställningar." }, { status: 401 });
}

type ParseParams = Parameters<Anthropic["beta"]["messages"]["parse"]>[0];

/**
 * Anropar Claude med strukturerat svar och server-side reservmodell (fallbacks).
 * Avvisas anropet med 400 (t.ex. om kontot inte har tillgång till reservfunktionen)
 * görs ett nytt försök utan den.
 */
export async function parseWithFallback<P extends ParseParams>(params: P) {
  const client = getClient();
  try {
    return await client.beta.messages.parse({
      ...params,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
    });
  } catch (err) {
    if (!(err instanceof Anthropic.BadRequestError)) throw err;
    console.warn("Försöker igen utan fallbacks:", err.message);
    return await client.beta.messages.parse(params);
  }
}

export function aiError(err: unknown): Response {
  if (err instanceof Anthropic.AuthenticationError)
    return Response.json({ error: "API-nyckeln fungerar inte. Kontrollera ANTHROPIC_API_KEY i Vercel." }, { status: 500 });
  if (err instanceof Anthropic.RateLimitError)
    return Response.json({ error: "För många anrop just nu, försök igen om en stund." }, { status: 429 });
  if (err instanceof Anthropic.APIError) {
    console.error(err);
    // Visa API:ts egen förklaring, t.ex. "Your credit balance is too low…".
    const detail = (err.error as { error?: { message?: string } } | undefined)?.error?.message ?? err.message;
    return Response.json({ error: `AI-tjänsten svarade med fel ${err.status}: ${detail}` }, { status: 502 });
  }
  console.error(err);
  return Response.json({ error: "Något gick fel." }, { status: 500 });
}

const PRIVATE_HOST = /^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.|\[?::1\]?$|.*\.internal$|.*\.local$)/i;

/** Hämtar en publik webbsida som text. Returnerar null om det inte går. */
export async function fetchPageText(url: string): Promise<string | null> {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (!/^https?:$/.test(u.protocol) || PRIVATE_HOST.test(u.hostname)) return null;
  try {
    const res = await fetch(u, {
      headers: { "user-agent": "Mozilla/5.0 (jobhunt)", "accept-language": "sv,en;q=0.8" },
      redirect: "follow",
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return null;
    const html = (await res.text()).slice(0, 1_500_000);
    const text = html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<(br|\/p|\/div|\/li|\/h\d)[^>]*>/gi, "\n")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&#39;|&apos;/g, "'")
      .replace(/&quot;/g, '"')
      .replace(/[ \t]+/g, " ")
      .replace(/\n\s*\n+/g, "\n\n")
      .trim();
    // Inloggningssidor och tomma skal ger väldigt lite text.
    return text.length > 400 ? text.slice(0, 60000) : null;
  } catch {
    return null;
  }
}
