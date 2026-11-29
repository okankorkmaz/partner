"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import { KAYNAK_ADI } from "@/lib/etiketler";
import type { ListeParametreleri } from "./sorgu";
import { cevir } from "@/lib/i18n";

function useParametre() {
  const router = useRouter();
  const yol = usePathname();
  const sp = useSearchParams();
  return (degisen: Record<string, string | undefined>) => {
    const u = new URLSearchParams(sp.toString());
    u.delete("yeni");
    u.delete("s");
    for (const [k, v] of Object.entries(degisen)) {
      if (v) u.set(k, v);
      else u.delete(k);
    }
    const q = u.toString();
    router.replace(q ? `${yol}?${q}` : yol, { scroll: false });
  };
}

export function Filtreler({
  p,
  asamalar,
  satiscilar,
  yonetici,
  filtreVar,
}: {
  p: ListeParametreleri;
  asamalar: { id: number; ad: string }[];
  satiscilar: { id: string; ad_soyad: string }[];
  yonetici: boolean;
  filtreVar: boolean;
}) {
  const ayarla = useParametre();
  const [q, setQ] = useState(p.q ?? "");
  const ilk = useRef(true);
  useEffect(() => {
    if (ilk.current) {
      ilk.current = false;
      return;
    }
    const z = setTimeout(() => ayarla({ q: q.trim() || undefined }), 350);
    return () => clearTimeout(z);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  return (
    <div className="flex flex-wrap items-center gap-2.5 border-b border-cizgi px-4 py-3.5">
      <div className="relative min-w-0 flex-[1_1_260px] sm:max-w-[360px]">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-silik" />
        <input
          className="inp pl-10"
          aria-label={cevir("Müşterilerde ara")}
          placeholder={cevir("Ad, telefon veya kayıt no ile ara")}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          type="search"
        />
      </div>
      <label className="sr-only-tr" htmlFor="fa">
        {cevir("Satış aşaması")}
      </label>
      <select id="fa" className="inp w-auto min-w-[170px] flex-[1_1_170px] sm:flex-none" value={p.asama ?? ""} onChange={(e) => ayarla({ asama: e.target.value || undefined })}>
        <option value="">{cevir("Tüm aşamalar")}</option>
        {asamalar.map((a) => (
          <option key={a.id} value={a.id}>
            {cevir(a.ad)}
          </option>
        ))}
      </select>
      <label className="sr-only-tr" htmlFor="fk">
        {cevir("Kaynak")}
      </label>
      <select id="fk" className="inp w-auto min-w-[150px] flex-[1_1_150px] sm:flex-none" value={p.kaynak ?? ""} onChange={(e) => ayarla({ kaynak: e.target.value || undefined })}>
        <option value="">{cevir("Tüm kaynaklar")}</option>
        {Object.entries(KAYNAK_ADI).map(([k, ad]) => (
          <option key={k} value={k}>
            {cevir(ad)}
          </option>
        ))}
      </select>
      {yonetici && (
        <>
          <label className="sr-only-tr" htmlFor="fs">
            {cevir("Sorumlu")}
          </label>
          <select id="fs" className="inp w-auto min-w-[190px] flex-[1_1_190px] sm:flex-none" value={p.sorumlu ?? ""} onChange={(e) => ayarla({ sorumlu: e.target.value || undefined })}>
            <option value="">{cevir("Tüm satış yöneticileri")}</option>
            <option value="havuz">{cevir("Ortak havuzdakiler")}</option>
            {satiscilar.map((s) => (
              <option key={s.id} value={s.id}>
                {cevir(s.ad_soyad)}
              </option>
            ))}
          </select>
        </>
      )}
      {filtreVar && (
        <button
          className="btn btn-t btn-sm"
          type="button"
          onClick={() => {
            setQ("");
            ayarla({ q: undefined, asama: undefined, kaynak: undefined, sorumlu: undefined });
          }}
        >
          {cevir("Filtreleri Temizle")}
        </button>
      )}
    </div>
  );
}

export function SayfaBoyutu({ boyut }: { boyut: number }) {
  const ayarla = useParametre();
  return (
    <label className="flex items-center gap-2">
      {cevir("Sayfa başına")}
      <select className="inp h-8 w-[72px]" value={boyut} onChange={(e) => ayarla({ n: e.target.value === "20" ? undefined : e.target.value })}>
        <option>10</option>
        <option>20</option>
        <option>50</option>
      </select>
    </label>
  );
}
