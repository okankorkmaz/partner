"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CheckCircle2, X } from "lucide-react";
import { cevir } from "@/lib/i18n";

function useEscKapat(acik: boolean, kapat: () => void) {
  useEffect(() => {
    if (!acik) return;
    const f = (e: KeyboardEvent) => e.key === "Escape" && kapat();
    window.addEventListener("keydown", f);
    const eski = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", f);
      document.body.style.overflow = eski;
    };
  }, [acik, kapat]);
}

/** Ortadaki onay/işlem penceresi. */
export function Pencere({
  acik,
  kapat,
  baslik,
  aciklama,
  children,
  altKisim,
  genislik = 460,
}: {
  acik: boolean;
  kapat: () => void;
  baslik: string;
  aciklama?: React.ReactNode;
  children?: React.ReactNode;
  altKisim?: React.ReactNode;
  genislik?: number;
}) {
  useEscKapat(acik, kapat);
  if (!acik) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[rgb(15_30_61/0.45)] p-3 sm:p-5"
      onMouseDown={(e) => e.target === e.currentTarget && kapat()}
    >
      <div role="dialog" aria-modal="true" aria-label={cevir(baslik)} className="max-h-full w-full overflow-y-auto rounded-2xl bg-white shadow-pencere" style={{ maxWidth: genislik }}>
        <div className="px-5 pb-1 pt-5 sm:px-6 sm:pt-6">
          <h2 className="h-baslik m-0 mb-2 text-lg font-bold">{cevir(baslik)}</h2>
          {aciklama && <div className="m-0 text-sm leading-relaxed text-ikincil">{cevir(aciklama)}</div>}
        </div>
        {children && <div className="px-5 pt-3 sm:px-6">{cevir(children)}</div>}
        {altKisim && <div className="flex flex-wrap justify-end gap-2.5 px-5 py-5 sm:px-6">{cevir(altKisim)}</div>}
      </div>
    </div>
  );
}

/** Sağdan açılan panel (form veya ayrıntı). */
export function Cekmece({
  acik,
  kapat,
  baslik,
  aciklama,
  children,
  altKisim,
  form,
  genislik = 480,
}: {
  acik: boolean;
  kapat: () => void;
  baslik: React.ReactNode;
  aciklama?: React.ReactNode;
  children: React.ReactNode;
  altKisim?: React.ReactNode;
  form?: React.FormHTMLAttributes<HTMLFormElement>;
  genislik?: number;
}) {
  useEscKapat(acik, kapat);
  if (!acik) return null;
  const ic = (
    <>
      <div className="flex items-start justify-between gap-3 border-b border-cizgi p-5 pt-[calc(1.25rem+env(safe-area-inset-top))] sm:p-6 sm:pt-[calc(1.5rem+env(safe-area-inset-top))]">
        <div className="min-w-0">
          <h2 className="h-baslik m-0 text-xl font-extrabold">{cevir(baslik)}</h2>
          {aciklama && <div className="mt-1 text-[13px] text-soluk">{cevir(aciklama)}</div>}
        </div>
        <button className="btn btn-t btn-sm btn-ikon" type="button" aria-label={cevir("Kapat")} onClick={kapat}>
          <X />
        </button>
      </div>
      <div className="flex flex-1 flex-col gap-[18px] overflow-y-auto overscroll-contain p-5 sm:p-6">{cevir(children)}</div>
      {altKisim && <div className="flex flex-wrap justify-end gap-2.5 border-t border-cizgi px-5 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:px-6">{cevir(altKisim)}</div>}
    </>
  );
  const sinif = "flex h-full w-full flex-col bg-white shadow-[-20px_0_50px_rgb(15_30_61/0.2)]";
  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-[rgb(15_30_61/0.45)]"
      onMouseDown={(e) => e.target === e.currentTarget && kapat()}
    >
      {form ? (
        <form role="dialog" aria-modal="true" {...form} noValidate className={sinif} style={{ maxWidth: genislik }}>
          {ic}
        </form>
      ) : (
        <div role="dialog" aria-modal="true" className={sinif} style={{ maxWidth: genislik }}>
          {ic}
        </div>
      )}
    </div>
  );
}

