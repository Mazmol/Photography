import exifr from "exifr";

export type Style = "border" | "black" | "white";
export type Details = { camera: string; settings: string; extra: string; found: boolean };
export const FALLBACK_CAMERA = "iPhone 17 Pro";

const tenth = (n: number) => String(Math.round(n * 10) / 10);
const pos = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n > 0;

export function describe(x: Record<string, unknown>): Details {
  const camera = typeof x.Model === "string" ? x.Model.trim().replace(/^ILCE-/, "Sony A") : "";
  const parts: string[] = [];
  const iso = Array.isArray(x.ISO) ? x.ISO[0] : x.ISO;
  if (pos(x.FocalLengthIn35mmFormat)) parts.push(`${Math.round(x.FocalLengthIn35mmFormat)}mm`);
  if (pos(x.FNumber)) parts.push(`f/${tenth(x.FNumber)}`);
  if (pos(x.ExposureTime)) {
    const inv = 1 / x.ExposureTime;
    // Very fast phone speeds look fussy: 1/21277 becomes 1/21000.
    parts.push(x.ExposureTime >= 0.3 ? `${tenth(x.ExposureTime)}s` : `1/${inv >= 10000 ? Math.round(inv / 1000) * 1000 : Math.round(inv)}`);
  }
  if (pos(iso)) parts.push(`ISO ${iso}`);
  const ev = x.ExposureCompensation;
  return {
    camera: camera || (parts.length ? "" : FALLBACK_CAMERA),
    settings: parts.join("   "),
    extra: typeof ev === "number" && Math.abs(ev) >= 0.1 ? `exposure compensation ${tenth(ev)} ev` : "",
    found: !!camera || parts.length > 0,
  };
}

export async function readDetails(file: File) {
  // GPS is deliberately never read.
  const x = await exifr.parse(file, {
    pick: ["Model", "FocalLengthIn35mmFormat", "FNumber", "ExposureTime", "ISO", "ExposureCompensation"],
  }).catch(() => null);
  return describe(x ?? {});
}

export function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((ok, fail) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => fail(new Error(/\.(arw|raw|dng|cr3|nef)$/i.test(file.name)
      ? "That's a RAW file. Export it as a JPEG with its metadata, then pick that."
      : /\.hei[cf]$/i.test(file.name)
        ? "This browser can't open HEIC photos. Use Safari, or export a JPEG."
        : "This browser can't open that file. Try a JPEG."));
    img.src = URL.createObjectURL(file);
  });
}

export type Layout = { x: number; y: number; w: number; h: number; height: number; labelX: number; labelW: number; labelY: number; trimmed: number };

/** Same measurements as the White Border shortcut. */
export function layout(ratio: number, style: Style): Layout {
  if (style === "border") {
    let w: number, h: number, y: number;
    if (ratio >= 1) { w = 1000; h = Math.round(1000 / ratio); y = Math.round((1440 - h) / 2); }
    else if (ratio >= 0.76) { w = 920; h = Math.round(920 / ratio); y = 80; }
    else { h = 1210; w = Math.round(1210 * ratio); y = 80; }
    const x = Math.round((1080 - w) / 2);
    return { x, y, w, h, height: 1440, labelX: x, labelW: w, labelY: y + h + 58, trimmed: 0 };
  }
  const full = Math.round(1080 / ratio), h = Math.min(full, 1330);
  return { x: 0, y: 0, w: 1080, h, height: h + 110, labelX: 40, labelW: 1000, labelY: h + 55, trimmed: 1 - h / full };
}

export type Source = { image: CanvasImageSource; w: number; h: number };
export const full = (img: HTMLImageElement): Source => ({ image: img, w: img.naturalWidth, h: img.naturalHeight });
/** A light copy, so the three small previews don't each shrink a 24 MP photo. */
export function small(img: HTMLImageElement): Source {
  const s = Math.min(1, 480 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement("canvas");
  c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
  const x = c.getContext("2d", { colorSpace: "display-p3" })!;
  x.imageSmoothingQuality = "high"; x.drawImage(img, 0, 0, c.width, c.height);
  return { image: c, w: c.width, h: c.height };
}

export function drawFrame(canvas: HTMLCanvasElement, src: Source, style: Style, camera: string, settings: string) {
  const l = layout(src.w / src.h, style);
  canvas.width = 1080; canvas.height = l.height;
  const c = canvas.getContext("2d", { colorSpace: "display-p3" })!; // keeps iPhone wide colour
  const dark = style === "black";
  c.fillStyle = dark ? "#000" : "#fff";
  c.fillRect(0, 0, 1080, l.height);
  c.imageSmoothingQuality = "high";
  const sh = src.h * (1 - l.trimmed);
  c.drawImage(src.image, 0, (src.h - sh) / 2, src.w, sh, l.x, l.y, l.w, l.h);
  c.textBaseline = "middle";
  const font = (weight: number, size: number) => `${weight} ${size}px -apple-system, "Helvetica Neue", Arial, sans-serif`;
  let size = 28;
  const widths = () => { c.font = font(600, size); const a = c.measureText(camera).width; c.font = font(400, size); return a + c.measureText(settings).width; };
  while (size > 16 && widths() + 28 > l.labelW) size--; // very narrow photos
  c.textAlign = "left"; c.font = font(600, size); c.fillStyle = dark ? "#f2f2f2" : "#121212";
  c.fillText(camera, l.labelX, l.labelY);
  c.textAlign = "right"; c.font = font(400, size); c.fillStyle = dark ? "#9e9e9e" : "#666";
  c.fillText(settings, l.labelX + l.labelW, l.labelY);
}

export const toJpeg = (canvas: HTMLCanvasElement, quality: number) =>
  new Promise<Blob>((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error("Couldn't make the image."))), "image/jpeg", quality));

/** Smaller copy for feedback. Redrawing it also strips all metadata, location included. */
export async function forFeedback(img: HTMLImageElement) {
  const s = Math.min(1, 2000 / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.naturalWidth * s); canvas.height = Math.round(img.naturalHeight * s);
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#fff"; c.fillRect(0, 0, canvas.width, canvas.height);
  c.imageSmoothingQuality = "high"; c.drawImage(img, 0, 0, canvas.width, canvas.height);
  for (const q of [0.88, 0.75, 0.6]) {
    const url = canvas.toDataURL("image/jpeg", q), data = url.slice(url.indexOf(",") + 1);
    if (data.length < 3_900_000) return data;
  }
  throw new Error("That photo is too large to send.");
}
