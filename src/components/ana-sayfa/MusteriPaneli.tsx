import { ODEME_DURUMU, RANDEVU_DURUM_ETIKETI, paraBicim, randevuTuruSinifi, tarih, tarihSaat } from "@/lib/etiketler";
import { KartBaslik } from "@/components/ui";
import type { MusteriOzeti } from "./tipler";

export function MusteriPaneli({ ozet }: { ozet: MusteriOzeti }) {
  return (
    <div className="grid gap-5 xl:grid-cols-3">
      <section className="card p-5 sm:p-6">
        <KartBaslik baslik="Süreç durumum" baglanti="/surecim" baglantiAdi="Ayrıntılar" />
        <p className="h-baslik m-0 mt-3 text-2xl font-extrabold">{ozet.asama ?? "Başvurunuz alındı"}</p>
        <p className="m-0 mt-1 text-sm text-soluk">Sorularınız için satış temsilcinizle iletişime geçebilirsiniz.</p>
      </section>
      <section className="card p-5 sm:p-6">
        <KartBaslik baslik="Yaklaşan randevularım" baglanti="/randevularim" />
        {ozet.randevular.length === 0 ? (
          <p className="m-0 py-6 text-center text-sm text-soluk">Planlanmış randevunuz yok.</p>
        ) : (
          ozet.randevular.map((r) => (
            <div key={r.id} className="flex items-center gap-3 border-t border-cizgi-acik py-3 first-of-type:border-0">
              <span className="min-w-0 flex-1">
                <span className={`tag ${randevuTuruSinifi(r.tur)}`}>{r.tur}</span>
                <span className="mt-1 block text-sm font-semibold">{tarihSaat(r.baslangic)}</span>
              </span>
              <span className={`tag ${RANDEVU_DURUM_ETIKETI[r.durum]?.[1] ?? "t-gray"}`}>{RANDEVU_DURUM_ETIKETI[r.durum]?.[0]}</span>
            </div>
          ))
        )}
      </section>
      <section className="card p-5 sm:p-6">
        <KartBaslik baslik="Ödeme planım" baglanti="/odemelerim" />
        {ozet.odemeler.length === 0 ? (
          <p className="m-0 py-6 text-center text-sm text-soluk">Ödeme planınız henüz oluşturulmadı.</p>
        ) : (
          ozet.odemeler.map((o, i) => (
            <div key={i} className="flex items-center gap-3 border-t border-cizgi-acik py-3 first-of-type:border-0">
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">{o.aciklama}</span>
                <span className="block text-xs text-soluk">Vade: {tarih(o.vade)} · {ODEME_DURUMU[o.durum]}</span>
              </span>
              <strong className="text-sm">{paraBicim(o.tutar, o.para_birimi)}</strong>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
