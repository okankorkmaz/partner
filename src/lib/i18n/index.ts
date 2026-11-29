/**
 * Arayüz dili (Türkçe varsayılan, İngilizce isteğe bağlı).
 *
 * Kaynak metinler Türkçedir ve sözlük anahtarı olarak kullanılır: `cevir("Kaydet")` İngilizcede
 * "Save" döner, sözlükte olmayan metin (müşteri adı, telefon…) olduğu gibi kalır. Değişken içeren
 * metinler `{0}`, `{1}` yer tutucularıyla yazılır; çalışma anında oluşmuş bir metin ("12 gün önce")
 * sözlükteki desenle ("{0} gün önce") eşleştirilerek çevrilir.
 *
 * Etkin dil: tarayıcıda <html lang>, sunucuda isteğin `dil` çerezi (yoksa Ayarlar → Genel Ayarlar'daki
 * sistem varsayılanı). Bkz. ./sunucu.ts
 */
import { INGILIZCE } from "./sozluk-en";

export type Dil = "tr" | "en";
export const DILLER: { kod: Dil; ad: string }[] = [
  { kod: "tr", ad: "Türkçe" },
  { kod: "en", ad: "English" },
];
export const DIL_CEREZI = "dil";
export const dilGecerli = (d: unknown): d is Dil => d === "tr" || d === "en";

type SunucuDiliOkuyucu = () => Dil;
declare global {
  var __arayuzDili: SunucuDiliOkuyucu | undefined;
}

/** O anki arayüz dili (istemci ve sunucuda eşzamanlı). */
export function aktifDil(): Dil {
  if (typeof window !== "undefined") return document.documentElement.lang === "en" ? "en" : "tr";
  return globalThis.__arayuzDili?.() ?? "tr";
}

/** Intl biçimleri için yerel ayar: tr-TR veya en-GB (gün/ay/yıl, 1,234.50). */
export function yerel(): string {
  return aktifDil() === "en" ? "en-GB" : "tr-TR";
}

// ---------------------------------------------------------------------
// Desenler: "{0} gün önce" → /^(.+?) gün önce$/
// ---------------------------------------------------------------------
type Desen = { kaynak: string; ifade: RegExp; sira: number[] };
let desenler: Map<string, Desen[]> | null = null;
const kelimeler = (s: string) => s.toLocaleLowerCase("tr-TR").split(/[^\p{L}]+/u).filter((k) => k.length >= 2);
const kacis = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function desenDizini() {
  if (desenler) return desenler;
  desenler = new Map();
  for (const kaynak of Object.keys(INGILIZCE)) {
    if (!kaynak.includes("{")) continue;
    const parcalar = kaynak.split(/\{(\d)\}/);
    if (parcalar.length < 3) continue;
    const sira: number[] = [];
    let ifade = "^";
    parcalar.forEach((p, i) => {
      if (i % 2) {
        sira.push(Number(p));
        ifade += "([\\s\\S]+?)";
      } else ifade += kacis(p);
    });
    const sabit = parcalar.filter((_, i) => i % 2 === 0).join(" ");
    const anahtar = kelimeler(sabit).sort((a, b) => b.length - a.length)[0];
    if (!anahtar) continue;
    const liste = desenler.get(anahtar) ?? [];
    liste.push({ kaynak, ifade: new RegExp(ifade + "$", "u"), sira });
    desenler.set(anahtar, liste);
  }
  // Uzun (daha belirli) desenler önce denenir.
  for (const l of desenler.values()) l.sort((a, b) => b.kaynak.length - a.kaynak.length);
  return desenler;
}

const onbellek = new Map<string, string>();

function yerlestir(kalip: string, degerler: unknown[], derinlik: number) {
  return kalip.replace(/\{(\d)\}/g, (_, i) => {
    const v = degerler[Number(i)];
    return typeof v === "string" ? metinCevir(v, derinlik + 1) : v == null ? "" : String(v);
  });
}

function metinCevir(metin: string, derinlik = 0): string {
  if (derinlik > 3) return metin;
  const bas = metin.length - metin.trimStart().length;
  const son = metin.trimEnd().length;
  const oz = metin.slice(bas, son);
  if (!oz || !/\p{L}/u.test(oz)) return metin;
  const dogrudan = INGILIZCE[oz];
  if (dogrudan !== undefined) return metin.slice(0, bas) + dogrudan + metin.slice(son);
  const hazir = onbellek.get(oz);
  if (hazir !== undefined) return metin.slice(0, bas) + hazir + metin.slice(son);

  let sonuc = oz;
  const dizin = desenDizini();
  const denendi = new Set<Desen>();
  bul: for (const k of new Set(kelimeler(oz))) {
    for (const d of dizin.get(k) ?? []) {
      if (denendi.has(d)) continue;
      denendi.add(d);
      const m = d.ifade.exec(oz);
      if (!m) continue;
      const degerler: string[] = [];
      d.sira.forEach((n, i) => (degerler[n] = m[i + 1]));
      sonuc = yerlestir(INGILIZCE[d.kaynak], degerler, derinlik);
      break bul;
    }
  }
  if (onbellek.size > 5000) onbellek.clear();
  onbellek.set(oz, sonuc);
  return metin.slice(0, bas) + sonuc + metin.slice(son);
}

/**
 * Arayüz metnini etkin dile çevirir. Metin olmayan değerler (öğe, sayı, null) olduğu gibi döner.
 * `cevir("{0} kayıt", 12)` biçiminde yer tutuculu da kullanılabilir.
 */
export function cevir<T>(deger: T, ...degerler: unknown[]): T {
  if (typeof deger !== "string") return deger;
  if (aktifDil() === "tr") return (degerler.length ? yerlestir(deger, degerler, 99) : deger) as T;
  if (degerler.length) {
    const oz = deger.trim();
    const kalip = INGILIZCE[oz];
    if (kalip === undefined) return yerlestir(deger, degerler, 0) as T;
    const bas = deger.slice(0, deger.length - deger.trimStart().length);
    const son = deger.slice(deger.trimEnd().length);
    return (bas + yerlestir(kalip, degerler, 0) + son) as T;
  }
  return metinCevir(deger) as T;
}
