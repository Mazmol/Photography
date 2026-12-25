"use client";
import { useEffect, useState, type ReactNode } from "react";

// The header and footer follow mahir.photos, so the two feel like one site.
const SITE = "https://mahir.photos";
const NAME = "Mahir's Photography";

const THEMES = [
  { id: "system", name: "System", icon: <><rect x="3" y="4" width="18" height="12" rx="1.5" /><path d="M12 16v4M8 20h8" /></> },
  { id: "light", name: "Light mode", icon: <><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3 7 7M17 17l1.7 1.7M18.7 5.3 17 7M7 17l-1.7 1.7" /></> },
  { id: "dark", name: "Dark mode", icon: <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z" /> },
];
const Icon = ({ children }: { children: ReactNode }) =>
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>;

function Theme() {
  const [theme, setTheme] = useState("");
  useEffect(() => setTheme(document.documentElement.dataset.theme ?? "system"), []);
  function choose(id: string) {
    setTheme(id);
    if (id === "system") delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = id;
    document.cookie = `theme=${id}; path=/; max-age=31536000; samesite=lax`;
  }
  return (
    <div className="switch" role="group" aria-label="Theme">
      {THEMES.map((t) => <button key={t.id} aria-label={t.name} title={t.name} aria-pressed={theme === t.id} onClick={() => choose(t.id)}><Icon>{t.icon}</Icon></button>)}
    </div>
  );
}

export default function Shell({ children, onNew, signedIn }: { children: ReactNode; onNew?: () => void; signedIn?: boolean }) {
  async function signOut() {
    await fetch("/api/login", { method: "DELETE" }).catch(() => null);
    location.reload();
  }
  return (
    <div className="shell">
      <header>
        <div><a href={SITE}>{NAME}</a><p>Studio</p></div>
        {onNew && <button onClick={onNew}>
          <Icon><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="M12 9v6M9 12h6" /></Icon>New photo
        </button>}
      </header>
      {children}
      <footer>
        {signedIn ? <button onClick={signOut}>Sign out</button> : <a href={SITE}>mahir.photos</a>}
        <Theme />
      </footer>
    </div>
  );
}
