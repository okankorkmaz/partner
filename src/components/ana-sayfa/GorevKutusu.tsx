"use client";

import { gorevTamamla } from "@/lib/eylemler/gorev";

/** İşaretlenince görevi tamamlar. */
export function GorevKutusu({ id }: { id: string }) {
  return (
    <form action={gorevTamamla} className="flex">
      <input type="hidden" name="id" value={id} />
      <input
        type="checkbox"
        aria-label="Tamamlandı olarak işaretle"
        className="mt-0.5 h-[18px] w-[18px] flex-none accent-lacivert-900"
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
      />
    </form>
  );
}
