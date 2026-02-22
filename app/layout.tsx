import type { Metadata } from "next";
import { Geist_Mono, Playfair_Display, Poppins, DM_Sans } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";
import { SiteHeader } from "@/components/layout/SiteHeader";

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Premium Display Font - Playfair Display
const playfairDisplay = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

// Premium Heading Font - Poppins (more elegant than Montserrat)
const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  display: "swap",
});

// Premium Body Font - DM Sans (more refined than Inter)
const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "کاوو لانژ - سیستم رزرو میز",
  description: "سیستم رزرو آنلاین رستوران کاوو لانژ",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fa" dir="rtl">
      <head>
        {/* Premium Persian Fonts */}
        <link
          href="https://fonts.googleapis.com/css2?family=Shabnam:wght@300;400;500;600;700&display=swap"
          rel="stylesheet"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Vazirmatn:wght@100;200;300;400;500;600;700;800;900&display=swap"
          rel="stylesheet"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
        {/* Nastaliq-style Persian: Mirza (multi-weight), Gulzar (Urdu/Persian) */}
        <link
          href="https://fonts.googleapis.com/css2?family=Mirza:wght@400;500;600;700&family=Gulzar&display=swap"
          rel="stylesheet"
        />
      </head>
      <body
        className={`${geistMono.variable} ${playfairDisplay.variable} ${poppins.variable} ${dmSans.variable} antialiased`}
      >
        <Providers>
          <SiteHeader />
          {children}
        </Providers>
      </body>
    </html>
  );
}
