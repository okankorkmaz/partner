import Link from "next/link";
import { tarih, tl } from "@/lib/etiketler";
import { KartBaslik } from "@/components/ui";
import type { BerberOzeti } from "./tipler";
import { cevir } from "@/lib/i18n";

function Kart({ ad, deger, not }: { ad: string; deger: string; not?: string }) {
  return (
    <div className="card flex flex-col gap-2 p-5">
      <span className="text-[13px] font-medium text-soluk">{cevir(ad)}</span>
      <span className="h-baslik text-[30px] font-extrabold leading-[1.1]">{cevir(deger)}</span>
      {not && <span className="text-xs text-soluk">{cevir(not)}</span>}
    </div>
  );
}

export function BerberPaneli({ ozet }: { ozet: BerberOzeti }) {
  const k = ozet.kartlar;
  const kom = (durum: string) => k.komisyon[`TRY_${durum}`] ?? 0;
  const donusum = k.toplam_yonlendirme ? Math.round((k.satisa_donusen / k.toplam_yonlendirme) * 100) : 0;

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(200px,1fr))] sm:gap-4">
        <Kart ad="Toplam yönlendirme" deger={String(k.toplam_yonlendirme)} />
        <Kart ad="Bu ay yönlendirme" deger={String(k.bu_ay_yonlendirme)} />
        <Kart ad="Satışa dönüşen" deger={String(k.satisa_donusen)} not={`Dönüşüm %${donusum}`} />
        <Kart ad="Ödenmemiş komisyon" deger={tl(kom("hak_edildi") + kom("bekleyen"))} />
      </div>
      <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <section className="card p-5 sm:p-6">
          <KartBaslik baslik="Son yönlendirmelerim" baglanti="/yonlendirmelerim" />
          {ozet.son_yonlendirmeler.length === 0 ? (
            <p className="m-0 py-6 text-center text-sm text-soluk">{cevir("Henüz yönlendirdiğiniz müşteri yok.")}</p>
          ) : (
            ozet.son_yonlendirmeler.map((y) => (
              <div key={y.id} className="flex items-center gap-3 border-t border-cizgi-acik py-3 first-of-type:border-0">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{cevir(y.ad_soyad)}</span>
                  <span className="block text-xs text-soluk">{cevir(tarih(y.created_at))}</span>
                </span>
                <span className="tag t-blue">{cevir(y.asama ?? "Yeni Talep")}</span>
              </div>
            ))
          )}
        </section>
        <div className="flex flex-col gap-5">
          <section className="card p-5 sm:p-6">
            <KartBaslik baslik="Komisyon özeti" baglanti="/komisyonlarim" />
            <dl className="kv m-0">
              <div><dt>{cevir("Bekleyen")}</dt><dd>{cevir(tl(kom("bekleyen")))}</dd></div>
              <div><dt>{cevir("Hak edilen")}</dt><dd>{cevir(tl(kom("hak_edildi")))}</dd></div>
              <div className="border-0!"><dt>{cevir("Ödenen")}</dt><dd>{cevir(tl(kom("odendi")))}</dd></div>
            </dl>
          </section>
          {ozet.yonlendirme_kodu && (
            <section className="card p-5 sm:p-6">
              <KartBaslik baslik="Yönlendirme kodum" />
              <p className="m-0 rounded-[10px] bg-zemin px-4 py-3 text-center font-mono text-lg font-bold tracking-widest">
                {cevir(ozet.yonlendirme_kodu)}
              </p>
              <p className="m-0 mt-2 text-xs text-soluk">
                {cevir("Yönlendirme bağlantınız ")}<Link href="/yonlendirmelerim">{cevir("Yönlendirdiğim Müşteriler")}</Link>{cevir(" ekranında yer alacak.")}
              </p>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
