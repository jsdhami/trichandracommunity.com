import type { Metadata } from "next";
import Script from "next/script";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-shell";
import "katex/dist/katex.min.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Tri-Chandra Community | Academic Resource Hub",
  description: "Explore campuses, academic programmes, study materials, past questions, notices and opportunities for Tribhuvan University students.",
  other: {
    "google-adsense-account": "ca-pub-5227912207646894",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>
        <Script
          async
          src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-5227912207646894"
          crossOrigin="anonymous"
          strategy="afterInteractive"
        />
        <SiteHeader />{children}<SiteFooter />
      </body>
    </html>
  );
}
