import type { Metadata, Viewport } from "next";
import {
  Noto_Sans_Bengali,
  Noto_Sans_Devanagari,
  Noto_Sans_Gujarati,
  Noto_Sans_Kannada,
  Noto_Sans_Malayalam,
  Noto_Sans_Tamil,
  Noto_Sans_Telugu,
} from "next/font/google";
import { AppProvider } from "@/components/AppProvider";
import { RegisterServiceWorker } from "@/components/pwa";
import "./globals.css";

// One Noto Sans per Indic script so every language renders on any device.
// Variable fonts (all weights), loaded only when a page uses that script.
const ta = Noto_Sans_Tamil({
  display: "swap",
  preload: false,
  subsets: ["tamil"],
  variable: "--font-ta",
});
const te = Noto_Sans_Telugu({
  display: "swap",
  preload: false,
  subsets: ["telugu"],
  variable: "--font-te",
});
const kn = Noto_Sans_Kannada({
  display: "swap",
  preload: false,
  subsets: ["kannada"],
  variable: "--font-kn",
});
const ml = Noto_Sans_Malayalam({
  display: "swap",
  preload: false,
  subsets: ["malayalam"],
  variable: "--font-ml",
});
const bn = Noto_Sans_Bengali({
  display: "swap",
  preload: false,
  subsets: ["bengali"],
  variable: "--font-bn",
});
const dv = Noto_Sans_Devanagari({
  display: "swap",
  preload: false,
  subsets: ["devanagari"],
  variable: "--font-dv",
});
const gu = Noto_Sans_Gujarati({
  display: "swap",
  preload: false,
  subsets: ["gujarati"],
  variable: "--font-gu",
});

export const metadata: Metadata = {
  title: "SpeakBook",
  description: "Voice notebook for small vendors",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0a4cc4",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en-IN"
      className={`h-full ${ta.variable} ${te.variable} ${kn.variable} ${ml.variable} ${bn.variable} ${dv.variable} ${gu.variable}`}
    >
      <body className="min-h-dvh">
        <AppProvider>{children}</AppProvider>
        <RegisterServiceWorker />
      </body>
    </html>
  );
}
