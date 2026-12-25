import assert from "node:assert/strict";
import test from "node:test";
import { ALMANCA } from "../src/lib/i18n/sozluk-de.ts";
import { INGILIZCE } from "../src/lib/i18n/sozluk-en.ts";
import { FRANSIZCA } from "../src/lib/i18n/sozluk-fr.ts";
import { ITALYANCA } from "../src/lib/i18n/sozluk-it.ts";
import { LEHCE } from "../src/lib/i18n/sozluk-pl.ts";
import { OZBEKCE } from "../src/lib/i18n/sozluk-uz.ts";

const diller = { ALMANCA, INGILIZCE, FRANSIZCA, ITALYANCA, LEHCE, OZBEKCE };
const anahtarlar = new Set(Object.values(diller).flatMap(Object.keys));
const alanlar = (metin) => (metin.match(/\{\d+\}/g) ?? []).sort();

for (const [dil, sozluk] of Object.entries(diller)) {
  test(dil + " tüm ortak metinleri ve değişkenleri içerir", () => {
    for (const kaynak of anahtarlar) {
      assert.ok(sozluk[kaynak]?.trim(), kaynak);
      assert.deepEqual(alanlar(sozluk[kaynak]), alanlar(kaynak), kaynak);
    }
  });
}
