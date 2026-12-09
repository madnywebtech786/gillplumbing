import { Fraunces, IBM_Plex_Sans } from "next/font/google";
import "./globals.css";

const fraunces = Fraunces({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const plexSans = IBM_Plex_Sans({
  variable: "--font-body",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata = {
  title: "Gill Plumbing",
  description: "Gill Plumbing's internal operations tool for inquiries, bookings, job reports, and billing.",
  icons: {
    // Sized-down PNGs generated from the full-resolution public/logo.png
    // (1600x1424, 136KB) - that file is a hero/brand image, not a
    // browser-tab icon (PRODUCTION_READINESS_PLAN.md §6.2); logo.png
    // itself is still used wherever the full brand image is wanted.
    icon: [
      { url: "/icon-16.png", sizes: "16x16", type: "image/png" },
      { url: "/icon-32.png", sizes: "32x32", type: "image/png" },
    ],
    shortcut: "/icon-32.png",
    apple: "/icon-180.png",
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${plexSans.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
