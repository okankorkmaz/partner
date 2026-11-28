import Link from "next/link";
import {
  BarChart3, CalendarCheck, CalendarDays, CalendarPlus, CheckCircle2, FileText, Handshake,
  LayoutGrid, PieChart, UserPlus, Users, Wallet, Zap,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { CubukGrafik, HalkaGrafik } from "@/components/grafikler";
import { RANDEVU_DURUMU, ayEtiketi, goreliZaman, tarihSaat } from "@/lib/etiketler";
import { Bos, OzetKarti, Panel, Rozet, basHarf, degisim } from "./ortak";
import type { PersonelOzeti } from "./tipler";

const AKTIVITE_IKONU: Record<string, { ikon: LucideIcon; renk: string }> = {
  musteri: { ikon: CheckCircle2, renk: "text-emerald-600" },
  sahiplenme: { ikon: CheckCircle2, renk: "text-emerald-600" },
  randevu: { ikon: CalendarDays, renk: "text-lacivert-600" },
  teklif: { ikon: FileText, renk: "text-lacivert-700" },
  tahsilat: { ikon: Wallet, renk: "text-emerald-600" },
};

export function PersonelPaneli({ ozet, simdi }: { ozet: PersonelOzeti; simdi: number }) {
  const k = ozet.kartlar;
  const t = ozet.aylik_trend;
  const yonetim = ozet.rol !== "satis_yoneticisi";

  const hizliIslemler = [
    { ad: "Yeni Müşteri Ekle", yol: "/musteriler", ikon: Users },
    { ad: "Randevu Oluştur", yol: "/randevular", ikon: CalendarPlus },
    yonetim
      ? { ad: "Yeni İş Ortağı", yol: "/berberler", ikon: Handshake }
      : { ad: "Lead Havuzu", yol: "/lead-yonetimi", ikon: UserPlus },
    { ad: "Raporları Görüntüle", yol: "/raporlar", ikon: BarChart3 },
  ];

  return (
    <div className="space-y-6">
      {/* Özet kartları */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <OzetKarti
          id="musteri"
          deger={k.toplam_musteri}
          ad={yonetim ? "Toplam Müşteri" : "Müşterilerim"}
          ikon={Users}
          ton="mavi"
          yuzde={degisim(k.toplam_musteri, k.toplam_musteri_onceki)}
          seri={t.map((x) => x.musteri)}
        />
        <OzetKarti
          id="lead"
          deger={k.yeni_lead}
          ad="Yeni Lead"
          ikon={UserPlus}
          ton="mor"
          yuzde={degisim(k.yeni_lead, k.yeni_lead_onceki)}
          seri={t.map((x) => x.lead)}
        />
        <OzetKarti
          id="randevu"
          deger={k.bu_ay_randevu}
          ad="Bu Ay Randevu"
          ikon={CalendarCheck}
          ton="yesil"
          yuzde={degisim(k.bu_ay_randevu, k.onceki_ay_randevu)}
          seri={t.map((x) => x.randevu)}
        />
        <OzetKarti
          id="ortak"
          deger={k.aktif_is_ortagi}
          ad="Aktif İş Ortağı"
          ikon={Handshake}
          ton="altin"
          yuzde={degisim(k.aktif_is_ortagi, k.aktif_is_ortagi_onceki)}
          seri={t.map((x) => x.is_ortagi)}
        />
      </div>

      {(k.havuzdaki_lead > 0 || k.bekleyen_gorev > 0 || k.onay_bekleyen_tahsilat > 0) && (
        <div className="flex flex-wrap gap-3 text-sm">
          {k.havuzdaki_lead > 0 && (
            <Link href="/lead-yonetimi" className="rounded-full border border-cizgi bg-white px-4 py-2 hover:border-lacivert-700">
              Lead havuzunda sahiplenilmemiş <b>{k.havuzdaki_lead}</b> kayıt var
            </Link>
          )}
          {k.bekleyen_gorev > 0 && (
            <Link href="/gorevler" className="rounded-full border border-cizgi bg-white px-4 py-2 hover:border-lacivert-700">
              Bekleyen görev: <b>{k.bekleyen_gorev}</b>
            </Link>
          )}
          {k.onay_bekleyen_tahsilat > 0 && (
            <Link href="/teklif-ve-odemeler" className="rounded-full border border-cizgi bg-white px-4 py-2 hover:border-lacivert-700">
              Onay bekleyen tahsilat: <b>{k.onay_bekleyen_tahsilat}</b>
            </Link>
          )}
        </div>
      )}

      {/* Grafikler */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.75fr_1fr]">
        <Panel
          baslik="Satış Performansı"
          ikon={BarChart3}
          ek={<span className="rounded-lg border border-cizgi bg-zemin px-3 py-1.5 text-sm text-metin">Son 6 Ay</span>}
        >
          <CubukGrafik
            aAdi="Teklif Sayısı"
            bAdi="Satış Sayısı"
            veri={t.map((x) => ({ etiket: ayEtiketi(x.ay), a: x.teklif, b: x.satis }))}
          />
        </Panel>
        <Panel baslik="Satış Aşamaları" ikon={PieChart}>
          <HalkaGrafik
            dilimler={[
              { ad: "Teklif Aşamasında", deger: ozet.asama_dagilimi.teklif, renk: "#2563eb" },
              { ad: "Görüşmede", deger: ozet.asama_dagilimi.gorusme, renk: "#f97316" },
              { ad: "Satışa Dönüştü", deger: ozet.asama_dagilimi.satis, renk: "#22c55e" },
              { ad: "Diğer", deger: ozet.asama_dagilimi.diger, renk: "#b6bfd0" },
            ]}
          />
        </Panel>
      </div>

      {/* Alt bölüm */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 xl:grid-cols-[1.25fr_1.25fr_1fr]">
        <Panel baslik="Yaklaşan Randevular" ikon={CalendarDays} baglanti="/randevular">
          {ozet.yaklasan_randevular.length === 0 ? (
            <Bos>Yaklaşan randevu bulunmuyor.</Bos>
          ) : (
            <ul className="divide-y divide-cizgi">
              {ozet.yaklasan_randevular.map((r) => (
                <li key={r.id} className="flex items-center gap-4 py-3">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-lacivert-900 text-sm font-bold text-altin-400">
                    {basHarf(r.ad_soyad)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold">{r.ad_soyad}</div>
                    <div className="text-sm text-soluk">
                      {tarihSaat(r.baslangic)} · {r.tur}
                    </div>
                  </div>
                  <Rozet ton={r.durum === "onaylandi" ? "mavi" : "altin"}>
                    {r.durum === "talep_edildi" ? "Bekliyor" : RANDEVU_DURUMU[r.durum]}
                  </Rozet>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel baslik="Son Aktiviteler" ikon={Zap} baglanti={yonetim ? "/raporlar" : undefined}>
          {ozet.son_aktiviteler.length === 0 ? (
            <Bos>Henüz aktivite yok.</Bos>
          ) : (
            <ul className="space-y-1">
              {ozet.son_aktiviteler.map((a) => {
                const { ikon: I, renk } = AKTIVITE_IKONU[a.tur] ?? AKTIVITE_IKONU.musteri;
                return (
                  <li key={a.id} className="flex items-center gap-3 border-b border-cizgi py-2.5 last:border-0">
                    <I className={`h-5 w-5 shrink-0 ${renk}`} aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate text-[15px]">{a.aciklama}</span>
                    <span className="whitespace-nowrap text-sm text-soluk">{goreliZaman(a.created_at, simdi)}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        <Panel baslik="Hızlı İşlemler" ikon={LayoutGrid} className="lg:col-span-2 xl:col-span-1">
          <div className="grid grid-cols-2 gap-3">
            {hizliIslemler.map(({ ad, yol, ikon: I }) => (
              <Link
                key={ad}
                href={yol}
                className="flex flex-col items-center justify-center gap-2 rounded-xl border border-cizgi bg-white px-3 py-5 text-center text-sm font-semibold text-metin transition hover:border-altin-500 hover:shadow-kart"
              >
                <I className="h-7 w-7 text-lacivert-700" aria-hidden="true" />
                {ad}
              </Link>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
}
