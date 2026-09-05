import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Walkthrough", template: "%s · Walkthrough" },
  description:
    "Home inspection reports from a narrated video walkthrough. Record, upload, and send your client an interactive report.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#faf9f7",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
