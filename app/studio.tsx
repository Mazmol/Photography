"use client";
import { useEffect, useRef, useState } from "react";
import { drawFrame, forFeedback, full, layout, loadImage, readDetails, small, toJpeg, type Details, type Source, type Style } from "../lib/photo";
import Shell from "./shell";
import type { Feedback } from "../lib/schema";

const STYLES: { id: Style; name: string }[] = [
  { id: "border", name: "White border" }, { id: "black", name: "Black strip" }, { id: "white", name: "White strip" },
];
const signed = (n: number) => (n > 0 ? `+${n}` : String(n).replace("-", "−"));

function Copy({ text, className = "" }: { text: string; className?: string }) {
  const [done, setDone] = useState(false);
  async function copy() {
    try { await navigator.clipboard.writeText(text); }
    catch { // clipboard needs https; this covers testing over the home network
      const t = document.createElement("textarea");
      t.value = text; document.body.append(t); t.select(); document.execCommand("copy"); t.remove();
    }
    setDone(true); setTimeout(() => setDone(false), 1500);
  }
  return <button className={`copy ${className}`} onClick={copy}><span>{text}</span><small aria-live="polite">{done ? "Copied" : "Copy"}</small></button>;
}

/** Drawn like the sliders in the iPhone Photos editor: zero in the middle, the suggested range lit. */
function Edit({ edit }: { edit: Feedback["edits"][number] }) {
  const lo = Math.max(-100, Math.min(edit.from, edit.to)), hi = Math.min(100, Math.max(edit.from, edit.to));
  // Suggestions are usually small, so the track shows -50 to 50 unless one goes further.
  const span = Math.max(Math.abs(lo), Math.abs(hi)) > 50 ? 100 : 50;
  const at = (n: number) => 50 + (n / span) * 50;
  return (
    <li>
      <div className="edit"><strong>{edit.slider}</strong><b>{edit.from === edit.to ? signed(edit.from) : `${signed(edit.from)} to ${signed(edit.to)}`}</b></div>
      <div className="track" aria-hidden="true"><i style={{ left: `${at(lo)}%`, width: `max(4px, ${at(hi) - at(lo)}%)` }} /></div>
      <p>{edit.why}</p>
    </li>
  );
}

function Thumb({ source, details, style }: { source: Source; details: Details; style: Style }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { if (ref.current) drawFrame(ref.current, source, style, details.camera, details.settings); }, [source, details, style]);
  return <canvas ref={ref} aria-hidden="true" />;
}

type Photo = { img: HTMLImageElement; source: Source; thumb: Source; details: Details };

