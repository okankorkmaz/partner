"use client";

import { createContext, useContext } from "react";

const MarkaBaglami = createContext("Proje 1");

/** Kök yerleşimden gelen marka adını istemci bileşenlerine taşır. */
export function MarkaSaglayici({ marka, children }: { marka: string; children: React.ReactNode }) {
  return <MarkaBaglami.Provider value={marka}>{children}</MarkaBaglami.Provider>;
}

export function useMarka() {
  return useContext(MarkaBaglami);
}

/** Marka adını metin olarak basar (sunucu ve istemci bileşenlerinde kullanılabilir). */
export function MarkaAdi() {
  return <>{useMarka()}</>;
}
