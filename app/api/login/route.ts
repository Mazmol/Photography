import { endSession, passcodeMatches, passcodeReady, startSession } from "../../../lib/auth";
import { quarterHour, spent, take } from "../../../lib/limits";

export async function POST(req: Request) {
  if (!passcodeReady()) return Response.json({ error: "Sign-in isn't set up yet. STUDIO_PASSCODE is missing or too short." }, { status: 503 });
  const body = await req.json().catch(() => null);
  // Checked after the body arrives, with no await before take(), so a burst of requests can't all slip under the limit.
  if (spent("login", quarterHour(), 10)) return Response.json({ error: "Too many tries. Wait 15 minutes." }, { status: 429 });
  if (typeof body?.passcode !== "string" || !passcodeMatches(body.passcode)) {
    take("login", quarterHour(), 10);
    return Response.json({ error: "That passcode isn't right." }, { status: 401 });
  }
  await startSession();
  return Response.json({ ok: true });
}

export async function DELETE() {
  await endSession();
  return Response.json({ ok: true });
}
