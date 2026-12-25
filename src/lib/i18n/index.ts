/**
 * Arayüz dili (Türkçe varsayılan; İngilizce, İtalyanca, Fransızca, Lehçe, Almanca, Özbekçe isteğe bağlı).
 *
 * Kaynak metinler Türkçedir ve sözlük anahtarı olarak kullanılır: `cevir("Kaydet")` İngilizcede
 * "Save", İtalyancada "Salva" döner, sözlükte olmayan metin (hasta adı, telefon…) olduğu gibi kalır. Değişken içeren
 * metinler `{0}`, `{1}` yer tutucularıyla yazılır; çalışma anında oluşmuş bir metin ("12 gün önce")
 * sözlükteki desenle ("{0} gün önce") eşleştirilerek çevrilir.
 *
 * Etkin dil: tarayıcıda <html lang>, sunucuda isteğin `dil` çerezi (yoksa Ayarlar → Genel Ayarlar'daki
 * sistem varsayılanı). Bkz. ./sunucu.ts
 *
 * Sözlükler (sozluk-en.ts, sozluk-it.ts, sozluk-fr.ts, sozluk-pl.ts, sozluk-de.ts, sozluk-uz.ts) istemci paketine girmez: sunucu hepsini
 * yükler, tarayıcıya yalnızca etkin dilin sözlüğü kök yerleşimdeki <script id="sozluk"> ile gelir.
 */
export type Dil = "tr" | "en" | "it" | "fr" | "pl" | "de" | "uz";
export type Sozluk = Record<string, string>;
/** Dil adları Türkçe yazılır ve arayüzün o anki diline çevrilerek gösterilir: `cevir(d.ad)`. */
export const DILLER: { kod: Dil; ad: string }[] = [
  { kod: "tr", ad: "Türkçe" },
  { kod: "en", ad: "İngilizce" },
  { kod: "it", ad: "İtalyanca" },
  { kod: "fr", ad: "Fransızca" },
  { kod: "pl", ad: "Lehçe" },
  { kod: "de", ad: "Almanca" },
  { kod: "uz", ad: "Özbekçe" },
];
export const DIL_CEREZI = "dil";
export const dilGecerli = (d: unknown): d is Dil => d === "tr" || d === "en" || d === "it" || d === "fr" || d === "pl" || d === "de" || d === "uz";
export const SOZLUK_OGESI = "sozluk";

/** Resmî başvuru/rıza metinlerinin çevrilmediği, Türkçe gösterildiği diller. */
export const resmiMetinTurkce = (d: Dil) => d === "de" || d === "uz";

/**
 * Özbekçe için "ru-RU": Chrome'da Özbekçe yerel verisi yoktur ("2026 M02 9", "1,234.5" üretir), sunucudakinden
 * farklı çıkar. ru-RU her tarayıcıda vardır ve sayısal biçimleri Özbekistan'dakiyle aynıdır (09.02.2026, 1 234,5).
 * Bu yüzden yerel() ile ay/gün/ülke adı üretilmez; adlar sözlükten veya ulkeler-uz.ts'ten gelir.
 */
const YERELLER: Record<Dil, string> = { tr: "tr-TR", en: "en-GB", it: "it-IT", fr: "fr-FR", pl: "pl-PL", de: "de-DE", uz: "ru-RU" };

type SunucuDiliOkuyucu = () => Dil;
declare global {
  var __arayuzDili: SunucuDiliOkuyucu | undefined;
  var __sozlukler: Partial<Record<Dil, Sozluk>> | undefined;
}

/** O anki arayüz dili (istemci ve sunucuda eşzamanlı). */
export function aktifDil(): Dil {
  if (typeof window !== "undefined") {
    const l = document.documentElement.lang;
    return dilGecerli(l) ? l : "tr";
  }
  return globalThis.__arayuzDili?.() ?? "tr";
}

/** Intl biçimleri için yerel ayar: tr-TR, en-GB, it-IT, fr-FR, pl-PL, de-DE veya (Özbekçe) ru-RU. */
export function yerel(): string {
  return YERELLER[aktifDil()];
}

