import { z } from "zod";

export const SLIDERS = ["Exposure", "Brilliance", "Highlights", "Shadows", "Contrast", "Brightness", "Black Point",
  "Saturation", "Vibrance", "Warmth", "Tint", "Sharpness", "Definition", "Noise Reduction", "Vignette"] as const;

export const FeedbackSchema = z.object({
  verdict: z.string().describe("The answer first, one short sentence. e.g. 'This one is spot on. I'd post it as it is.'"),
  what_works: z.string().describe("One or two sentences on why the photo works, naming things in it."),
  edits: z.array(z.object({
    slider: z.enum(SLIDERS),
    from: z.number().int().describe("Low end of the amount, -100 to 100"),
    to: z.number().int().describe("High end of the amount, -100 to 100"),
    why: z.string().describe("One sentence: what it fixes, and where to stop."),
  })).describe("0 to 3 edits, most useful first. Empty if it needs none."),
  crop: z.object({
    needed: z.boolean(),
    advice: z.string().describe("If needed: exactly what to trim and which ratio. If not: one sentence on why the shape works."),
  }),
  frame: z.object({
    style: z.enum(["border", "black", "white"]),
    why: z.string().describe("One sentence about this photo, not frames in general."),
  }),
  watch_out: z.string().nullable().describe("One thing to know before posting, or null."),
  grid: z.string().describe("One sentence on where it fits in a video, photo, photo row."),
  titles: z.array(z.string()).describe("Exactly 3 titles, 2 to 4 words each."),
  caption: z.string().describe("Short Instagram caption."),
});
export type Feedback = z.infer<typeof FeedbackSchema>;
