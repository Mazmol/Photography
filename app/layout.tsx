import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono } from "next/font/google";
import { cookies } from "next/headers";
import "./globals.css";

const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--mono" });
export const metadata: Metadata = { title: "Photo studio", robots: { index: false, follow: false }, appleWebApp: { capable: true, title: "Studio" } };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export default async function Layout({ children }: { children: React.ReactNode }) {
  const theme = (await cookies()).get("theme")?.value;
  return (
    <html lang="en-GB" className={mono.variable} data-theme={theme === "light" || theme === "dark" ? theme : undefined}>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
