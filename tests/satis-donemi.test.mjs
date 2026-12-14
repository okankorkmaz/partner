import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

// Node ile çalıştırılan testlerde Next.js yol eşlemelerini çöz.
const yollar = new Map([
  ["@/lib/i18n", "../src/lib/i18n/index.ts"],
  ["./etiketler", "../src/lib/etiketler.ts"],
]);
const kanca = registerHooks({
  resolve(ad, baglam, devam) {
    const yol = yollar.get(ad);
    return devam(yol ? new URL(yol, import.meta.url).href : ad, baglam);
  },
});
const { donemHesapla, satisAyBaslangici } = await import("../src/lib/donem.ts");
kanca.deregister();

for (const [an, ay, hafta] of [
  ["2026-12-31T20:59:59.999Z", "2026-12-01", "2026-12-28"],
  ["2026-12-31T21:00:00.000Z", "2027-01-01", "2026-12-28"],
  ["2027-01-31T23:59:59.999Z", "2027-02-01", "2027-02-01"],
  ["2028-02-29T21:00:00.000Z", "2028-03-01", "2028-02-28"],
]) {
  test("İstanbul'da yönetici ve satış dönemi " + an, () => {
    const zaman = Date.parse(an);
    assert.equal(donemHesapla("bu-ay", zaman).baslangic, ay);
    assert.equal(donemHesapla("bu-hafta", zaman).baslangic, hafta);
    assert.equal(satisAyBaslangici(zaman), new Date(ay + "T00:00:00+03:00").toISOString());
  });
}
