import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { FontPreview } from "@/components/font-preview";
import { fontVariables } from "@/lib/fonts";
import "./globals.css";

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
    <html lang="en" className={`${fontVariables} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <SiteHeader />
        <div className="flex-1">{children}</div>
        <footer className="mx-auto w-full max-w-[1720px] px-5 py-10 text-xs text-faint sm:px-10">
          DeFiance · Every address verified by real people. Every approval on the record.
        </footer>
        <FontPreview />
      </body>
    </html>
  );
}
