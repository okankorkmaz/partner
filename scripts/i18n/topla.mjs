// Arayüz metinlerini toplar ve sözlükte karşılığı olmayanları listeler.
// Kullanım: node scripts/i18n/topla.mjs [--dil en|it|fr|pl|de|uz] [--json] [--sql]
//   --dil   denetlenecek sözlük (varsayılan en; src/lib/i18n/sozluk-<dil>.ts)
//   --json  eksikleri JSON dizisi olarak yazar
//   --sql   supabase/migrations içindeki kullanıcıya dönen metinleri (hata, bildirim, aşama adları) de tarar
import ts from "typescript";
import fs from "node:fs";
import path from "node:path";

const kok = process.cwd();
const json = process.argv.includes("--json");
const sqlTara = process.argv.includes("--sql");

const dilSira = process.argv.indexOf("--dil");
const dil = dilSira > 0 ? process.argv[dilSira + 1] : "en";
const sozlukKaynak = fs.readFileSync(path.join(kok, `src/lib/i18n/sozluk-${dil}.ts`), "utf8");
const sozluk = new Set();
{
  const sf = ts.createSourceFile("s.ts", sozlukKaynak, ts.ScriptTarget.Latest, true);
  const gez = (d) => {
    if (ts.isPropertyAssignment(d) && (ts.isStringLiteral(d.name) || ts.isIdentifier(d.name))) sozluk.add(d.name.text);
    ts.forEachChild(d, gez);
  };
  gez(sf);
}

const TR = /[çğıöşüÇĞİÖŞÜ]/;
const HARF = /\p{L}/u;
const KOD_CAGRILARI = new Set([
  "select", "eq", "neq", "in", "is", "from", "rpc", "order", "or", "not", "filter", "match", "ilike", "like", "gte", "lte", "gt", "lt",
  "contains", "upload", "remove", "createSignedUrl", "getPublicUrl", "revalidatePath", "revalidateTag", "updateTag", "redirect", "get", "set",
  "delete", "has", "getAll", "startsWith", "endsWith", "includes", "split", "join", "replace", "replaceAll", "padStart", "test", "querySelector",
  "getElementById", "addEventListener", "removeEventListener", "toLocaleLowerCase", "toLocaleUpperCase", "localeCompare", "require", "fetch", "single",
  "maybeSingle", "range", "limit", "textSearch", "append", "useState", "Error", "createElement", "setAttribute", "getItem", "setItem", "removeItem",
]);
const KOD_NITELIKLERI = new Set(["className", "id", "htmlFor", "name", "type", "href", "src", "key", "role", "method", "action", "autoComplete", "inputMode", "pattern", "target", "rel", "form", "accept", "viewBox", "d", "fill", "stroke", "strokeWidth", "value", "defaultValue", "ikon", "renk", "yol", "sinif", "tur", "durum", "variant", "boyut", "points", "transform", "textAnchor", "dominantBaseline", "fontFamily", "enterKeyHint", "capture", "dir", "lang", "sizes", "media", "as", "encType", "data-testid", "aria-controls", "aria-labelledby", "aria-describedby", "aria-current", "aria-live", "aria-hidden", "aria-expanded", "aria-haspopup", "aria-pressed", "aria-selected", "aria-checked", "aria-modal", "aria-disabled", "aria-invalid", "aria-required", "aria-orientation", "aria-sort"]);