let istemciSozlugu: Sozluk | null = null;
/** Etkin dilin sözlüğü. Sunucuda bellekteki sözlükler, tarayıcıda sayfaya gömülü JSON. */
function sozluk(dil: Dil): Sozluk {
  if (typeof window === "undefined") return globalThis.__sozlukler?.[dil] ?? {};
  if (!istemciSozlugu) {
    try {
      istemciSozlugu = JSON.parse(document.getElementById(SOZLUK_OGESI)?.textContent || "{}") as Sozluk;
    } catch {
      istemciSozlugu = {};
    }
  }
  return istemciSozlugu;
}

// ---------------------------------------------------------------------
// Desenler: "{0} gün önce" → /^(.+?) gün önce$/
// ---------------------------------------------------------------------
type Desen = { kaynak: string; ifade: RegExp; sira: number[] };
const desenOnbellegi = new WeakMap<Sozluk, Map<string, Desen[]>>();
const kelimeler = (s: string) => s.toLocaleLowerCase("tr-TR").split(/[^\p{L}]+/u).filter((k) => k.length >= 2);
const kacis = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function desenDizini(sz: Sozluk) {
  let desenler = desenOnbellegi.get(sz);
  if (desenler) return desenler;
  desenler = new Map();
  desenOnbellegi.set(sz, desenler);
  for (const kaynak of Object.keys(sz)) {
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

const onbellekler = new WeakMap<Sozluk, Map<string, string>>();

function yerlestir(sz: Sozluk, kalip: string, degerler: unknown[], derinlik: number) {
  return kalip.replace(/\{(\d)\}/g, (_, i) => {
    const v = degerler[Number(i)];
    return typeof v === "string" ? metinCevir(sz, v, derinlik + 1) : v == null ? "" : String(v);
  });
}

function metinCevir(sz: Sozluk, metin: string, derinlik = 0): string {
  if (derinlik > 3) return metin;
  const bas = metin.length - metin.trimStart().length;
  const son = metin.trimEnd().length;
  const oz = metin.slice(bas, son);
  if (!oz || !/\p{L}/u.test(oz)) return metin;
  // Çok satırlı metinler sözlükte tek boşlukla tutulur.
  const dogrudan = sz[oz] ?? (/\s\s|\n/.test(oz) ? sz[oz.replace(/\s+/g, " ")] : undefined);
  if (dogrudan !== undefined) return metin.slice(0, bas) + dogrudan + metin.slice(son);
  let onbellek = onbellekler.get(sz);
  if (!onbellek) onbellekler.set(sz, (onbellek = new Map()));
  const hazir = onbellek.get(oz);
  if (hazir !== undefined) return metin.slice(0, bas) + hazir + metin.slice(son);

  let sonuc = oz;
  const dizin = desenDizini(sz);
  const denendi = new Set<Desen>();
  bul: for (const k of new Set(kelimeler(oz))) {
    for (const d of dizin.get(k) ?? []) {
      if (denendi.has(d)) continue;
      denendi.add(d);
      const m = d.ifade.exec(oz);
      if (!m) continue;
      const degerler: string[] = [];
      d.sira.forEach((n, i) => (degerler[n] = m[i + 1]));
      sonuc = yerlestir(sz, sz[d.kaynak], degerler, derinlik);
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
  const dil = aktifDil();
  if (dil === "tr") return (degerler.length ? yerlestir({}, deger, degerler, 99) : deger) as T;
  const sz = sozluk(dil);
  if (degerler.length) {
    const oz = deger.trim();
    const kalip = sz[oz];
    if (kalip === undefined) return yerlestir(sz, deger, degerler, 0) as T;
    const bas = deger.slice(0, deger.length - deger.trimStart().length);
    const son = deger.slice(deger.trimEnd().length);
    return (bas + yerlestir(sz, kalip, degerler, 0) + son) as T;
  }
  return metinCevir(sz, deger) as T;
}
