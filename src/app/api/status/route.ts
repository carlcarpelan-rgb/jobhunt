import { aiEnabled } from "@/lib/server/ai";

export async function GET() {
  return Response.json({ ai: aiEnabled(), accessKeyRequired: Boolean(process.env.JOBHUNT_ACCESS_KEY) });
}
