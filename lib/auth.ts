import { createHmac, timingSafeEqual, createHash } from "node:crypto";
import { cookies } from "next/headers";

export const COOKIE = "studio";
const DAYS = 30;

function secret() {
  const s = process.env.STUDIO_SECRET;
  if (!s || s.length < 32) throw new Error("STUDIO_SECRET must be set (32+ characters)");
  // Changing the passcode signs every device out.
  return `${s}:${process.env.STUDIO_PASSCODE ?? ""}`;
}

const same = (a: string, b: string) => {
  const h = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(h(a), h(b));
};
const sign = (expiry: string) => createHmac("sha256", secret()).update(expiry).digest("hex");

// Online, each hosted copy counts wrong tries separately, so the passcode itself must be too long to guess.
const MIN_LENGTH = process.env.VERCEL ? 16 : 6;
export const passcodeReady = () => (process.env.STUDIO_PASSCODE ?? "").length >= MIN_LENGTH;

export function passcodeMatches(given: string) {
  return passcodeReady() && same(given, process.env.STUDIO_PASSCODE ?? "");
}

export async function startSession() {
  const maxAge = DAYS * 86400;
  const expiry = String(Date.now() + maxAge * 1000);
  (await cookies()).set(COOKIE, `${expiry}.${sign(expiry)}`, {
    httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", path: "/", maxAge,
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

export async function signedIn() {
  const [expiry, sig] = ((await cookies()).get(COOKIE)?.value ?? "").split(".");
  return !!expiry && !!sig && same(sig, sign(expiry)) && Number(expiry) > Date.now();
}
