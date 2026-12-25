"use client";

import { useTransition } from "react";
import { Languages } from "lucide-react";
import { aktifDil, cevir, DILLER } from "@/lib/i18n";
import { dilDegistir } from "@/lib/eylemler/dil";

/** Arayüz dili seçimi (Türkçe, İngilizce, İtalyanca, Fransızca, Lehçe, Almanca, Özbekçe; adlar etkin dile çevrilir). Seçim çereze ve hesaba yazılır, sayfa yeni dille yeniden yüklenir. */
export function DilSecici({ koyu = false, menu = false }: { koyu?: boolean; menu?: boolean }) {
  const [bekliyor, baslat] = useTransition();
  const etkin = aktifDil();
  const sec = (kod: string) => {
    if (kod === etkin || bekliyor) return;
    baslat(async () => {
      await dilDegistir(kod);
      window.location.reload();
    });
  };

  if (menu)
    return (
      <div className="px-3 py-2">
        <p className="m-0 mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-soluk">
          <Languages className="h-3.5 w-3.5" /> {cevir("Arayüz dili")}
        </p>
        <div className="grid grid-cols-2 gap-1.5" role="group" aria-label={cevir("Arayüz dili")}>
          {DILLER.map((d) => (
            <button
              key={d.kod}
              type="button"
              aria-pressed={d.kod === etkin}
              disabled={bekliyor}
              onClick={() => sec(d.kod)}
              className={`rounded-lg border px-2 py-1.5 text-[13px] font-semibold ${d.kod === etkin ? "border-lacivert-900 bg-lacivert-900 text-white" : "border-cizgi bg-white text-metin hover:bg-[#F4F5F8]"}`}
            >
              {cevir(d.ad)}
            </button>
          ))}
        </div>
      </div>
    );

  return (
    <div
      role="group"
      aria-label={cevir("Arayüz dili")}
      className={`inline-flex items-center gap-0.5 rounded-full border p-0.5 text-xs font-bold ${koyu ? "border-white/25 bg-white/10" : "border-cizgi bg-white"}`}
    >
      <Languages className={`mx-1 h-3.5 w-3.5 ${koyu ? "text-white/70" : "text-soluk"}`} aria-hidden />
      {DILLER.map((d) => (
        <button
          key={d.kod}
          type="button"
          title={cevir(d.ad)}
          aria-pressed={d.kod === etkin}
          disabled={bekliyor}
          onClick={() => sec(d.kod)}
          className={`rounded-full px-2 py-1 sm:px-2.5 ${d.kod === etkin ? (koyu ? "bg-white text-lacivert-900" : "bg-lacivert-900 text-white") : koyu ? "text-white/80 hover:text-white" : "text-soluk hover:text-metin"}`}
        >
          {cevir(d.kod.toUpperCase())}
        </button>
      ))}
    </div>
  );
}
