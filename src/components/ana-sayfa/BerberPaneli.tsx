import { Link2, TrendingUp, Users, Wallet, UserPlus, CheckCircle2 } from "lucide-react";
import { tarih, tutar } from "@/lib/etiketler";
import { Bos, OzetKarti, Panel, Rozet } from "./ortak";
import type { BerberOzeti } from "./tipler";

export function BerberPaneli({ ozet }: { ozet: BerberOzeti }) {
  const k = ozet.kartlar;
  const kom = (durum: string) => k.komisyon[`TRY_${durum}`] ?? 0;
  const donusum = k.toplam_yonlendirme ? Math.round((k.satisa_donusen / k.toplam_yonlendirme) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <OzetKarti id="b1" deger={k.toplam_yonlendirme} ad="Toplam Yönlendirme" ikon={Users} ton="mavi" />
        <OzetKarti id="b2" deger={k.bu_ay_yonlendirme} ad="Bu Ay Yönlendirme" ikon={UserPlus} ton="mor" />
        <OzetKarti id="b3" deger={`${k.satisa_donusen} (%${donusum})`} ad="Satışa Dönüşen" ikon={TrendingUp} ton="yesil" />
        <OzetKarti id="b4" deger={tutar(kom("hak_edildi") + kom("bekleyen"))} ad="Ödenmemiş Komisyon" ikon={Wallet} ton="altin" />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Panel baslik="Son Yönlendirmelerim" ikon={CheckCircle2} baglanti="/yonlendirmelerim">
          {ozet.son_yonlendirmeler.length === 0 ? (
            <Bos>Henüz yönlendirdiğiniz müşteri bulunmuyor.</Bos>
          ) : (
            <ul className="divide-y divide-cizgi">
              {ozet.son_yonlendirmeler.map((y) => (
                <li key={y.id} className="flex items-center gap-4 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold">{y.ad_soyad}</div>
                    <div className="text-sm text-soluk">{tarih(y.created_at)}</div>
                  </div>
                  <Rozet ton="mavi">{y.asama ?? "Yeni Talep"}</Rozet>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <div className="space-y-6">
          <Panel baslik="Komisyon Özeti" ikon={Wallet} baglanti="/komisyonlarim">
            <dl className="space-y-3 text-[15px]">
              {[
                ["Bekleyen", kom("bekleyen")],
                ["Hak Edilen", kom("hak_edildi")],
                ["Ödenen", kom("odendi")],
              ].map(([ad, d]) => (
                <div key={ad as string} className="flex justify-between border-b border-cizgi pb-2 last:border-0">
                  <dt className="text-soluk">{ad}</dt>
                  <dd className="font-semibold tabular-nums">{tutar(d as number)}</dd>
                </div>
              ))}
            </dl>
          </Panel>
          {ozet.yonlendirme_kodu && (
            <Panel baslik="Yönlendirme Kodum" ikon={Link2}>
              <p className="rounded-xl bg-zemin px-4 py-3 text-center font-mono text-lg font-bold tracking-widest text-lacivert-900">
                {ozet.yonlendirme_kodu}
              </p>
              <p className="mt-2 text-sm text-soluk">Yönlendirme bağlantısı ve QR kodu “Yönlendirmelerim” ekranında yer alacak.</p>
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}
