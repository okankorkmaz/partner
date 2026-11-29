import { cevir } from "@/lib/i18n";

/** Excel uyumlu (UTF-8 BOM, ; ayraçlı) CSV dosyası indirir. */
export function csvIndir(dosya: string, satirlar: (string | number | null | undefined)[][]) {
  const metin = satirlar.map((s) => s.map((h) => `"${cevir(String(h ?? "")).replace(/"/g, '""')}"`).join(";")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["﻿" + metin], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = dosya;
  a.click();
  URL.revokeObjectURL(url);
}
