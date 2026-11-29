"use client";

import { useEffect, useRef } from "react";
import { cevir } from "@/lib/i18n";

/** Genel arama: Ctrl K ile odaklanır, müşteri listesinde arar. */
export function Arama() {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const dinle = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        ref.current?.focus();
      }
    };
    window.addEventListener("keydown", dinle);
    return () => window.removeEventListener("keydown", dinle);
  }, []);
  return (
    <form action="/musteriler" role="search" className="relative hidden max-w-[520px] flex-[1_1_280px] md:block">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#5B6478" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="absolute left-3.5 top-[11px]">
        <path d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14M21 21l-4.3-4.3" />
      </svg>
      <label htmlFor="gs" className="sr-only-tr">{cevir("Genel arama")}</label>
      <input
        ref={ref}
        id="gs"
        name="q"
        placeholder={cevir("Müşteri, telefon veya kayıt no ara")}
        className="h-10 w-full rounded-[10px] border border-cizgi bg-zemin pl-[42px] pr-16 text-sm text-metin outline-none focus:border-lacivert-900 focus:bg-white"
      />
      <span className="absolute right-2.5 top-[9px] rounded-md border border-girdi bg-white px-1.5 py-[3px] text-[11px] font-semibold text-soluk">
        {cevir("Ctrl K")}
      </span>
    </form>
  );
}
