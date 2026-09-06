import type { Metadata } from "next";
import { Archivo, Geist } from "next/font/google";
import { ScrollCraft } from "@/lib/scrollcraft/ScrollCraft";
import "../scrollcraft.css";
import "./landing.css";

const archivo = Archivo({ subsets: ["latin"], weight: ["500", "600", "700", "800"], variable: "--font-archivo", display: "swap" });
const geist = Geist({ subsets: ["latin"], variable: "--font-geist", display: "swap" });

export const metadata: Metadata = {
  title: { absolute: "Walkthrough · Talk through the house. The report writes itself." },
  description:
    "Record a narrated walkthrough on your phone. Every issue you call out becomes a finding with its photo, in a client-ready report. Pay per report.",
  robots: { index: true, follow: true },
  icons: {
    icon: "data:image/svg+xml," + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#0B0D10"/><rect x="9" y="7" width="14" height="18" rx="3" fill="none" stroke="#F2A93B" stroke-width="2"/><circle cx="16" cy="21" r="1.6" fill="#F2A93B"/></svg>',
    ),
  },
};

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`walk ${archivo.variable} ${geist.variable}`}>
      <ScrollCraft />
      {children}
    </div>
  );
}
