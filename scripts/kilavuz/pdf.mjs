// Kullanım kılavuzunun PDF'ini üretir: public/kilavuz/index.html → public/kilavuz/fynda-crm-kullanim-kilavuzu.pdf
// İçindekiler sayfa numaraları iki geçişte doldurulur (pdftotext gerekir).
// Kullanım: node scripts/kilavuz/pdf.mjs
import { createRequire } from "node:module";
// Playwright proje bağımlılığı değildir; genel kurulumdan (NODE_PATH) yüklenir.
const { chromium } = createRequire(import.meta.url)("playwright");
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

const kok = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const html = path.join(kok, "public/kilavuz/index.html");
const cikti = path.join(kok, "public/kilavuz/fynda-crm-kullanim-kilavuzu.pdf");

const footer = `<div style="width:100%;font-family:Inter,Arial,sans-serif;font-size:7.5pt;color:#5B6478;padding:0 16mm;display:flex;justify-content:space-between;">
  <span>Fynda CRM · Kullanım Kılavuzu · Sürüm 2.0</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`;

const tarayici = await chromium.launch();
const sayfa = await tarayici.newPage();
await sayfa.goto("file://" + html, { waitUntil: "networkidle" });
await sayfa.emulateMedia({ media: "print" });
await sayfa.evaluate(() => document.fonts.ready);

const yazdir = (yol) =>
  sayfa.pdf({ path: yol, format: "A4", printBackground: true, preferCSSPageSize: true, displayHeaderFooter: true, headerTemplate: "<div></div>", footerTemplate: footer, outline: true, tagged: true });

const gecici = path.join(os.tmpdir(), "kilavuz-gecici.pdf");
await yazdir(gecici);

// Her içindekiler hedefinin başlık metnini al, PDF metninde ilk geçtiği sayfayı bul.
const hedefler = await sayfa.evaluate(() =>
  [...document.querySelectorAll(".sy[data-sayfa]")].map((s) => {
    const id = s.dataset.sayfa;
    const el = document.getElementById(id);
    // Kısımlar yeni sayfada başlar: "3 Yönetici" sayfanın başında aranır.
    const bolum = el.matches("section");
    const b = bolum ? el.querySelector("h2") : el;
    const no = bolum ? (el.querySelector(".kisim .ust-yazi")?.textContent ?? "").toLocaleUpperCase("tr") + " " + (el.querySelector(".kisim .no")?.textContent ?? "") : "";
    return { id, bolum, metin: (no + " " + b.textContent).replace(/\s+/g, " ").trim() };
  }),
);
const metin = execFileSync("pdftotext", ["-layout", gecici, "-"], { encoding: "utf8" });
const sayfalar = metin.split("\f").map((s) => s.replace(/\s+/g, " "));
// İçindekiler, "Kontrol listeleri" satırıyla biter; aramaya sonraki sayfadan başlanır.
const tocSon = sayfalar.findIndex((s, i) => i > 0 && s.includes("Kontrol listeleri")) + 1;
const bul = (m, bolum) => {
  const kacis = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s*");
  const [, no, baslik] = bolum ? [null, null, m] : m.match(/^(\d+\.\d+)?\s*(.*)$/);
  const desen = new RegExp((no ? kacis(no) + "\\s*" : "") + kacis(baslik));
  for (let i = Math.max(tocSon, 2); i < sayfalar.length; i++) if (desen.test(bolum ? sayfalar[i].slice(0, 160) : sayfalar[i])) return i + 1;
  return null;
};
const numaralar = Object.fromEntries(hedefler.map((h) => [h.id, bul(h.metin, h.bolum)]));
const eksik = Object.entries(numaralar).filter(([, n]) => !n);
if (eksik.length) console.warn("Sayfası bulunamayan başlıklar:", eksik.map(([i]) => i).join(", "));
await sayfa.evaluate((n) => document.querySelectorAll(".sy[data-sayfa]").forEach((s) => (s.textContent = n[s.dataset.sayfa] ?? "")), numaralar);
await yazdir(cikti);
await tarayici.close();
fs.rmSync(gecici, { force: true });
// Ekran görüntüleri ham gömülür; JPEG'e çevirerek dosyayı ~%60 küçült (pypdf yoksa atlanır).
try {
  execFileSync("python3", [path.join(kok, "scripts/kilavuz/sikistir.py"), cikti], { stdio: "inherit" });
} catch {
  console.warn("Sıkıştırma atlandı (python3 + pypdf gerekir).");
}
console.log("PDF hazır:", path.relative(kok, cikti), `(${sayfalar.length - 1} sayfa)`, numaralar);
