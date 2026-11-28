import { CalendarDays, Route, Wallet } from "lucide-react";
import { ODEME_DURUMU, RANDEVU_DURUMU, tarih, tarihSaat, tutar } from "@/lib/etiketler";
import { Bos, Panel, Rozet } from "./ortak";
import type { MusteriOzeti } from "./tipler";

export function MusteriPaneli({ ozet }: { ozet: MusteriOzeti }) {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <Panel baslik="Süreç Durumum" ikon={Route}>
        <p className="text-soluk">Güncel aşama</p>
        <p className="mt-1 text-2xl font-extrabold text-lacivert-900">{ozet.asama ?? "Başvurunuz alındı"}</p>
      </Panel>
      <Panel baslik="Yaklaşan Randevularım" ikon={CalendarDays}>
        {ozet.randevular.length === 0 ? (
          <Bos>Planlanmış randevunuz bulunmuyor.</Bos>
        ) : (
          <ul className="divide-y divide-cizgi">
            {ozet.randevular.map((r) => (
              <li key={r.id} className="flex items-center gap-4 py-3">
                <div className="flex-1">
                  <div className="font-semibold">{r.tur}</div>
                  <div className="text-sm text-soluk">{tarihSaat(r.baslangic)}</div>
                </div>
                <Rozet ton="mavi">{RANDEVU_DURUMU[r.durum]}</Rozet>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Panel baslik="Ödeme Planım" ikon={Wallet} className="lg:col-span-2">
        {ozet.odemeler.length === 0 ? (
          <Bos>Henüz ödeme planınız oluşturulmadı.</Bos>
        ) : (
          <ul className="divide-y divide-cizgi">
            {ozet.odemeler.map((o, i) => (
              <li key={i} className="flex flex-wrap items-center gap-4 py-3">
                <div className="flex-1">
                  <div className="font-semibold">{o.aciklama}</div>
                  <div className="text-sm text-soluk">Vade: {tarih(o.vade)}</div>
                </div>
                <span className="font-semibold tabular-nums">{tutar(o.tutar, o.para_birimi)}</span>
                <Rozet ton={o.durum === "odendi" ? "yesil" : o.durum === "gecikti" ? "kirmizi" : "altin"}>
                  {ODEME_DURUMU[o.durum]}
                </Rozet>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
