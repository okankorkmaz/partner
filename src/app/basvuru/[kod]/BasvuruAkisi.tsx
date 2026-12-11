"use client";

import { useState } from "react";
import { ChevronRight, Scissors, Smile, Sparkles, Scale, Heart } from "lucide-react";
import { KATEGORI_ACIKLAMA, KATEGORI_ADI, type Kategori } from "@/lib/estetik";
import { cevir } from "@/lib/i18n";
import { BasvuruFormu } from "./BasvuruFormu";
import { EstetikFormu } from "./EstetikFormu";

const SIMGE: Record<Kategori, React.ReactNode> = {
  sac: <Scissors className="h-5 w-5" />,
  burun: <Sparkles className="h-5 w-5" />,
  gogus: <Heart className="h-5 w-5" />,
  dis: <Smile className="h-5 w-5" />,
  obezite: <Scale className="h-5 w-5" />,
};

/**
 * QR başvurusu: önce işlem kategorisi seçilir. Saç ekimi seçilince mevcut form aynen açılır.
 * Yalnızca saç ekimi açıksa veya bağlantı belirli bir kategoriyle (?k=burun) geldiyse seçim atlanır.
 */
export function BasvuruAkisi({ kod, ortak, kategoriler, ai, baslangic }: { kod: string; ortak: string; kategoriler: Kategori[]; ai: boolean; baslangic: Kategori | null }) {
  const tek = kategoriler.length <= 1;
  const [kategori, setKategori] = useState<Kategori | null>(baslangic ?? (tek ? "sac" : null));
  const geri = tek || baslangic ? undefined : () => setKategori(null);

  if (kategori === "sac") return <BasvuruFormu kod={kod} ortak={ortak} geri={geri} />;
  if (kategori) return <EstetikFormu key={kategori} kod={kod} ortak={ortak} kategori={kategori} ai={ai} geri={geri} />;

  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="m-0 mb-1 text-xs font-semibold uppercase tracking-wide text-altin-metin">{cevir("Ücretsiz ön değerlendirme · {0} iş birliğiyle", ortak)}</p>
        <h2 className="h-baslik m-0 text-xl font-extrabold leading-tight">{cevir("Hangi işlemle ilgileniyorsunuz?")}</h2>
        <p className="m-0 mt-1 text-sm text-soluk">{cevir("Birkaç kısa soruyu yanıtlayın, uzman ekibimiz sizi arasın.")}</p>
      </div>
      <div className="flex flex-col gap-2.5">
        {kategoriler.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setKategori(k)}
            className="flex items-center gap-3 rounded-xl border-2 border-cizgi bg-white px-4 py-3.5 text-left transition-colors hover:border-altin-500"
          >
            <span className="grid h-10 w-10 flex-none place-items-center rounded-full bg-lacivert-900/[0.06] text-lacivert-900">{cevir(SIMGE[k])}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">{cevir(KATEGORI_ADI[k])}</span>
              <span className="block text-xs text-soluk">{cevir(KATEGORI_ACIKLAMA[k])}</span>
            </span>
            <ChevronRight className="h-4 w-4 flex-none text-soluk" />
          </button>
        ))}
      </div>
    </div>
  );
}
