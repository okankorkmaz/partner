"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { MoreHorizontal } from "lucide-react";
import { musteriDurumDegistir } from "@/lib/eylemler/musteri";
import { AcilirMenu, Pencere, useAcilir, useBilgi } from "@/components/pencere";
import { cevir } from "@/lib/i18n";

type Islem = "pasif" | "aktif" | "arsiv" | "geri";

const METIN: Record<Islem, { baslik: (ad: string) => string; aciklama: string; dugme: string; bilgi: string; hedef: "aktif" | "pasif" | "arsiv" }> = {
  pasif: {
    baslik: (ad) => `${ad} pasife alınsın mı?`,
    aciklama: "Kayıt listede kalır ancak yeni satış süreci, randevu ve teklif oluşturulamaz. İstediğiniz zaman aktife alabilirsiniz.",
    dugme: "Pasife Al",
    bilgi: "Müşteri pasife alındı",
    hedef: "pasif",
  },
  aktif: {
    baslik: (ad) => `${ad} aktife alınsın mı?`,
    aciklama: "Müşteri için yeniden işlem yapılabilir.",
    dugme: "Aktife Al",
    bilgi: "Müşteri aktife alındı",
    hedef: "aktif",
  },
  arsiv: {
    baslik: (ad) => `${ad} arşive taşınsın mı?`,
    aciklama: "Müşteri tüm listelerden kaldırılır ve yalnızca Arşiv sekmesinde görünür. Satış süreçleri, ödemeler ve işlem geçmişi silinmez.",
    dugme: "Arşive Taşı",
    bilgi: "Müşteri arşive taşındı",
    hedef: "arsiv",
  },
  geri: {
    baslik: (ad) => `${ad} arşivden çıkarılsın mı?`,
    aciklama: "Müşteri aktif listeye geri döner.",
    dugme: "Arşivden Çıkar",
    bilgi: "Müşteri arşivden çıkarıldı",
    hedef: "aktif",
  },
};

/** Müşteri satırındaki işlem menüsü ve durum değiştirme onayı. */
export function SatirMenusu({ id, ad, durum, yonetici, detay }: { id: string; ad: string; durum: string; yonetici: boolean; detay?: boolean }) {
  const { acik: menuAcik, setAcik: setMenuAcik, ref: menuRef, menuRef: acilirRef } = useAcilir<HTMLDivElement>();
  const [islem, setIslem] = useState<Islem | null>(null);
  const [gerekce, setGerekce] = useState("");
  const [hata, setHata] = useState("");
  const [bekliyor, baslat] = useTransition();
  const bilgi = useBilgi();

  const sor = (i: Islem) => {
    setMenuAcik(false);
    setGerekce("");
    setHata("");
    setIslem(i);
  };
  const m = islem ? METIN[islem] : null;
  const gerekceGerekli = m?.hedef !== "aktif";

  return (
    <div ref={menuRef} className="inline-block">
      <button
        className={detay ? "btn btn-s btn-ikon" : "btn btn-t btn-sm btn-ikon"}
        type="button"
        aria-label={cevir(detay ? "Diğer işlemler" : `${ad} için işlemler`)}
        aria-expanded={menuAcik}
        onClick={() => setMenuAcik(!menuAcik)}
      >
        <MoreHorizontal />
      </button>
      {menuAcik && (
        <AcilirMenu capa={menuRef} menuRef={acilirRef} genislik={210}>
          {!detay && (
            <>
              <Link className="mi" role="menuitem" href={`/musteriler/${id}`}>
                {cevir("Müşteri kartını aç")}
              </Link>
              <Link className="mi" role="menuitem" href={`/musteriler/${id}?sekme=gorevler&yeni=1`}>
                {cevir("Görev ekle")}
              </Link>
              <Link className="mi" role="menuitem" href={`/musteriler/${id}?sekme=gorusmeler`}>
                {cevir("Görüşme ekle")}
              </Link>
            </>
          )}
          {durum !== "arsiv" && (
            <>
              {!detay && <div className="my-1.5 h-px bg-cizgi-acik" />}
              <button className="mi" role="menuitem" type="button" onClick={() => sor(durum === "pasif" ? "aktif" : "pasif")}>
                {cevir(durum === "pasif" ? "Aktife al" : "Pasife al")}
              </button>
            </>
          )}
          {yonetici && (
            <button className="mi text-hata" role="menuitem" type="button" onClick={() => sor(durum === "arsiv" ? "geri" : "arsiv")}>
              {cevir(durum === "arsiv" ? "Arşivden çıkar" : "Arşive taşı")}
            </button>
          )}
        </AcilirMenu>
      )}
      <Pencere
        acik={!!m}
        kapat={() => !bekliyor && setIslem(null)}
        baslik={m?.baslik(ad) ?? ""}
        aciklama={m?.aciklama}
        altKisim={
          <>
            <button className="btn btn-s" type="button" onClick={() => setIslem(null)} disabled={bekliyor}>
              {cevir("Vazgeç")}
            </button>
            <button
              className={`btn ${islem === "arsiv" ? "btn-d" : "btn-p"}`}
              type="button"
              disabled={bekliyor}
              onClick={() =>
                baslat(async () => {
                  if (!m) return;
                  if (gerekceGerekli && !gerekce.trim()) {
                    setHata("Gerekçe yazın.");
                    return;
                  }
                  const s = await musteriDurumDegistir(id, m.hedef, gerekce);
                  if ("hata" in s) setHata(s.hata);
                  else {
                    setIslem(null);
                    bilgi.goster(m.bilgi);
                  }
                })
              }
            >
              {cevir(bekliyor ? "Kaydediliyor…" : m?.dugme)}
            </button>
          </>
        }
      >
        {gerekceGerekli && (
          <div className="text-left">
            <label className="lbl" htmlFor={`g-${id}`}>
              {cevir("Gerekçe ")}<span className="req">*</span>
            </label>
            <textarea
              id={`g-${id}`}
              className="inp"
              value={gerekce}
              aria-invalid={!!hata && !gerekce.trim()}
              onChange={(e) => setGerekce(e.target.value)}
              placeholder={cevir("Örn. müşteri işlemi ertelemek istedi")}
            />
          </div>
        )}
        {hata && (
          <p className="errm" role="alert">
            {cevir(hata)}
          </p>
        )}
      </Pencere>
      {bilgi.bilesen}
    </div>
  );
}
