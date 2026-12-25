import assert from "node:assert/strict";
import test from "node:test";
import { cevir, DILLER } from "../src/lib/i18n/index.ts";

const disariAktarim = { en: "INGILIZCE", it: "ITALYANCA", fr: "FRANSIZCA", pl: "LEHCE", de: "ALMANCA", uz: "OZBEKCE" };

const anahtarlar = [
  "Gizlilik Politikası",
  "Gizlilik metni şu anda Türkçe sunulmaktadır. Açıklamaya ihtiyacınız varsa klinikle iletişime geçin.",
];

for (const { kod } of DILLER) {
  test(`Gizlilik bağlantısı ve Türkçe metin uyarısı: ${kod}`, async (t) => {
    const eskiOkuyucu = globalThis.__arayuzDili;
    const eskiSozlukler = globalThis.__sozlukler;
    t.after(() => {
      globalThis.__arayuzDili = eskiOkuyucu;
      globalThis.__sozlukler = eskiSozlukler;
    });

    globalThis.__arayuzDili = () => kod;
    if (kod !== "tr") {
      const modul = await import(`../src/lib/i18n/sozluk-${kod}.ts`);
      globalThis.__sozlukler = { [kod]: modul[disariAktarim[kod]] };
    }
    for (const anahtar of anahtarlar) {
      const metin = cevir(anahtar);
      assert.ok(metin.trim());
      if (kod === "tr") assert.equal(metin, anahtar);
      else assert.notEqual(metin, anahtar);
    }
  });
}