/** Kısa süreli bilgi mesajı (sağ alt). */
export function useBilgi() {
  const [metin, setMetin] = useState("");
  const zaman = useRef<ReturnType<typeof setTimeout>>(undefined);
  const goster = useCallback((m: string) => {
    clearTimeout(zaman.current);
    setMetin(m);
    zaman.current = setTimeout(() => setMetin(""), 3200);
  }, []);
  useEffect(() => () => clearTimeout(zaman.current), []);
  const bilesen = metin ? (
    <div
      role="status"
      className="fixed bottom-24 right-4 z-[60] flex items-center gap-3 rounded-xl bg-lacivert-900 px-[18px] py-3.5 text-sm text-white shadow-acilir sm:bottom-6 sm:right-6"
    >
      <CheckCircle2 className="h-5 w-5 text-altin-500" />
      {cevir(metin)}
    </div>
  ) : null;
  return { goster, bilesen };
}

/**
 * Tıklama dışında kapanan açılır menü durumu. `menuRef`, menü gövdeye
 * taşındığında (AcilirMenu) menü içindeki tıklamaların dışarı sayılmaması içindir.
 * Sayfa kaydırılınca veya pencere boyutu değişince menü kapanır.
 */
export function useAcilir<T extends HTMLElement>() {
  const [acik, setAcik] = useState(false);
  const ref = useRef<T>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!acik) return;
    const icinde = (n: EventTarget | null) =>
      Boolean(n && ((ref.current && ref.current.contains(n as Node)) || (menuRef.current && menuRef.current.contains(n as Node))));
    const f = (e: MouseEvent) => {
      if (!icinde(e.target)) setAcik(false);
    };
    const k = (e: KeyboardEvent) => e.key === "Escape" && setAcik(false);
    const kaydir = (e: Event) => {
      if (!icinde(e.target)) setAcik(false);
    };
    const boyut = () => setAcik(false);
    document.addEventListener("mousedown", f);
    document.addEventListener("keydown", k);
    window.addEventListener("scroll", kaydir, true);
    window.addEventListener("resize", boyut);
    return () => {
      document.removeEventListener("mousedown", f);
      document.removeEventListener("keydown", k);
      window.removeEventListener("scroll", kaydir, true);
      window.removeEventListener("resize", boyut);
    };
  }, [acik]);
  return { acik, setAcik, ref, menuRef };
}

/**
 * Tablo satırlarındaki "…" menüsü. Gövdeye taşınır (portal) ve düğmenin altına,
 * yer yoksa üstüne konumlanır; böylece kaydırılabilir tablo kapsayıcısı menüyü kırpmaz.
 */
export function AcilirMenu({
  capa,
  menuRef,
  genislik = 230,
  children,
}: {
  capa: React.RefObject<HTMLElement | null>;
  menuRef: React.RefObject<HTMLDivElement | null>;
  genislik?: number;
  children: React.ReactNode;
}) {
  useLayoutEffect(() => {
    const m = menuRef.current;
    const c = capa.current;
    if (!m || !c) return;
    const r = c.getBoundingClientRect();
    const h = m.offsetHeight;
    const bosluk = 6;
    const asagiSigar = window.innerHeight - r.bottom >= h + bosluk + 8;
    const top = asagiSigar || r.top < h + bosluk + 8 ? Math.min(r.bottom + bosluk, Math.max(8, window.innerHeight - h - 8)) : r.top - h - bosluk;
    const left = Math.max(8, Math.min(r.right - genislik, window.innerWidth - genislik - 8));
    m.style.top = `${top}px`;
    m.style.left = `${left}px`;
    m.style.visibility = "visible";
  }, [capa, menuRef, genislik]);
  return createPortal(
    <div
      ref={menuRef}
      role="menu"
      style={{ position: "fixed", top: 0, left: 0, width: genislik, visibility: "hidden" }}
      className="z-[60] rounded-xl border border-cizgi bg-white p-1.5 text-left shadow-acilir"
    >
      {cevir(children)}
    </div>,
    document.body,
  );
}
