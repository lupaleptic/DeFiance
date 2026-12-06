import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { SiteHeader } from "@/components/site-header";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "DeFiance — verified by people",
    template: "%s · DeFiance",
  },
  description:
    "Every address verified by real people. Every approval on the record. Community-verified DeFi and crypto projects.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <SiteHeader />
        <div className="flex-1">{children}</div>
        <footer className="mx-auto w-full max-w-[1720px] px-5 py-10 text-xs text-faint sm:px-10">
          DeFiance · Every address verified by real people. Every approval on the record.
        </footer>
      </body>
    </html>
  );
}
