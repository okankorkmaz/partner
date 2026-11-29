import Link from "next/link";
import { cevir } from "@/lib/i18n";

export function TeklifSekmeleri({ aktif, onay }: { aktif: "teklif" | "tahsilat" | "plan"; onay?: number }) {
  const s = (k: typeof aktif) => (aktif === k ? { "aria-current": "page" as const } : {});
  return (
    <nav aria-label={cevir("Teklifler ve Ödemeler bölümleri")} className="flex flex-wrap border-b border-cizgi">
      <Link className="tab no-underline" href="/teklif-ve-odemeler" {...s("teklif")}>
        {cevir("Teklifler")}
      </Link>
      <Link className="tab no-underline" href="/teklif-ve-odemeler/tahsilatlar" {...s("tahsilat")}>
        {cevir("Tahsilatlar")}
        {!!onay && <span className="rounded-full bg-[#FDEEDF] px-2 py-0.5 text-[11px] font-bold text-[#9A4A0B]">{cevir("{0} onay", onay)}</span>}
      </Link>
      <Link className="tab no-underline" href="/teklif-ve-odemeler/tahsilatlar?sekme=plan" {...s("plan")}>
        {cevir("Ödeme Planları")}
      </Link>
    </nav>
  );
}
