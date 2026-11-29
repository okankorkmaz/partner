import type { Metadata } from "next";
import { Inter, Manrope } from "next/font/google";
import "./globals.css";
import { MarkaSaglayici } from "@/components/MarkaSaglayici";
import { markaAdi } from "@/lib/marka";

const inter = Inter({ subsets: ["latin", "latin-ext"], variable: "--font-inter", display: "swap" });
const manrope = Manrope({
  subsets: ["latin", "latin-ext"],
  weight: ["600", "700", "800"],
  variable: "--font-manrope",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const marka = await markaAdi();
  return {
    title: { default: `${marka} – Saç Ekimi CRM`, template: `%s | ${marka}` },
    description: "Saç Ekimi Müşteri ve İş Ortağı Yönetimi",
  };
}

export default async function KokYerlesim({ children }: Readonly<{ children: React.ReactNode }>) {
  const marka = await markaAdi();
  return (
    <html lang="tr" className={`${inter.variable} ${manrope.variable}`}>
      <body>
        <MarkaSaglayici marka={marka}>{children}</MarkaSaglayici>
      </body>
    </html>
  );
}
