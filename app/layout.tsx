import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { preload } from "react-dom";
import { Plus_Jakarta_Sans, JetBrains_Mono, Instrument_Serif } from "next/font/google";
import SmoothScroll from "../components/SmoothScroll";
import CursorReticle from "../components/CursorReticle";
import MemProbe from "../components/MemProbe";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import "./globals.css";
import "./evolution.css";

// Absolute-URL base for canonical links, OG/Twitter images, and the sitemap.
// Env var wins on Vercel previews; falls back to the placeholder domain.
// Replace the fallback once the real production domain is confirmed.
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://premchalase.example";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-jakarta",
  // 300 was loaded but never referenced anywhere in globals.css or TSX
  weight: ["400", "500", "600", "700", "800"],
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-jetbrains",
  weight: ["400", "500", "600"],
});

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-instrument",
  weight: "400",
  style: ["normal", "italic"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  alternates: { canonical: "/" },
  title: "PREM CHALASE — Software Developer",
  description:
    "Prem Chalase's developer portfolio: full-stack software development, digital marketing, AI-assisted engineering, and real-world digital products.",
  keywords: [
    "Prem Chalase",
    "software developer",
    "AI-assisted development",
    "full stack developer",
    "React developer",
    "Next.js portfolio",
    "digital marketing",
    "SEO",
    "web developer",
    "mobile development",
    "digital products",
  ],
  openGraph: {
    title: "PREM CHALASE — Software Developer",
    description:
      "Full-stack software development, digital marketing, AI-assisted engineering, and real-world digital products.",
    type: "website",
    url: "/",
    siteName: "PREM CHALASE",
  },
  twitter: {
    card: "summary_large_image",
    title: "PREM CHALASE — Software Developer",
    description:
      "Full-stack software development, digital marketing, AI-assisted engineering, and real-world digital products.",
  },
};

export const viewport: Viewport = {
  themeColor: "#101827",
  colorScheme: "dark",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Kick off hero-critical asset fetches from the initial HTML instead of
  // waiting for client JS to evaluate useGLTF.preload — parallel with the
  // JS download, shortens the preloader's wall time on cold loads.
  preload("/assets/hardware_laptop.glb", { as: "fetch", crossOrigin: "anonymous" });
  // crossOrigin must match THREE's loaders (anonymous) or the preloaded
  // response has a different credentials mode and the texture downloads twice.
  preload("/assets/textures/Mac Keyboard.jpg", {
    as: "image",
    crossOrigin: "anonymous",
  });

  return (
    <html
      lang="en"
      className={`${plusJakartaSans.variable} ${jetbrainsMono.variable} ${instrumentSerif.variable}`}
    >
      <body>
        <Script id="scroll-restoration" strategy="beforeInteractive">
          {`history.scrollRestoration = "manual";
if (!location.hash) window.scrollTo(0, 0);`}
        </Script>
        {/* Film-grain noise overlay — fixed, pointer-events-none, adds physical texture */}
        <div className="grain-overlay" aria-hidden="true" />
        {/* Person structured data for name-search rich results */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "Person",
              name: "Prem Chalase",
              url: SITE_URL,
              jobTitle: "Software Developer",
              worksFor: {
                "@type": "Organization",
                name: "Saktiware Technology",
              },
              sameAs: [
                "https://www.linkedin.com/in/prem-chalase-21a572392/",
                "https://github.com/premchalase3-byte",
              ],
              alumniOf: {
                "@type": "CollegeOrUniversity",
                name: "KLE Society's P.C. Jabin Science College, Hubli",
              },
            }),
          }}
        />
        <SmoothScroll>{children}</SmoothScroll>
        {/* Detection-reticle cursor — body-level sibling so position:fixed is
            never trapped inside a transformed ancestor. Renders null on
            touch / reduced-motion. */}
        <CursorReticle />
        {/* Temporary OOM-investigation HUD — renders nothing without ?memprobe */}
        <MemProbe />
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
