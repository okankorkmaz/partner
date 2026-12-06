import type { Metadata, Viewport } from "next";
import { Inter, Manrope } from "next/font/google";
import "./globals.css";
import { MarkaSaglayici } from "@/components/MarkaSaglayici";
import { markaAdi } from "@/lib/marka";
import { sozlukJson } from "@/lib/i18n/sunucu";
import { aktifDil, cevir, SOZLUK_OGESI } from "@/lib/i18n";
import { sistemDiliniYukle } from "@/lib/i18n/sistem";

const inter = Inter({ subsets: ["latin", "latin-ext"], variable: "--font-inter", display: "swap" });
const manrope = Manrope({
  subsets: ["latin", "latin-ext"],
  weight: ["600", "700", "800"],
  variable: "--font-manrope",
  display: "swap",
});

/** Telefonda çentik ve sistem çubuklarının altında kalan alanlar env(safe-area-inset-*) ile boşaltılır. */
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export async function generateMetadata(): Promise<Metadata> {
  const [marka] = await Promise.all([markaAdi(), sistemDiliniYukle()]);
  return {
    title: { default: `${marka} – ${cevir("Saç Ekimi CRM")}`, template: `%s | ${marka}` },
    description: cevir("Saç Ekimi Hasta ve İş Ortağı Yönetimi"),
  };
}

export default async function KokYerlesim({ children }: Readonly<{ children: React.ReactNode }>) {
  const [marka] = await Promise.all([markaAdi(), sistemDiliniYukle()]);
  const dil = aktifDil();
  const sozluk = sozlukJson(dil);
  return (
    <html lang={dil} className={`${inter.variable} ${manrope.variable}`}>
      {sozluk && (
        <head>
          <script id={SOZLUK_OGESI} type="application/json" dangerouslySetInnerHTML={{ __html: sozluk }} />
        </head>
      )}
      <body>
        <MarkaSaglayici marka={marka}>{cevir(children)}</MarkaSaglayici>
      </body>
    </html>
  );
}
