import { Analytics } from "@vercel/analytics/next";
import type { Metadata } from "next";
import { IBM_Plex_Mono, Open_Sans } from "next/font/google";

import { Footer } from "@/components/site/footer";
import { Header } from "@/components/site/header";
import { RevealObserver } from "@/components/ui/reveal-observer";
import { getSiteSettings } from "@/lib/content";
import { siteSettings as fallbackSettings } from "@/lib/seed-content";
import { SITE_URL } from "@/lib/site-url";

import "./globals.css";

/** Open Sans carries everything: body copy and display. One face, two weights. */
const openSans = Open_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-open-sans",
  display: "swap",
});

/** Monospace carries the annotation/label register on the Summit page. */
const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-plex-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${fallbackSettings.title}: ${fallbackSettings.tagline}`,
    template: `%s: ${fallbackSettings.title}`,
  },
  description: fallbackSettings.description,
  openGraph: {
    type: "website",
    locale: "en_SG",
    siteName: fallbackSettings.title,
    title: `${fallbackSettings.title}: ${fallbackSettings.tagline}`,
    description: fallbackSettings.description,
  },
  twitter: { card: "summary_large_image" },
  robots: { index: true, follow: true },
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const settings = await getSiteSettings();

  return (
    <html lang="en-SG" className={`${openSans.variable} ${plexMono.variable}`}>
      <body className="flex min-h-dvh flex-col">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-100 focus:rounded-full focus:bg-purple focus:px-5 focus:py-3 focus:text-sm focus:text-canvas"
        >
          Skip to content
        </a>
        <Header navigation={settings.navigation} />
        <main id="main" className="flex-1">
          {children}
        </main>
        <Footer settings={settings} />
        <RevealObserver />
        <Analytics />
      </body>
    </html>
  );
}
