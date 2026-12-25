import { signedIn } from "../../../lib/auth";
import { FeedbackError, getFeedback } from "../../../lib/feedback";
import { take, today } from "../../../lib/limits";

export const maxDuration = 60; // the most Vercel's free plan allows
const MAX = 4_000_000; // stays under Vercel's 4.5 MB request limit

export async function POST(req: Request) {
  if (!(await signedIn())) return Response.json({ error: "Sign in again." }, { status: 401 });
  if (Number(req.headers.get("content-length") ?? 0) > MAX + 5000) return Response.json({ error: "That photo is too large." }, { status: 413 });
  const b = await req.json().catch(() => null);
  if (typeof b?.image !== "string" || b.image.length > MAX || !b.image.startsWith("/9j/") || !/^[A-Za-z0-9+/]+=*$/.test(b.image))
    return Response.json({ error: "That isn't a photo I can read." }, { status: 400 });
  if (!take("feedback", today(), Number(process.env.DAILY_LIMIT) || 40))
    return Response.json({ error: "You've reached today's feedback limit." }, { status: 429 });
  try {
    const text = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n) : "");
    return Response.json(await getFeedback({ jpegBase64: b.image, details: text(b.details, 200), note: text(b.note, 300) }));
  } catch (e) {
    if (e instanceof FeedbackError) return Response.json({ error: e.message }, { status: e.status });
    throw e;
  }
}
