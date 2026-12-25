"use client";
import { useRef, useState } from "react";
import type { SitePhoto } from "../lib/site";
import Shell from "./shell";
import Showcase from "./showcase";

// Follows the sign-in card on mahir.photos.
export default function Login({ recent }: { recent: SitePhoto[] }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const field = useRef<HTMLInputElement>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true); setError("");
    const passcode = field.current?.value;
    const r = await fetch("/api/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ passcode }) }).catch(() => null);
    if (r?.ok) return location.reload();
    setError((await r?.json().catch(() => null))?.error ?? "Couldn't sign in. Check your connection and try again.");
    setBusy(false);
    field.current?.focus(); field.current?.select();
  }

  return (
    <Shell><main className={recent.length ? "cover welcome" : "cover"}>
      <Showcase photos={recent} />
      {/* method=post keeps the passcode out of the address if scripts fail to load */}
      <form className="card" method="post" onSubmit={submit}>
        <h1>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
            <rect x="4" y="10.5" width="16" height="10.5" rx="2" /><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5" />
          </svg>
          Sign In
        </h1>
        <label htmlFor="passcode">Passcode</label>
        <div className="secret">
          <input ref={field} id="passcode" name="passcode" type={show ? "text" : "password"} autoComplete="current-password"
            autoCapitalize="none" autoCorrect="off" spellCheck={false} autoFocus required
            aria-invalid={!!error} aria-describedby="passcode-error" onChange={() => error && setError("")} />
          <button type="button" aria-pressed={show} aria-label="Show passcode" onClick={() => { setShow(!show); field.current?.focus(); }}>{show ? "Hide" : "Show"}</button>
        </div>
        <p id="passcode-error" role="alert" className="error">{error}</p>
        <button className="primary" disabled={busy}>{busy ? "Signing in…" : "Sign In"}</button>
      </form>
    </main></Shell>
  );
}