export default function Studio() {
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [camera, setCamera] = useState("");
  const [settings, setSettings] = useState("");
  const [style, setStyle] = useState<Style>("border");
  const [note, setNote] = useState("");
  const [preview, setPreview] = useState<{ url: string; blob: Blob } | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [over, setOver] = useState(false);
  const latest = useRef(0);
  const picker = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController | null>(null);
  const notes = useRef<HTMLElement>(null);
  const hold = useRef<HTMLDialogElement>(null);

  async function open(file?: File) {
    if (!file) return;
    const turn = ++latest.current;
    setError("");
    try {
      const [img, details] = await Promise.all([loadImage(file), readDetails(file)]);
      if (turn !== latest.current) { URL.revokeObjectURL(img.src); return; }
      request.current?.abort(); setBusy(false);
      if (photo) URL.revokeObjectURL(photo.img.src);
      setPhoto({ img, source: full(img), thumb: small(img), details });
      setCamera(details.camera); setSettings(details.settings); setFeedback(null); setNote("");
      scrollTo({ top: 0 });
    } catch (e) { setError((e as Error).message); }
  }

  useEffect(() => {
    if (!photo) return;
    let live = true;
    const canvas = document.createElement("canvas");
    drawFrame(canvas, photo.source, style, camera, settings);
    toJpeg(canvas, 0.95).then((blob) => { if (live) setPreview({ url: URL.createObjectURL(blob), blob }); }, (e) => setError(e.message));
    return () => { live = false; };
  }, [photo, style, camera, settings]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview.url); }, [preview]);

  const reveal = () => requestAnimationFrame(() => {
    const el = notes.current; // On a computer the notes are already in view beside the photo.
    if (el && el.getBoundingClientRect().top > innerHeight * 0.5)
      el.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  });

  useEffect(() => { if (feedback) reveal(); }, [feedback]);

  async function ask() {
    if (!photo) return;
    const { img, details } = photo;
    const ctl = (request.current = new AbortController());
    setBusy(true); setError(""); reveal();
    try {
      const known = details.found ? [details.camera, details.settings, details.extra].filter(Boolean).join(", ") : "none in this file";
      const r = await fetch("/api/feedback", {
        method: "POST", signal: ctl.signal, headers: { "content-type": "application/json" },
        body: JSON.stringify({ image: await forFeedback(img), details: `${known}; size ${img.naturalWidth}x${img.naturalHeight}`, note }),
      });
      const body = await r.json().catch(() => null);
      if (r.status === 401) return location.reload();
      if (!r.ok || !body) throw new Error(body?.error ?? "Couldn't get feedback. Try again.");
      setFeedback(body);
    } catch (e) {
      if (!ctl.signal.aborted) setError(e instanceof TypeError ? "Couldn't reach the studio. Check your connection." : (e as Error).message);
    } finally { if (request.current === ctl) setBusy(false); }
  }

  async function save() {
    if (!preview) return;
    const file = new File([preview.blob], "White Border.jpg", { type: "image/jpeg" });
    if (matchMedia("(pointer: coarse)").matches) {
      if (navigator.canShare?.({ files: [file] })) {
        try { await navigator.share({ files: [file] }); } catch { /* closed the sheet */ }
      } else hold.current?.showModal(); // sharing needs https, so on home Wi-Fi: press and hold
      return;
    }
    const a = document.createElement("a");
    a.href = preview.url; a.download = file.name; a.click();
  }

  const input = <input ref={picker} id="photo" type="file" accept="image/*" className="hidden" aria-label="Pick a photo" tabIndex={-1}
    onChange={(e) => { open(e.target.files?.[0]); e.target.value = ""; }} />;
  const drop = {
    onDragOver: (e: React.DragEvent) => { e.preventDefault(); setOver(true); },
    onDragLeave: () => setOver(false),
    onDrop: (e: React.DragEvent) => { e.preventDefault(); setOver(false); open(e.dataTransfer.files[0]); },
  };

  if (!photo) return (
    <Shell signedIn><main className="cover" {...drop}>
      {input}
      <div className={over ? "start over" : "start"}>
        <button className="primary" onClick={() => picker.current?.click()}>Pick a photo</button>
        <p className="drop">or drop one here</p>
        <p role="alert" className="error">{error}</p>
      </div>
    </main></Shell>
  );

  const { details, source, thumb } = photo;
  const trimmed = Math.round(layout(source.w / source.h, style).trimmed * 100);
  const pick = feedback?.frame.style;
  return (
    <Shell signedIn onNew={() => picker.current?.click()}><main className="studio" {...drop}>
      {input}
      <section className={over ? "stage over" : "stage"} aria-label="Preview">
        {preview && <img src={preview.url} alt="Your photo in its frame" />}
      </section>

      <div className="side">
        <section className="frames" role="group" aria-label="Frame">
          {STYLES.map((s) => (
            <button key={s.id} aria-pressed={style === s.id} onClick={() => setStyle(s.id)}>
              <span className="mini"><Thumb source={thumb} details={details} style={s.id} /></span>
              <span>{s.name}</span>
              {pick === s.id && <em>Suggested</em>}
            </button>
          ))}
        </section>
        {trimmed >= 3 && <p className="hint">Trims {trimmed}% of the height, keeping the middle.</p>}

        <details className="text">
          <summary><span>{[camera, settings.replace(/\s{2,}/g, "  ")].filter(Boolean).join("  ·  ") || "No caption"}</span><u>Edit</u></summary>
          <div className="fields">
            <div><label htmlFor="camera">Camera</label><input id="camera" value={camera} onChange={(e) => setCamera(e.target.value)} /></div>
            <div><label htmlFor="settings">Settings</label><input id="settings" value={settings} onChange={(e) => setSettings(e.target.value)} /></div>
          </div>
        </details>
        {!details.found && <p className="hint">This file has no camera details, so the frame shows your phone&rsquo;s name.</p>}

        <section ref={notes} className="notes" aria-label="Feedback" aria-busy={busy}>
          {busy ? (
            <div className="looking" role="status"><h2>Looking at your photo…</h2><i /><i /><i /></div>
          ) : feedback ? (
            <article>
              <h2>{feedback.verdict}</h2>
              <p>{feedback.what_works}</p>
              {feedback.watch_out && <p className="watch"><strong>Before you post</strong>{feedback.watch_out}</p>}
              <h3>Edits</h3>
              {feedback.edits.length ? <ul>{feedback.edits.map((e, i) => <Edit key={i} edit={e} />)}</ul> : <p>None. Leave it as it is.</p>}
              <h3>{feedback.crop.needed ? "Crop it" : "Don’t crop it"}</h3>
              <p>{feedback.crop.advice}</p>
              <h3>{STYLES.find((s) => s.id === pick)!.name} suits it best</h3>
              <p>{feedback.frame.why}</p>
              <h3>In your grid</h3>
              <p>{feedback.grid}</p>
              <h3>Titles</h3>
              {feedback.titles.map((t, i) => <Copy key={i} text={t} className="title" />)}
              <h3>Caption</h3>
              <Copy text={feedback.caption} />
            </article>
          ) : null}
          {!busy && (
            <div className="where">
              <label htmlFor="note">Where was this? <span>Optional, helps with titles</span></label>
              <input id="note" value={note} maxLength={300} placeholder="Lake Como, early morning" onChange={(e) => setNote(e.target.value)} />
              {feedback && <button onClick={ask}>Ask again</button>}
            </div>
          )}
        </section>

        <div className="bar">
          <p role="alert" className="error">{error}</p>
          <button className={feedback ? "primary" : ""} onClick={save}>Save</button>
          {!feedback && <button className="primary" onClick={ask} disabled={busy}>{busy ? "Looking…" : "Get feedback"}</button>}
        </div>
      </div>

      <dialog ref={hold} onClick={(e) => { if (e.target === hold.current) hold.current?.close(); }} aria-label="Save your photo">
        <p>Press and hold the picture, then tap <strong>Save to Photos</strong>.</p>
        {preview && <img src={preview.url} alt="Your framed photo" />}
        <button className="primary" onClick={() => hold.current?.close()}>Done</button>
      </dialog>
    </main></Shell>
  );
}
