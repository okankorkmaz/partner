"use client";

import { useState, useTransition } from "react";
import { musteriKategoriKaydet } from "@/lib/eylemler/musteri";
import { KATEGORILER, KATEGORI_ADI, type Kategori } from "@/lib/estetik";
import { cevir } from "@/lib/i18n";

/** Hasta kartında hizmet kategorisi seçimi (elle açılan kayıtlar için). */
export function KategoriDuzenle({ musteriId, kategori }: { musteriId: string; kategori: Kategori }) {
  const [deger, setDeger] = useState<string>(kategori);
  const [hata, setHata] = useState("");
  const [bekliyor, baslat] = useTransition();
  return (
    <>
      <label className="sr-only" htmlFor="kategori-sec">
        {cevir("Hizmet kategorisi")}
      </label>
      <select
        id="kategori-sec"
        className="inp h-8 w-auto py-0 text-xs"
        value={deger}
        disabled={bekliyor}
        onChange={(e) => {
          const yeni = e.target.value;
          const eski = deger;
          setDeger(yeni);
          setHata("");
          baslat(async () => {
            const r = await musteriKategoriKaydet(musteriId, yeni);
            if ("hata" in r) {
              setDeger(eski);
              setHata(r.hata);
            }
          });
        }}
      >
        {KATEGORILER.map((k) => (
          <option key={k} value={k}>
            {cevir(KATEGORI_ADI[k])}
          </option>
        ))}
      </select>
      {hata && <span role="alert" className="text-xs text-red-700">{cevir(hata)}</span>}
    </>
  );
}
