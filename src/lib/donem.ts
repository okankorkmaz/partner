import { AY_ADLARI, gunKodu, istanbulIso } from "./etiketler";
import { cevir } from "@/lib/i18n";

export const DONEM_ADI: Record<string, string> = {
  "bu-ay": "bu ay",
  "bu-hafta": "bu hafta",
  "son-3-ay": "son 3 ay",
  "bu-yil": "bu yıl",
};

/** İstanbul saatine göre dönem başlangıcı (YYYY-MM-DD) ve "1–28 Kasım 2026" metni */
export function donemHesapla(anahtar: string, simdi: number) {
  const bugun = gunKodu(simdi);
  const [y, m, d] = bugun.split("-").map(Number);
  let bas = new Date(Date.UTC(y, m - 1, 1));
  if (anahtar === "bu-hafta") {
    const t = new Date(Date.UTC(y, m - 1, d));
    const gun = (t.getUTCDay() + 6) % 7; // Pazartesi = 0
    bas = new Date(Date.UTC(y, m - 1, d - gun));
  } else if (anahtar === "son-3-ay") {
    bas = new Date(Date.UTC(y, m - 3, 1));
  } else if (anahtar === "bu-yil") {
    bas = new Date(Date.UTC(y, 0, 1));
  }
  const by = bas.getUTCFullYear();
  const bm = bas.getUTCMonth();
  const bd = bas.getUTCDate();
  const metin =
    by === y && bm === m - 1
      ? `${bd}–${d} ${cevir(AY_ADLARI[m - 1])} ${y}`
      : by === y
        ? `${bd} ${cevir(AY_ADLARI[bm])} – ${d} ${cevir(AY_ADLARI[m - 1])} ${y}`
        : `${bd} ${cevir(AY_ADLARI[bm])} ${by} – ${d} ${cevir(AY_ADLARI[m - 1])} ${y}`;
  return { baslangic: bas.toISOString().slice(0, 10), metin };
}

/** Satış panosundaki aylık kayıplar, ana sayfayla aynı yerel ayda başlar. */
export function satisAyBaslangici(simdi: number) {
  return istanbulIso(donemHesapla("bu-ay", simdi).baslangic, "00:00");
}
