import { aktifDil, yerel } from "@/lib/i18n";
import { ULKE_ADLARI_UZ } from "@/lib/ulkeler-uz";

/**
 * Ülkeler ISO 3166-1 alfa-2 koduyla saklanır (is_ortaklari.ulke, varsayılan "TR").
 * Ad, arayüzün o anki dilinde tarayıcının/Node'un yerleşik Intl verisinden üretilir,
 * bu yüzden ülke adları sözlüklere eklenmez. Özbekçe istisnadır: Chrome'da verisi olmadığı için
 * adlar ulkeler-uz.ts dosyasından gelir.
 */
export const VARSAYILAN_ULKE = "TR";

const KODLAR = (
  "AD AE AF AG AI AL AM AO AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BW BY BZ " +
  "CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR " +
  "GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IM IN IQ IR IS IT JE JM JO JP " +
  "KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ " +
  "NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW " +
  "SA SB SC SD SE SG SH SI SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TG TH TJ TK TL TM TN TO TR TT TV TW TZ " +
  "UA UG US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW"
).split(" ");

const adlar = new Map<string, Intl.DisplayNames>();
function gosterici() {
  const y = yerel();
  let d = adlar.get(y);
  if (!d) {
    d = new Intl.DisplayNames([y], { type: "region" });
    adlar.set(y, d);
  }
  return d;
}

/** Ülke kodunun arayüz dilindeki adı ("TR" → "Türkiye" / "Turkey"). Boş kod Türkiye sayılır. */
export function ulkeAdi(kod: string | null | undefined): string {
  const k = (kod || VARSAYILAN_ULKE).toUpperCase();
  if (aktifDil() === "uz") return ULKE_ADLARI_UZ[k] ?? k;
  try {
    return gosterici().of(k) ?? k;
  } catch {
    return k;
  }
}

/** Açılır liste için ülkeler: Türkiye en üstte, diğerleri ada göre sıralı. */
export function ulkeSecenekleri(): { kod: string; ad: string }[] {
  const y = yerel();
  const digerleri = KODLAR.filter((k) => k !== VARSAYILAN_ULKE)
    .map((kod) => ({ kod, ad: ulkeAdi(kod) }))
    .sort((a, b) => a.ad.localeCompare(b.ad, y));
  return [{ kod: VARSAYILAN_ULKE, ad: ulkeAdi(VARSAYILAN_ULKE) }, ...digerleri];
}

export const turkiyeMi = (kod: string | null | undefined) => !kod || kod.toUpperCase() === VARSAYILAN_ULKE;
