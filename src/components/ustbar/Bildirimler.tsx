"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { goreliZaman } from "@/lib/etiketler";
import { tumunuOkunduSay } from "./eylemler";
import { cevir } from "@/lib/i18n";

export interface BildirimOzeti {
  id: number;
  baslik: string;
  icerik: string | null;
  baglanti: string | null;
  okundu: boolean;
  created_at: string;
}

function nokta(b: BildirimOzeti) {
  if (b.okundu) return "#D5DAE3";
  if (/tahsilat|şifre/i.test(b.baslik)) return "#9A4A0B";
  if (/itiraz|mükerrer|geri döndü/i.test(b.baslik)) return "#B42318";
  return "#C9A86A";
}

export function Bildirimler({ liste, okunmamis, simdi }: { liste: BildirimOzeti[]; okunmamis: number; simdi: number }) {
  const [acik, setAcik] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!acik) return;
    const dis = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setAcik(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setAcik(false);
    document.addEventListener("mousedown", dis);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", dis);
      document.removeEventListener("keydown", esc);
    };
  }, [acik]);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setAcik((a) => !a)}
        aria-label={cevir(okunmamis ? `Bildirimler, ${okunmamis} okunmamış` : "Bildirimler")}
        aria-expanded={acik}
        className="relative grid h-[42px] w-[42px] place-items-center rounded-[10px] border border-cizgi bg-white text-lacivert-600"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0" />
        </svg>
        {okunmamis > 0 && (
          <span className="absolute right-1.5 top-1.5 h-4 min-w-4 rounded-full border-2 border-white bg-hata px-0.5 text-center text-[10px] font-bold leading-3 text-white">
            {cevir(okunmamis > 9 ? "9+" : okunmamis)}
          </span>
        )}
      </button>
      {acik && (
        <div
          role="dialog"
          aria-label={cevir("Bildirim merkezi")}
          className="absolute right-0 top-[52px] z-40 w-[360px] max-w-[calc(100vw-24px)] overflow-hidden rounded-[14px] border border-cizgi bg-white shadow-[0_18px_48px_rgba(15,30,61,.18)]"
        >
          <div className="flex items-center justify-between border-b border-[#EEF0F4] px-4 py-3.5">
            <strong className="text-[15px]">{cevir("Bildirimler")}</strong>
            {okunmamis > 0 && (
              <form action={tumunuOkunduSay}>
                <button className="text-xs font-semibold text-baglanti">{cevir("Tümünü okundu say")}</button>
              </form>
            )}
          </div>
          {liste.length === 0 && <p className="m-0 px-4 py-6 text-center text-sm text-soluk">{cevir("Henüz bildiriminiz yok.")}</p>}
          {liste.map((b) => (
            <Link
              key={b.id}
              href={b.baglanti ?? "/bildirimler"}
              onClick={() => setAcik(false)}
              className="flex gap-3 border-b border-cizgi-acik px-4 py-3 text-govde no-underline hover:text-govde"
              style={{ background: b.okundu ? "#fff" : "#FFFBF5" }}
            >
              <span className="mt-1.5 h-2 w-2 flex-none rounded-full" style={{ background: nokta(b) }} />
              <span className="flex flex-col gap-[3px]">
                <span className="text-[13px] font-semibold leading-snug">{cevir(b.baslik)}</span>
                <span className="text-xs text-soluk">
                  {cevir(b.icerik ? `${b.icerik} · ` : "")}
                  {cevir(goreliZaman(b.created_at, simdi))}
                </span>
              </span>
            </Link>
          ))}
          <Link href="/bildirimler" onClick={() => setAcik(false)} className="block p-3 text-center text-[13px] font-semibold text-metin no-underline">
            {cevir("Bildirim Merkezine Git")}
          </Link>
        </div>
      )}
    </div>
  );
}
