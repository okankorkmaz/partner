// Tek seferlik dönüştürücü: JSX metinlerini cevir() ile sarar.
// Kullanım: node scripts/i18n/sar.mjs [dosya...]
import ts from "typescript";
import fs from "node:fs";
import path from "node:path";

const kok = process.cwd();
const yapi = ts.getParsedCommandLineOfConfigFile(path.join(kok, "tsconfig.json"), {}, { ...ts.sys, onUnRecoverableConfigFileDiagnostic: () => {} });
const dosyalar = yapi.fileNames.filter((f) => f.includes("/src/") && !f.includes("/lib/i18n/"));
const program = ts.createProgram(dosyalar, yapi.options);
const denetci = program.getTypeChecker();
const hedef = process.argv.slice(2).map((f) => path.resolve(f));

const HARF = /[A-Za-zÇĞİÖŞÜçğıöşüÂâÎîÛû]/;
const METIN_NITELIKLERI = new Set(["placeholder", "title", "alt", "aria-label", "aria-placeholder", "aria-roledescription", "aria-valuetext", "label"]);

const VARLIK = { nbsp: " ", amp: "&", quot: '"', lt: "<", gt: ">", apos: "'", middot: "·", rarr: "→", larr: "←", hellip: "…", ndash: "–", mdash: "—" };
const varlikCoz = (s) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, v) =>
    v[0] === "#" ? String.fromCodePoint(v[1] === "x" || v[1] === "X" ? parseInt(v.slice(2), 16) : Number(v.slice(1))) : (VARLIK[v] ?? m),
  );

/** Babel cleanJSXText: JSX'in boşluk kuralları. */
function jsxTemizle(ham) {
  const satirlar = ham.split(/\r\n|\n|\r/);
  let sonSatir = 0;
  satirlar.forEach((s, i) => /[^ \t]/.test(s) && (sonSatir = i));
  let sonuc = "";
  satirlar.forEach((satir, i) => {
    const ilk = i === 0;
    const son = i === satirlar.length - 1;
    let s = satir.replace(/\t/g, " ");
    if (!ilk) s = s.replace(/^[ ]+/, "");
    if (!son) s = s.replace(/[ ]+$/, "");
    if (s) {
      if (i !== sonSatir) s += " ";
      sonuc += s;
    }
  });
  return varlikCoz(sonuc);
}

function metinTuru(tip) {
  // "string" içeriyor mu (ReactNode dahil)?
  if (tip.flags & (ts.TypeFlags.Any | ts.TypeFlags.Unknown)) return "belirsiz";
  if (tip.flags & ts.TypeFlags.StringLike) return "metin";
  if (tip.isUnion()) {
    let metin = false;
    let nesne = false;
    for (const u of tip.types) {
      const r = metinTuru(u);
      if (r === "metin") metin = true;
      if (r === "nesne" || r === "belirsiz") nesne = true;
    }
    if (metin && !nesne) return "metin";
    if (metin) return "karisik";
    return nesne ? "nesne" : "yok";
  }
  if (tip.flags & (ts.TypeFlags.NumberLike | ts.TypeFlags.BooleanLike | ts.TypeFlags.Null | ts.TypeFlags.Undefined | ts.TypeFlags.Void | ts.TypeFlags.Never)) return "yok";
  return "nesne";
}

/** Birleştirilebilir değer: yalnız metin/sayı (öğe değil). */
function basitDeger(ifade) {
  const tip = denetci.getTypeAtLocation(ifade);
  const bak = (t) => {
    if (t.isUnion()) return t.types.every(bak);
    return !!(t.flags & (ts.TypeFlags.StringLike | ts.TypeFlags.NumberLike | ts.TypeFlags.Null | ts.TypeFlags.Undefined));
  };
  return bak(tip) && !icerirJsx(ifade);
}
function icerirJsx(d) {
  let var_ = false;
  const gez = (n) => {
    if (var_) return;
    if (ts.isJsxElement(n) || ts.isJsxSelfClosingElement(n) || ts.isJsxFragment(n)) var_ = true;
    else ts.forEachChild(n, gez);
  };
  gez(d);
  return var_;
}
const cevirCagrisi = (d) => ts.isCallExpression(d) && ts.isIdentifier(d.expression) && d.expression.text === "cevir";
const dize = (s) => JSON.stringify(s);

