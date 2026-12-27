import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Laptop Twin",
  description: "Kembaran digital sebuah MacBook Air. Baterainya direkam, ditebak satu jam ke depan, lalu dinilai dengan kenyataan.",
};

export const viewport: Viewport = { themeColor: "#06080c" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${geistSans.variable} antialiased`}>
      <body>{children}</body>
    </html>
  );
}
