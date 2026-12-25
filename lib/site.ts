import "server-only";
import { z } from "zod";

// The public feed from mahir.photos (NEXT_PUBLIC_SITE_FEEDS). No sign-in needed; hidden photos aren't in it.
const FEED = "https://mahir.photos/feed.json";

const media = z.object({ url: z.url({ protocol: /^https$/ }) });
const Feed = z.object({
  photos: z.array(z.object({
    id: z.string(), title: z.string().nullish(),
    src: z.object({ medium: media, large: media }),
  })),
});

export type SitePhoto = { id: string; title: string; medium: string; large: string };

/** Newest first. Empty if the site can't be reached, so sign-in still works. */
export async function recentPhotos(count = 12): Promise<SitePhoto[]> {
  try {
    const r = await fetch(FEED, { next: { revalidate: 300 }, signal: AbortSignal.timeout(4000) });
    if (!r.ok) throw new Error(`feed returned ${r.status}`);
    return Feed.parse(await r.json()).photos.slice(0, count).map((p) => ({
      id: p.id, title: p.title ?? "", medium: p.src.medium.url, large: p.src.large.url,
    }));
  } catch (e) {
    console.error("recent photos unavailable:", e instanceof Error ? e.message : e);
    return [];
  }
}
