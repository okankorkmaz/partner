"use client";

import { usePathname, useRouter } from "next/navigation";
import { cevir } from "@/lib/i18n";

export const DONEMLER: [string, string][] = [
  ["bu-ay", "Bu ay"],
  ["bu-hafta", "Bu hafta"],
  ["son-3-ay", "Son 3 ay"],
  ["bu-yil", "Bu yıl"],
];

export function DonemSecici({ deger }: { deger: string }) {
  const router = useRouter();
  const yol = usePathname();
  return (
    <>
      <label htmlFor="donem" className="sr-only-tr">{cevir("Dönem")}</label>
      <select
        id="donem"
        className="inp w-auto font-medium"
        value={deger}
        onChange={(e) => router.push(e.target.value === "bu-ay" ? yol : `${yol}?donem=${e.target.value}`)}
      >
        {DONEMLER.map(([k, ad]) => (
          <option key={k} value={k}>
            {cevir(ad)}
          </option>
        ))}
      </select>
    </>
  );
}