let toplam = 0;
for (const sf of program.getSourceFiles()) {
  if (!dosyalar.includes(sf.fileName)) continue;
  if (hedef.length && !hedef.includes(sf.fileName)) continue;
  if (!sf.fileName.endsWith(".tsx")) continue;
  const metin = sf.getFullText();
  const duzenlemeler = []; // {bas, son, yeni}
  const ekle = (bas, son, yeni) => duzenlemeler.push({ bas, son, yeni });
  const sar = (n) => {
    duzenlemeler.push({ bas: n.getStart(sf), son: n.getStart(sf), yeni: "cevir(", sarma: 1 });
    duzenlemeler.push({ bas: n.getEnd(), son: n.getEnd(), yeni: ")", sarma: 2 });
  };

  const ifadeIsle = (ifade) => {
    if (!ifade || cevirCagrisi(ifade)) return;
    if (ts.isParenthesizedExpression(ifade)) return ifadeIsle(ifade.expression);
    if (ts.isJsxElement(ifade) || ts.isJsxSelfClosingElement(ifade) || ts.isJsxFragment(ifade)) return;
    if ((ts.isStringLiteral(ifade) || ts.isNoSubstitutionTemplateLiteral(ifade)) && !HARF.test(ifade.text)) return;
    if (icerirJsx(ifade)) {
      if (ts.isConditionalExpression(ifade)) {
        ifadeIsle(ifade.whenTrue);
        ifadeIsle(ifade.whenFalse);
      } else if (ts.isBinaryExpression(ifade)) {
        const op = ifade.operatorToken.kind;
        if (op === ts.SyntaxKind.AmpersandAmpersandToken) ifadeIsle(ifade.right);
        else if (op === ts.SyntaxKind.BarBarToken || op === ts.SyntaxKind.QuestionQuestionToken) {
          ifadeIsle(ifade.left);
          ifadeIsle(ifade.right);
        }
      }
      return;
    }
    if (ts.isCallExpression(ifade) && ts.isPropertyAccessExpression(ifade.expression) && ifade.expression.name.text === "map") return;
    const tur = metinTuru(denetci.getTypeAtLocation(ifade));
    if (tur === "metin" || tur === "karisik" || tur === "belirsiz") sar(ifade);
  };
  /** JsxText'i değiştirir; satır sonu içeren baş/son boşlukları yerinde bırakır. */
  const metinDegistir = (c, yeni) => {
    const ham = c.getFullText();
    const bas = ham.match(/^\s*/)[0];
    const son = ham.match(/\s*$/)[0];
    const b = bas.includes("\n") ? bas.length : 0;
    const s = son.includes("\n") && son.length < ham.length ? son.length : 0;
    ekle(c.getFullStart() + b, c.getEnd() - s, yeni);
  };
  const cocuklariIsle = (cocuklar) => {
    // Birleştirme: metin + basit ifadeler aynı cümlede
    const anlamli = cocuklar.filter((c) => !(ts.isJsxText(c) && c.containsOnlyTriviaWhiteSpaces));
    const metinVar = anlamli.some((c) => ts.isJsxText(c) && HARF.test(jsxTemizle(c.getFullText())));
    const ifadeler = anlamli.filter((c) => ts.isJsxExpression(c));
    const birlesebilir =
      metinVar &&
      ifadeler.length > 0 &&
      anlamli.every((c) => ts.isJsxText(c) || (ts.isJsxExpression(c) && c.expression && !cevirCagrisi(c.expression) && basitDeger(c.expression)));
    if (birlesebilir) {
      let kalip = "";
      const args = [];
      for (const c of cocuklar) {
        if (ts.isJsxText(c)) kalip += jsxTemizle(c.getFullText());
        else {
          kalip += `{${args.length}}`;
          args.push(c.expression.getText(sf));
        }
      }
      const ilk = cocuklar[0];
      const son = cocuklar[cocuklar.length - 1];
      let bas = ilk.getFullStart();
      let bitis = son.getEnd();
      if (ts.isJsxText(ilk)) {
        const w = ilk.getFullText().match(/^\s*/)[0];
        if (w.includes("\n")) bas += w.length;
      }
      if (ts.isJsxText(son)) {
        const w = son.getFullText().match(/\s*$/)[0];
        if (w.includes("\n")) bitis -= w.length;
      }
      ekle(bas, bitis, `{cevir(${dize(kalip)}, ${args.join(", ")})}`);
      return true;
    }
    for (const c of cocuklar) {
      if (ts.isJsxText(c)) {
        const temiz = jsxTemizle(c.getFullText());
        if (!HARF.test(temiz)) continue;
        metinDegistir(c, `{cevir(${dize(temiz)})}`);
      } else if (ts.isJsxExpression(c) && c.expression) {
        const ifade = c.expression;
        if (cevirCagrisi(ifade) || ts.isJsxElement(ifade) || ts.isJsxSelfClosingElement(ifade) || ts.isJsxFragment(ifade)) continue;
        ifadeIsle(ifade);
      }
    }
    return false;
  };

  const gez = (d) => {
    if (ts.isJsxElement(d)) {
      const etiket = d.openingElement.tagName.getText(sf);
      if (etiket !== "style" && etiket !== "script") cocuklariIsle(d.children);
    } else if (ts.isJsxFragment(d)) cocuklariIsle(d.children);
    if (ts.isJsxAttribute(d)) {
      const ad = d.name.getText(sf);
      const ogeAdi = d.parent.parent.tagName.getText(sf);
      if (METIN_NITELIKLERI.has(ad) && /^[a-z]/.test(ogeAdi) && d.initializer) {
        const ilk = d.initializer;
        if (ts.isStringLiteral(ilk)) {
          if (HARF.test(ilk.text)) ekle(ilk.getStart(sf), ilk.getEnd(), `{cevir(${dize(ilk.text)})}`);
        } else if (ts.isJsxExpression(ilk) && ilk.expression && !cevirCagrisi(ilk.expression)) {
          const tur = metinTuru(denetci.getTypeAtLocation(ilk.expression));
          if (tur !== "yok" && tur !== "nesne") sar(ilk.expression);
        }
      }
    }
    // confirm("…") / alert("…")
    if (ts.isCallExpression(d)) {
      const c = d.expression.getText(sf);
      if (/^(window\.)?(confirm|alert)$/.test(c) && d.arguments[0] && !cevirCagrisi(d.arguments[0]))
        sar(d.arguments[0]);
    }
    ts.forEachChild(d, gez);
  };
  gez(sf);
  if (!duzenlemeler.length) continue;

  // Değiştirmelerin içine düşen düzenlemeler atılır; sarmalar (ekleme) birbirini bozmaz.
  const degistirmeler = duzenlemeler.filter((d) => !d.sarma);
  const secilen = duzenlemeler.filter(
    (d) => !degistirmeler.some((r) => r !== d && ((d.sarma ? d.bas > r.bas && d.bas < r.son : d.bas >= r.bas && d.son <= r.son && (d.bas > r.bas || d.son < r.son)))),
  );
  // Sondan başa uygula; aynı konumda kapanış ")" açılıştan önce gelir.
  secilen.sort((a, b) => b.bas - a.bas || (a.sarma === 1 ? 1 : 0) - (b.sarma === 1 ? 1 : 0));
  let yeni = metin;
  for (const d of secilen) yeni = yeni.slice(0, d.bas) + d.yeni + yeni.slice(d.son);
  // içe aktarma
  if (!/import \{[^}]*\bcevir\b[^}]*\} from "@\/lib\/i18n"/.test(yeni)) {
    const satirlar = yeni.split("\n");
    let son = -1;
    let i = 0;
    for (; i < satirlar.length; i++) {
      const s = satirlar[i];
      if (/^import /.test(s)) {
        let j = i;
        while (!/from ["'][^"']+["'];?\s*$|^import ["'][^"']+["'];?\s*$/.test(satirlar[j])) j++;
        son = j;
        i = j;
      } else if (s.trim() && !/^["']use (client|server)["'];?$/.test(s.trim()) && !s.startsWith("//") && !s.startsWith("/*") && !s.startsWith(" *")) break;
    }
    const ekSatir = 'import { cevir } from "@/lib/i18n";';
    if (son >= 0) satirlar.splice(son + 1, 0, ekSatir);
    else {
      const k = satirlar.findIndex((s) => /^["']use client["']/.test(s.trim()));
      satirlar.splice(k + 1, 0, k >= 0 ? "\n" + ekSatir : ekSatir);
    }
    yeni = satirlar.join("\n");
  }
  fs.writeFileSync(sf.fileName, yeni);
  toplam += secilen.length;
  console.log(`${path.relative(kok, sf.fileName)}: ${secilen.length}`);
}
console.log("toplam", toplam);
