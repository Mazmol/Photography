"use client";
import { useEffect, useRef, useState } from "react";
import type { SitePhoto } from "../lib/site";

const SECONDS = 6;

/** Recent public photos from mahir.photos, one at a time. */
export default function Showcase({ photos }: { photos: SitePhoto[] }) {
  const [at, setAt] = useState(0);
  const [failed, setFailed] = useState<Set<string>>(new Set());
  const images = useRef(new Map<string, HTMLImageElement>());
  const list = photos.filter((p) => !failed.has(p.id));
  const now = at % Math.max(1, list.length);
  const next = (now + 1) % Math.max(1, list.length);

  useEffect(() => {
    // Stays on one photo for anyone who has asked their device for less motion.
    if (list.length < 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Waits for the next photo to finish loading, so it never fades to an empty space.
    const t = setInterval(() => { if (images.current.get(list[next].id)?.complete) setAt(next); }, SECONDS * 1000);
    return () => clearInterval(t);
  }, [next, list.length]);

  if (!list.length) return null;
  return (
    <figure className="showcase">
      <div>
        {list.map((p, i) => (i <= next || i === now) && (
          <img key={p.id} ref={(el) => { if (el) images.current.set(p.id, el); else images.current.delete(p.id); }}
            src={p.large} srcSet={`${p.medium} 640w, ${p.large} 1200w`} sizes="(min-width: 900px) 700px, 100vw"
            className={i === now ? "on" : ""} alt={i === now ? p.title || "Recent photo" : ""} aria-hidden={i !== now}
            onError={() => setFailed((f) => new Set(f).add(p.id))} />
        ))}
      </div>
      <figcaption>{list[now].title}</figcaption>
    </figure>
  );
}
