"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Copy, Download, Printer, QrCode } from "lucide-react";
import { useMarka } from "@/components/MarkaSaglayici";
import { aktifDil, cevir } from "@/lib/i18n";
import { VARSAYILAN_KLINIK_KODU } from "@/lib/klinik";

const LACIVERT = "#0F1E3D";

function kacis(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** "Kadıköy Aralık" → "kadikoy-aralik" (bağlantıda güvenli kaynak etiketi) */
export function kaynakEtiketi(s: string) {
  const harf: Record<string, string> = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u", â: "a", î: "i", û: "u" };
  return s
    .toLocaleLowerCase("tr-TR")
    .replace(/[çğıöşüâîû]/g, (c) => harf[c] ?? c)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

/**
 * Broşüre basılacak genel iş ortağı üyelik QR kodu. İsteğe bağlı kaynak etiketi bağlantıya
 * eklenir (?kaynak=...) ve adayın hangi broşürden / bölgeden geldiği listede görünür.
 * QR kod tarayıcıda üretilir (harici servis yok).
 */
export function BrosurQrKodu({ klinikKodu = null }: { klinikKodu?: string | null }) {
  const marka = useMarka();
  const [etiket, setEtiket] = useState("");
  const [adres, setAdres] = useState("");
  const [svg, setSvg] = useState("");
  const [png, setPng] = useState("");
  const [mesaj, setMesaj] = useState("");
  const kaynak = kaynakEtiketi(etiket);

  useEffect(() => {
    // Başvurunun hangi kliniğe düşeceği ?klinik= ile belirlenir. 1 numaralı klinikte eklenmez
    // (daha önce basılmış broşürlerdeki bağlantı aynı kalır).
    const parametre = new URLSearchParams();
    if (klinikKodu && klinikKodu !== VARSAYILAN_KLINIK_KODU) parametre.set("klinik", klinikKodu);
    if (kaynak) parametre.set("kaynak", kaynak);
    const sorgu = parametre.toString();
    const a = `${window.location.origin}/partner-basvuru${sorgu ? `?${sorgu}` : ""}`;
    let iptal = false;
    Promise.all([
      QRCode.toString(a, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: LACIVERT, light: "#FFFFFF" } }),
      QRCode.toDataURL(a, { width: 1500, margin: 2, errorCorrectionLevel: "M", color: { dark: LACIVERT, light: "#FFFFFF" } }),
    ]).then(([s, p]) => {
      if (iptal) return;
      setAdres(a);
      setSvg(s);
      setPng(p);
    });
    return () => {
      iptal = true;
    };
  }, [kaynak, klinikKodu]);

  const svgIndir = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    a.download = `partner-basvuru-qr${kaynak ? `-${kaynak}` : ""}.svg`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const yazdir = () => {
    const w = window.open("", "_blank", "width=720,height=960");
    if (!w) return setMesaj("Yazdırma penceresi açılamadı. Tarayıcınızın açılır pencere iznini kontrol edin.");
    w.document.write(`<!doctype html><html lang="${aktifDil()}"><head><meta charset="utf-8"><title>${kacis(cevir("İş ortağı üyelik QR kodu"))}</title>
<style>@page{size:A5;margin:12mm}body{font-family:system-ui,sans-serif;color:${LACIVERT};text-align:center;margin:0;padding:24px}
h1{font-size:28px;margin:0 0 8px}p{margin:0 0 6px;font-size:15px;line-height:1.5;color:#46516A}.qr{width:300px;height:300px;margin:22px auto;padding:14px;border:3px solid #C9A86A;border-radius:18px}
.qr img{width:100%;height:100%}.alt{font-size:12px;color:#8A93A6;margin-top:14px}.marka{font-weight:800;font-size:18px;letter-spacing:.3px;margin-bottom:18px}</style></head>
<body><div class="marka">${kacis(marka)}</div><h1>${kacis(cevir("Partnerimiz olun"))}</h1><p>${kacis(cevir("Üye olun, kendi QR kodunuzu alın, her başarılı işlemden komisyon kazanın."))}</p><p>${kacis(cevir("QR kodu telefonunuzun kamerasıyla okutun, bilgilerinizi girip şifrenizi belirleyin."))}</p>
<div class="qr"><img src="${png}" alt="${kacis(cevir("QR kod"))}"></div><p class="alt">${kacis(adres)}</p>
<script>window.onload=function(){window.focus();window.print();}</script></body></html>`);
    w.document.close();
  };

  const kopyala = async () => {
    try {
      await navigator.clipboard.writeText(adres);
      setMesaj("Bağlantı kopyalandı.");
    } catch {
      setMesaj(adres);
    }
  };

  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
      <div className="mx-auto h-[168px] w-[168px] flex-none rounded-xl border-2 border-altin-500 bg-white p-2 sm:mx-0" aria-label={cevir("QR kod")}>
        {svg ? (
          <div className="h-full w-full [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
        ) : (
          <div className="grid h-full w-full place-items-center text-silik">
            <QrCode className="h-10 w-10" />
          </div>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <p className="m-0 text-sm leading-relaxed text-soluk">
          {cevir("Bu kodu okutan işletme kendi iş ortağı üyeliğini açar, şifresini belirler ve kendi QR kodunu hemen alır. Size bildirim gelir; komisyon anlaşmasını sonradan girersiniz. Tüm broşürlerde aynı kodu kullanabilirsiniz.")}
        </p>
        <div>
          <label className="lbl" htmlFor="bq-kaynak">
            {cevir("Kaynak etiketi ")}<span className="font-normal text-soluk">{cevir("(isteğe bağlı)")}</span>
          </label>
          <input id="bq-kaynak" className="inp" maxLength={60} placeholder={cevir("Örn. Kadıköy Aralık")} value={etiket} onChange={(e) => setEtiket(e.target.value)} />
          <p className="hint">{cevir("Farklı bölge veya broşür baskıları için etiket yazarsanız adayın nereden geldiği listede görünür.")}</p>
        </div>
        <p className="m-0 break-all rounded-lg bg-zemin px-3 py-2 font-mono text-xs text-metin">{cevir(adres || "…")}</p>
        <div className="flex flex-wrap gap-2">
          <a className="btn btn-s btn-sm" href={png || undefined} download={`partner-basvuru-qr${kaynak ? `-${kaynak}` : ""}.png`} aria-disabled={!png}>
            <Download />
            {cevir("PNG İndir")}
          </a>
          <button className="btn btn-s btn-sm" type="button" onClick={svgIndir} disabled={!svg}>
            <Download />
            {cevir("SVG İndir (baskı)")}
          </button>
          <button className="btn btn-s btn-sm" type="button" onClick={yazdir} disabled={!png}>
            <Printer />
            {cevir("Yazdır")}
          </button>
          <button className="btn btn-s btn-sm" type="button" onClick={kopyala} disabled={!adres}>
            <Copy />
            {cevir("Bağlantıyı Kopyala")}
          </button>
        </div>
        {mesaj && (
          <p role="status" className="m-0 text-xs text-soluk">
            {cevir(mesaj)}
          </p>
        )}
      </div>
    </div>
  );
}
