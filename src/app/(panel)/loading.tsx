import { cevir } from "@/lib/i18n";
/**
 * Menüden bir sayfaya geçilirken sunucu verisi gelene kadar anında gösterilen iskelet.
 * Yan menü ve üst bar yerinde kalır; yalnızca içerik alanı yer tutucuyla dolar.
 */
export default function Yukleniyor() {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-5">
      <span className="sr-only">{cevir("Sayfa yükleniyor…")}</span>
      <div className="flex flex-col gap-2">
        <div className="iskelet h-8 w-56" />
        <div className="iskelet h-4 w-80 max-w-full" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="card flex flex-col gap-3 p-5">
            <div className="iskelet h-4 w-24" />
            <div className="iskelet h-7 w-16" />
          </div>
        ))}
      </div>
      <div className="card flex flex-col gap-3 p-5">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="iskelet h-5 w-full" />
        ))}
      </div>
    </div>
  );
}
