import type { Metadata, Viewport } from "next";
import { Anybody, Hanken_Grotesk } from "next/font/google";
import { ToastHost } from "@/components/toast";
import "./globals.css";

const anybody = Anybody({ subsets: ["latin"], axes: ["wdth"], variable: "--font-anybody" });
const hanken = Hanken_Grotesk({ subsets: ["latin"], variable: "--font-hanken" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: { default: "RateMyFit: Post. Swipe. Rate. Repeat.", template: "%s | RateMyFit" },
  description: "Post a physique photo, get an anonymous score from 1 to 10, and rate everyone else. For adults, for fun.",
};
export const viewport: Viewport = { themeColor: "#17161b", viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${anybody.variable} ${hanken.variable} antialiased`}>
      <body className="min-h-dvh">
        {children}
        <ToastHost />
      </body>
    </html>
  );
}
