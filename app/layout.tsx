import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "FolioCard — Make your introduction count",
  description:
    "Create, preview and export a polished virtual business card. Everything stays private and local to your device.",
  icons: { icon: "/favicon.svg", shortcut: "/favicon.svg" },
  openGraph: {
    title: "FolioCard — Make your introduction count",
    description:
      "Create, preview and export a polished virtual business card. Private by design.",
    type: "website",
    images: [{ url: "./og.png", width: 1200, height: 630, alt: "FolioCard business card generator" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "FolioCard — Make your introduction count",
    description: "Create a polished virtual business card. Private by design.",
    images: ["./og.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