/** Metin arayüz metni gibi mi görünüyor? */
function arayuzMetni(s) {
  const t = s.trim();
  if (!t || !HARF.test(t)) return false;
  if (/^(https?:|\/|#|\.|@|mailto:|tel:)/.test(t)) return false;
  if (/^[a-z0-9_\-:.\[\]#\/%()!&>~*+=,]+$/.test(t)) return false; // anahtar, sınıf
  if (/^[\w\-:.\[\]#\/%()!&>~*+=,]+( [\w\-:.\[\]#\/%()!&>~*+=,]+)+$/.test(t) && !TR.test(t) && /(^|\s)(flex|grid|text-|bg-|px-|py-|p-|m-|mt-|mb-|w-|h-|border|rounded|gap-|items-|justify-|font-|hidden|block|inline|absolute|relative|sm:|lg:|md:|hover:|btn|tag|inp|card|t-)/.test(t)) return false;
  if (/^[A-Z_]+$/.test(t) && t.length > 1 && !TR.test(t)) return false; // SABIT
  if (/^(image|application|text)\//.test(t)) return false;
  if (/^[A-Z]{3}$/.test(t)) return false; // TRY/EUR
  return true;
}

function sablonDeseni(d) {
  // `${a} gün önce` → "{0} gün önce"
  let s = d.head.text;
  d.templateSpans.forEach((sp, i) => (s += `{${i}}` + sp.literal.text));
  return s;
}

const bulunan = new Map(); // metin → ilk konum
const ekle = (m, yer) => {
  const t = m.trim().replace(/\s+/g, " ");
  if (!arayuzMetni(t)) return;
  if (/^\{\d\}( \{\d\})*$/.test(t)) return;
  if (!bulunan.has(t)) bulunan.set(t, yer);
};

function dosyaTara(dosya) {
  const kaynak = fs.readFileSync(dosya, "utf8");
  const sf = ts.createSourceFile(dosya, kaynak, ts.ScriptTarget.Latest, true, dosya.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const yer = (d) => `${path.relative(kok, dosya)}:${sf.getLineAndCharacterOfPosition(d.getStart(sf)).line + 1}`;
  const kodBaglami = (d) => {
    const u = d.parent;
    if (!u) return false;
    if (ts.isImportDeclaration(u) || ts.isExportDeclaration(u) || ts.isExternalModuleReference(u)) return true;
    if (ts.isLiteralTypeNode(u)) return true;
    if (ts.isPropertyAssignment(u) && u.name === d) return true;
    if (ts.isElementAccessExpression(u) && u.argumentExpression === d) return true;
    if (ts.isCaseClause(u)) return true;
    if (ts.isBinaryExpression(u) && [ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken, ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsToken, ts.SyntaxKind.InKeyword].includes(u.operatorToken.kind)) return true;
    if (ts.isJsxAttribute(u) && KOD_NITELIKLERI.has(u.name.getText(sf))) return true;
    if (ts.isCallExpression(u)) {
      const c = u.expression;
      const ad = ts.isPropertyAccessExpression(c) ? c.name.text : ts.isIdentifier(c) ? c.text : "";
      if (KOD_CAGRILARI.has(ad) && ad !== "cevir") return true;
      if (ad === "cn" || ad === "clsx") return true;
    }
    if (ts.isNewExpression(u) && /Date|RegExp|URL|Intl|Error/.test(u.expression.getText(sf))) return true;
    return false;
  };
  const gez = (d) => {
    if (ts.isStringLiteral(d) || ts.isNoSubstitutionTemplateLiteral(d)) {
      if (!kodBaglami(d)) ekle(d.text, yer(d));
    } else if (ts.isTemplateExpression(d)) {
      const parcalar = [d.head.text, ...d.templateSpans.map((s) => s.literal.text)].join(" ");
      if (HARF.test(parcalar) && !kodBaglami(d)) {
        // sınıf adı şablonları elenir
        if (!(ts.isJsxExpression(d.parent) && ts.isJsxAttribute(d.parent.parent) && KOD_NITELIKLERI.has(d.parent.parent.name.getText(sf)))) ekle(sablonDeseni(d), yer(d));
      }
    } else if (ts.isBinaryExpression(d) && d.operatorToken.kind === ts.SyntaxKind.PlusToken && !ts.isBinaryExpression(d.parent)) {
      // "Toplam " + n + " kayıt"
      const parcalar = [];
      const ac = (x) => (ts.isBinaryExpression(x) && x.operatorToken.kind === ts.SyntaxKind.PlusToken ? (ac(x.left), ac(x.right)) : parcalar.push(x));
      ac(d);
      if (parcalar.some((p) => ts.isStringLiteral(p) && HARF.test(p.text)) && parcalar.some((p) => !ts.isStringLiteral(p))) {
        let i = 0;
        ekle(parcalar.map((p) => (ts.isStringLiteral(p) ? p.text : `{${i++}}`)).join(""), yer(d));
      }
    }
    ts.forEachChild(d, gez);
  };
  gez(sf);
}

const tara = (k) => {
  for (const g of fs.readdirSync(k, { withFileTypes: true })) {
    const p = path.join(k, g.name);
    if (g.isDirectory()) tara(p);
    else if (/\.(ts|tsx)$/.test(g.name) && !p.includes("lib/i18n")) dosyaTara(p);
  }
};
tara(path.join(kok, "src"));

if (sqlTara) {
  const dizin = path.join(kok, "supabase/migrations");
  for (const f of fs.readdirSync(dizin).sort()) {
    const s = fs.readFileSync(path.join(dizin, f), "utf8").replace(/--[^\n]*/g, "");
    // 'metin' || x || 'metin'  ve  format('… %s …')
    const re = /'((?:[^']|'')*)'/g;
    let m;
    while ((m = re.exec(s))) {
      const t = m[1].replace(/''/g, "'");
      if (TR.test(t) || /^[A-ZÇĞİÖŞÜ][a-zçğıöşü]+( [^\s]+)+/.test(t)) ekle(t.replace(/%s/g, "{0}"), `${f}`);
    }
  }
}

const eksik = [...bulunan].filter(([m]) => !sozluk.has(m));
if (json) console.log(JSON.stringify(eksik.map(([m]) => m), null, 0));
else {
  for (const [m, y] of eksik) console.log(`${y}\t${m}`);
  console.error(`${bulunan.size} metin, ${eksik.length} çevirisi eksik (${dil})`);
}
