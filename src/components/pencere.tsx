"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, X } from "lucide-react";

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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[rgb(15_30_61/0.45)] p-5"
      onMouseDown={(e) => e.target === e.currentTarget && kapat()}
    >
      <div role="dialog" aria-modal="true" aria-label={baslik} className="max-h-full w-full overflow-y-auto rounded-2xl bg-white shadow-pencere" style={{ maxWidth: genislik }}>
        <div className="px-6 pb-1 pt-6">
          <h2 className="h-baslik m-0 mb-2 text-lg font-bold">{baslik}</h2>
          {aciklama && <div className="m-0 text-sm leading-relaxed text-ikincil">{aciklama}</div>}
        </div>
        {children && <div className="px-6 pt-3">{children}</div>}
        {altKisim && <div className="flex flex-wrap justify-end gap-2.5 px-6 py-5">{altKisim}</div>}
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
      <div className="flex items-start justify-between gap-3 border-b border-cizgi p-6">
        <div className="min-w-0">
          <h2 className="h-baslik m-0 text-xl font-extrabold">{baslik}</h2>
          {aciklama && <div className="mt-1 text-[13px] text-soluk">{aciklama}</div>}
        </div>
        <button className="btn btn-t btn-sm btn-ikon" type="button" aria-label="Kapat" onClick={kapat}>
          <X />
        </button>
      </div>
      <div className="flex flex-1 flex-col gap-[18px] overflow-y-auto p-6">{children}</div>
      {altKisim && <div className="flex flex-wrap justify-end gap-2.5 border-t border-cizgi px-6 py-4">{altKisim}</div>}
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
      {metin}
    </div>
  ) : null;
  return { goster, bilesen };
}

/** Tıklama dışında kapanan açılır menü durumu. */
export function useAcilir<T extends HTMLElement>() {
  const [acik, setAcik] = useState(false);
  const ref = useRef<T>(null);
  useEffect(() => {
    if (!acik) return;
    const f = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setAcik(false);
    };
    const k = (e: KeyboardEvent) => e.key === "Escape" && setAcik(false);
    document.addEventListener("mousedown", f);
    document.addEventListener("keydown", k);
    return () => {
      document.removeEventListener("mousedown", f);
      document.removeEventListener("keydown", k);
    };
  }, [acik]);
  return { acik, setAcik, ref };
}
