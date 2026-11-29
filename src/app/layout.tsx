import type { Metadata } from "next";
import { Inter, Manrope } from "next/font/google";
import "./globals.css";
import { MarkaSaglayici } from "@/components/MarkaSaglayici";
import { markaAdi } from "@/lib/marka";
import "@/lib/i18n/sunucu";
import { aktifDil, cevir } from "@/lib/i18n";
import { sistemDiliniYukle } from "@/lib/i18n/sistem";

const inter = Inter({ subsets: ["latin", "latin-ext"], variable: "--font-inter", display: "swap" });
const manrope = Manrope({
  subsets: ["latin", "latin-ext"],
  weight: ["600", "700", "800"],
  variable: "--font-manrope",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const [marka] = await Promise.all([markaAdi(), sistemDiliniYukle()]);
  return {
    title: { default: `${marka} – ${cevir("Saç Ekimi CRM")}`, template: `%s | ${marka}` },
    description: cevir("Saç Ekimi Müşteri ve İş Ortağı Yönetimi"),
  };
}

export default async function KokYerlesim({ children }: Readonly<{ children: React.ReactNode }>) {
  const [marka] = await Promise.all([markaAdi(), sistemDiliniYukle()]);
  return (
    <html lang={aktifDil()} className={`${inter.variable} ${manrope.variable}`}>
      <body>
        <MarkaSaglayici marka={marka}>{cevir(children)}</MarkaSaglayici>
      </body>
    </html>
  );
}
