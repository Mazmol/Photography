import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { FeedbackSchema, type Feedback } from "./schema";
import { SYSTEM } from "./prompt";

export type FeedbackInput = { jpegBase64: string; details: string; note: string };
export class FeedbackError extends Error {
  constructor(message: string, readonly status = 502) { super(message); }
}

// Covers the retry too, and ends before the host's 60-second cutoff so the app can say what happened.
const TIME_LIMIT = 55_000;

/** The only place that knows which model is used. Swap the body to change it. */
export async function getFeedback({ jpegBase64, details, note }: FeedbackInput): Promise<Feedback> {
  if (!process.env.ANTHROPIC_API_KEY) throw new FeedbackError("Feedback needs an API key. Add it to .env.local and restart.", 503);
  const client = new Anthropic({ maxRetries: 1 });
  try {
    const res = await client.beta.messages.parse({
      model: "claude-opus-5-6",
      max_tokens: 16000,
      thinking: { type: "adaptive" },
      output_config: { effort: "medium", format: betaZodOutputFormat(FeedbackSchema) },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: SYSTEM,
      messages: [{
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: "image/jpeg", data: jpegBase64 } },
          { type: "text", text: `Camera details: ${details || "none in this file"}\nPhotographer's note: ${note || "none"}\n\nGive me feedback on this photo.` },
        ],
      }],
    }, { signal: AbortSignal.timeout(TIME_LIMIT) });
    if (res.stop_reason === "refusal") throw new FeedbackError("Claude declined to comment on this photo. Try another one.", 422);
    if (res.stop_reason !== "end_turn" || !res.parsed_output) throw new FeedbackError("The feedback came back incomplete. Try again.");
    return res.parsed_output;
  } catch (e) {
    if (e instanceof FeedbackError) throw e;
    console.error("feedback failed:", e instanceof Error ? e.message : e);
    if (e instanceof Anthropic.APIUserAbortError) throw new FeedbackError("Claude took too long. Try again.", 504);
    if (e instanceof Anthropic.AuthenticationError) throw new FeedbackError("The API key was rejected. Check it in .env.local.", 503);
    if (e instanceof Anthropic.PermissionDeniedError) throw new FeedbackError("This API key can't use Opus 5.6.", 503);
    if (e instanceof Anthropic.RateLimitError) throw new FeedbackError("Too many requests right now. Wait a minute and try again.", 429);
    if (e instanceof Anthropic.APIConnectionError) throw new FeedbackError("Couldn't reach Claude. Check your connection and try again.");
    if (e instanceof Anthropic.BadRequestError) throw new FeedbackError(/credit/i.test(e.message) ? "Your API account is out of credit." : "Claude couldn't read this request.", 502);
    throw new FeedbackError("Something went wrong getting feedback. Try again.");
  }
}
