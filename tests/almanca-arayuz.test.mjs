import assert from "node:assert/strict";
import test from "node:test";
import { aktifDil, cevir, dilGecerli, DILLER, yerel } from "../src/lib/i18n/index.ts";
import { ALMANCA } from "../src/lib/i18n/sozluk-de.ts";
import { INGILIZCE } from "../src/lib/i18n/sozluk-en.ts";

test("Almanca etkin dil, etiket, biçimlendirme ve dinamik metin", (t) => {
  const oncekiDil = globalThis.__arayuzDili;
  const oncekiSozluk = globalThis.__sozlukler;
  t.after(() => {
    globalThis.__arayuzDili = oncekiDil;
    globalThis.__sozlukler = oncekiSozluk;
  });
  globalThis.__arayuzDili = () => "de";
  globalThis.__sozlukler = { de: ALMANCA };

  assert.equal(DILLER.find((d) => d.kod === "de")?.ad, "Almanca");
  assert.ok(dilGecerli("de"));
  assert.ok(!dilGecerli("de-DE"));
  assert.equal(aktifDil(), "de");
  assert.equal(yerel(), "de-DE");
  assert.equal(cevir("Almanca"), "Deutsch");
  assert.equal(cevir("Giriş Yap"), "Anmelden");
  assert.equal(cevir("Hasta Adayları"), "Patientenanfragen");
  assert.equal(cevir("Randevular"), "Termine");
  assert.equal(cevir("Tahsilatlar"), "Zahlungseingänge");
  assert.equal(cevir("{0} okunmamış bildirim", 3), "3 ungelesene Benachrichtigungen");
  assert.equal(cevir("3 okunmamış bildirim"), "3 ungelesene Benachrichtigungen");
  assert.equal(cevir("Erika Mustername"), "Erika Mustername");
  assert.equal(new Intl.NumberFormat(yerel()).format(1234.56), "1.234,56");
});

test("Almanca sözlük bütün kaynak anahtarlarını ve yer tutucuları korur", () => {
  const yerTutucular = (s) => [...s.matchAll(/\{(\d)\}/g)].map((m) => m[1]).sort();
  for (const [anahtar, ingilizce] of Object.entries(INGILIZCE)) {
    assert.ok(ALMANCA[anahtar]?.trim(), anahtar);
    assert.deepEqual(yerTutucular(ALMANCA[anahtar]), yerTutucular(anahtar), `${anahtar} (${ingilizce})`);
  }
});

test("Resmî başvuru metni mevcut Türkçe kaynak olarak kalır", () => {
  const anahtarlar = Object.keys(INGILIZCE).filter((k) => k.startsWith("6698 sayılı"));
  assert.equal(anahtarlar.length, 3);
  for (const anahtar of anahtarlar) assert.equal(ALMANCA[anahtar], anahtar);
});
