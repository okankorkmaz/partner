"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import { Copy, Download, Printer, QrCode, RefreshCw } from "lucide-react";
import { qrKoduYenile } from "@/lib/eylemler/ortak";
import { useMarka } from "@/components/MarkaSaglayici";
import { aktifDil, cevir } from "@/lib/i18n";
import { KATEGORILER, KATEGORI_ADI, KATEGORI_AFIS, type Kategori } from "@/lib/estetik";

const LACIVERT = "#0F1E3D";

function kacis(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/**
 * İş ortağına özel QR kod kartı: görüntüle, PNG indir, afiş olarak yazdır, bağlantıyı kopyala.
 * QR kod tarayıcıda üretilir (harici servis yok).
 */
export function QrKodu({
  kod,
  ortak,
  yenilenecekOrtak,
  baslik = "Başvuru QR kodu",
  aciklama = "Hasta bu kodu telefon kamerasıyla okutup formu doldurduğunda başvuru size bağlı olarak sisteme düşer.",
}: {
  kod: string;
  ortak: string;
  /** Yönetici için: verilirse "Kodu Yenile" düğmesi görünür (eski QR geçersiz olur). */
  yenilenecekOrtak?: string;
  baslik?: string;
  aciklama?: string;
}) {
  const router = useRouter();
  const marka = useMarka();
  const [adres, setAdres] = useState("");
  const [svg, setSvg] = useState("");
  const [png, setPng] = useState("");
  const [mesaj, setMesaj] = useState("");
  const [onay, setOnay] = useState(false);
  // Boş: hasta formda işlemi kendisi seçer; dolu: form doğrudan o kategoriyle açılır
  const [kategori, setKategori] = useState<Kategori | "">("");
  const [bekliyor, baslat] = useTransition();

  useEffect(() => {
    const a = `${window.location.origin}/basvuru/${kod}${kategori ? `?k=${kategori}` : ""}`;
    let iptal = false;
    Promise.all([
      QRCode.toString(a, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: LACIVERT, light: "#FFFFFF" } }),
      QRCode.toDataURL(a, { width: 1024, margin: 2, errorCorrectionLevel: "M", color: { dark: LACIVERT, light: "#FFFFFF" } }),
    ]).then(([s, p]) => {
      if (iptal) return;
      setAdres(a);
      setSvg(s);
      setPng(p);
    });
    return () => {
      iptal = true;
    };
  }, [kod, kategori]);

  const dosyaAdi = `qr-${ortak.toLocaleLowerCase("tr-TR").replace(/[^a-z0-9çğıöşü]+/gi, "-").replace(/^-|-$/g, "") || "is-ortagi"}${kategori ? `-${kategori}` : ""}.png`;
  const afis = kategori ? KATEGORI_AFIS[kategori] : "Ücretsiz ön değerlendirme";

  const yazdir = () => {
    const w = window.open("", "_blank", "width=720,height=960");
    if (!w) return setMesaj("Yazdırma penceresi açılamadı. Tarayıcınızın açılır pencere iznini kontrol edin.");
    w.document.write(`<!doctype html><html lang="${aktifDil()}"><head><meta charset="utf-8"><title>${kacis(cevir("QR Kod"))} – ${kacis(ortak)}</title>
<style>@page{size:A5;margin:12mm}body{font-family:system-ui,sans-serif;color:${LACIVERT};text-align:center;margin:0;padding:24px}
h1{font-size:26px;margin:0 0 6px}p{margin:0 0 6px;font-size:15px;line-height:1.5;color:#46516A}.qr{width:300px;height:300px;margin:22px auto;padding:14px;border:3px solid #C9A86A;border-radius:18px}
.qr img{width:100%;height:100%}.alt{font-size:13px;color:#8A93A6;margin-top:14px}.marka{font-weight:800;font-size:18px;letter-spacing:.3px;margin-bottom:18px}</style></head>
<body><div class="marka">${kacis(marka)}</div><h1>${kacis(cevir(afis))}</h1><p>${kacis(cevir("Telefonunuzun kamerasıyla okutun, formu doldurun."))}</p><p>${kacis(cevir("Uzman ekibimiz sizi arasın."))}</p>
<div class="qr"><img src="${png}" alt="${kacis(cevir("QR kod"))}"></div><p><strong>${kacis(ortak)}</strong></p><p class="alt">${kacis(adres)}</p>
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

  const kodYenile = () =>
    baslat(async () => {
      const r = await qrKoduYenile(yenilenecekOrtak!);
      setOnay(false);
      if ("hata" in r) return setMesaj(r.hata);
      setMesaj("Yeni QR kod oluşturuldu. Eski QR kod artık çalışmaz.");
      router.refresh();
    });

  return (
    <section className="card p-5" aria-labelledby="qr-baslik">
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
          <div>
            <h2 id="qr-baslik" className="m-0 mb-1 text-base font-semibold">
              {cevir(baslik)}
            </h2>
            <p className="m-0 text-sm leading-relaxed text-soluk">{cevir(aciklama)}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="text-xs font-semibold text-ikincil" htmlFor="qr-kategori">
              {cevir("QR'ın açacağı işlem")}
            </label>
            <select id="qr-kategori" className="inp h-8 w-auto py-0 text-xs" value={kategori} onChange={(e) => setKategori(e.target.value as Kategori | "")}>
              <option value="">{cevir("Hasta seçsin (tüm işlemler)")}</option>
              {KATEGORILER.map((k) => (
                <option key={k} value={k}>
                  {cevir(KATEGORI_ADI[k])}
                </option>
              ))}
            </select>
          </div>
          <p className="m-0 break-all rounded-lg bg-zemin px-3 py-2 font-mono text-xs text-metin">{cevir(adres || "…")}</p>
          <div className="flex flex-wrap gap-2">
            <a className="btn btn-s btn-sm" href={png || undefined} download={dosyaAdi} aria-disabled={!png}>
              <Download />
              {cevir("PNG İndir")}
            </a>
            <button className="btn btn-s btn-sm" type="button" onClick={yazdir} disabled={!png}>
              <Printer />
              {cevir("Yazdır")}
            </button>
            <button className="btn btn-s btn-sm" type="button" onClick={kopyala} disabled={!adres}>
              <Copy />
              {cevir("Bağlantıyı Kopyala")}
            </button>
            {yenilenecekOrtak &&
              (onay ? (
                <span className="inline-flex items-center gap-2 text-xs">
                  {cevir("Eski QR geçersiz olacak.")}
                  <button className="btn btn-p btn-sm" type="button" onClick={kodYenile} disabled={bekliyor}>
                    {cevir("Onayla")}
                  </button>
                  <button className="btn btn-t btn-sm" type="button" onClick={() => setOnay(false)}>
                    {cevir("Vazgeç")}
                  </button>
                </span>
              ) : (
                <button className="btn btn-t btn-sm" type="button" onClick={() => setOnay(true)}>
                  <RefreshCw />
                  {cevir("Kodu Yenile")}
                </button>
              ))}
          </div>
          {mesaj && (
            <p role="status" className="m-0 text-xs text-soluk">
              {cevir(mesaj)}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
