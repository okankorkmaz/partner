"use client";

import { gorevTamamla } from "@/lib/eylemler/gorev";
import { cevir } from "@/lib/i18n";

/** İşaretlenince görevi tamamlar. */
export function GorevKutusu({ id }: { id: string }) {
  return (
    <form action={gorevTamamla} className="flex">
      <input type="hidden" name="id" value={id} />
      <input
        type="checkbox"
        aria-label={cevir("Tamamlandı olarak işaretle")}
        className="mt-0.5 h-[18px] w-[18px] flex-none accent-lacivert-900"
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
      />
    </form>
  );
}
