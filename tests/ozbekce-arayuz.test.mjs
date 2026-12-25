import assert from "node:assert/strict";
import test from "node:test";
import { aktifDil, cevir, dilGecerli, DILLER, resmiMetinTurkce, yerel } from "../src/lib/i18n/index.ts";
import { INGILIZCE } from "../src/lib/i18n/sozluk-en.ts";
import { OZBEKCE } from "../src/lib/i18n/sozluk-uz.ts";
import { ULKE_ADLARI_UZ } from "../src/lib/ulkeler-uz.ts";

test("Özbekçe etkin dil, etiket, biçimlendirme ve dinamik metin", (t) => {
  const oncekiDil = globalThis.__arayuzDili;
  const oncekiSozluk = globalThis.__sozlukler;
  t.after(() => {
    globalThis.__arayuzDili = oncekiDil;
    globalThis.__sozlukler = oncekiSozluk;
  });
  globalThis.__arayuzDili = () => "uz";
  globalThis.__sozlukler = { uz: OZBEKCE };

  assert.equal(DILLER.find((d) => d.kod === "uz")?.ad, "Özbekçe");
  assert.ok(dilGecerli("uz"));
  assert.equal(aktifDil(), "uz");
  assert.equal(cevir("Özbekçe"), "Oʻzbekcha");
  assert.equal(cevir("Giriş Yap"), "Kirish");
  assert.equal(cevir("3 okunmamış bildirim"), "3 ta oʻqilmagan bildirishnoma");
  assert.equal(cevir("12 gün önce"), "12 kun oldin");
  assert.equal(cevir("Aziz Karimov"), "Aziz Karimov");
  const tarih = new Intl.DateTimeFormat(yerel(), { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" });
  assert.equal(tarih.format(new Date("2026-02-09T12:00:00Z")), "09.02.2026");
  assert.equal(new Intl.NumberFormat(yerel()).format(1234.5).replace(/\s/g, " "), "1 234,5");
});

test("Özbekçe metinler Latin alfabesinde ve doğru kesme işaretiyle yazılır", () => {
  for (const [kaynak, metin] of Object.entries(OZBEKCE)) {
    assert.doesNotMatch(metin, /\p{Script=Cyrillic}/u, kaynak);
    if (metin !== kaynak) assert.doesNotMatch(metin, /\p{L}['’‘`]\p{L}/u, kaynak);
  }
  for (const [kod, ad] of Object.entries(ULKE_ADLARI_UZ)) assert.ok(ad && ad !== kod && !/['’‘]/.test(ad), kod);
});

test("Resmî başvuru metinleri Özbekçede Türkçe kaynak olarak kalır", () => {
  assert.ok(resmiMetinTurkce("uz") && resmiMetinTurkce("de") && !resmiMetinTurkce("en"));
  const anahtarlar = Object.keys(INGILIZCE).filter((k) => k.startsWith("6698 sayılı"));
  assert.equal(anahtarlar.length, 3);
  for (const anahtar of anahtarlar) assert.equal(OZBEKCE[anahtar], anahtar);
});
