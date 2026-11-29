"use client";

import { createContext, useContext } from "react";
import { cevir } from "@/lib/i18n";

const MarkaBaglami = createContext("Proje 1");

/** Kök yerleşimden gelen marka adını istemci bileşenlerine taşır. */
export function MarkaSaglayici({ marka, children }: { marka: string; children: React.ReactNode }) {
  return <MarkaBaglami.Provider value={marka}>{cevir(children)}</MarkaBaglami.Provider>;
}

export function useMarka() {
  return useContext(MarkaBaglami);
}

/** Marka adını metin olarak basar (sunucu ve istemci bileşenlerinde kullanılabilir). */
export function MarkaAdi() {
  return <>{cevir(useMarka())}</>;
}
