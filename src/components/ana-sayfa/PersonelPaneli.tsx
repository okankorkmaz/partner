import Link from "next/link";
import {
  ONCELIK, asamaRengi, ayEtiketi, gunEtiketi, kisaZaman, randevuTuruSinifi, saat, sayi, tarih, tl,
} from "@/lib/etiketler";
import { MenuIkonu } from "@/components/Ikon";
import { BosDurum, KartBaslik } from "@/components/ui";
import type { IkonAdi } from "@/lib/menu";
import { GorevKutusu } from "./GorevKutusu";
import type { OrtakYonlendirmeleri, PersonelOzeti } from "./tipler";
import { cevir, yerel } from "@/lib/i18n";

interface Kpi {
  ad: string;
  deger: string;
  vurgu: string;
  not: string;
  renk: string;
  yol: string;
  ikon: IkonAdi;
}

function KpiKarti({ k }: { k: Kpi }) {
  return (
    <Link href={k.yol} className="card flex flex-col gap-2 p-5 text-metin no-underline hover:text-metin hover:shadow-kart">
      <span className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-medium text-soluk">{cevir(k.ad)}</span>
        <span className="grid h-[34px] w-[34px] flex-none place-items-center rounded-[9px] bg-altin-100 text-altin-metin">
          <MenuIkonu ad={k.ikon} boyut={18} />
        </span>
      </span>
      <span className="h-baslik text-[30px] font-extrabold leading-[1.1]">{cevir(k.deger)}</span>
      <span className="text-xs text-soluk">
        <strong style={{ color: k.renk }}>{cevir(k.vurgu)}</strong> {cevir(k.not)}
      </span>
    </Link>
  );
}

/** "40" gibi yuvarlak üst sınır ve 4 eşit çizgi */
function eksen(maks: number) {
  const adim = Math.max(1, Math.ceil(maks / 4 / 5) * 5 || 1);
  const ust = Math.max(4, adim * 4);
  return { ust, cizgiler: [ust, ust * 0.75, ust * 0.5, ust * 0.25] };
}

const AY_UZUN = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];

export function PersonelPaneli({ ozet, simdi, donemAdi, yonlendirmeler }: { ozet: PersonelOzeti; simdi: number; donemAdi: string; yonlendirmeler?: OrtakYonlendirmeleri | null }) {
  const k = ozet.kartlar;
  const yonetici = ozet.satis_yoneticileri !== null;
  const p = ozet.performans;

  const kpiler: Kpi[] = [
    { ad: "Toplam müşteri", deger: sayi(k.toplam_musteri), vurgu: `+${sayi(k.donem_yeni_musteri)}`, not: cevir("{0} eklendi", donemAdi), renk: "#166A45", yol: "/musteriler", ikon: "musteriler" },
    { ad: "Yeni müşteri adayları", deger: sayi(k.donem_yeni_aday), vurgu: sayi(k.havuz), not: "sahiplenilmeyi bekliyor", renk: "#9A4A0B", yol: "/musteri-adaylari", ikon: "adaylar" },
    { ad: "Aktif satış süreçleri", deger: sayi(k.aktif_surec), vurgu: `+${sayi(k.donem_yeni_surec)}`, not: cevir("{0} açıldı", donemAdi), renk: "#166A45", yol: "/satis-yonetimi", ikon: "satis" },
    { ad: cevir("{0} gerçekleşen randevular", donemAdi.charAt(0).toLocaleUpperCase("tr-TR") + donemAdi.slice(1)), deger: sayi(k.donem_randevu), vurgu: sayi(k.donem_islem), not: "saç ekimi işlemi", renk: "#0F1E3D", yol: "/randevular", ikon: "randevular" },
    yonetici
      ? { ad: "Aktif iş ortakları", deger: sayi(k.aktif_is_ortagi), vurgu: sayi(k.donem_yeni_is_ortagi), not: "yeni iş ortağı", renk: "#166A45", yol: "/is-ortaklari", ikon: "ortaklar" }
      : { ad: "Bekleyen görevler", deger: sayi(k.bekleyen_gorev), vurgu: "", not: "açık görev", renk: "#0F1E3D", yol: "/gorevler", ikon: "gorevler" },
  ];

  const aylik = p.aylik ?? [];
  const { ust, cizgiler } = eksen(Math.max(0, ...aylik.map((a) => a.onaylanan)));
  const asamalar = ozet.asama_dagilimi ?? [];
  const asamaMaks = Math.max(1, ...asamalar.map((a) => a.sayi));
  const aktifToplam = asamalar.filter((a) => a.grup !== "kapanis").reduce((t, a) => t + a.sayi, 0);
  const ayAdlari = aylik.map((a) => AY_UZUN[Number(a.ay.slice(5)) - 1]);

  return (
    <div className="flex flex-col gap-6">
      {/* Özet kartları */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(200px,1fr))] sm:gap-4">
        {kpiler.map((x) => (
          <KpiKarti key={x.ad} k={x} />
        ))}
      </div>

      {/* Grafikler */}
      <div className="grid gap-5 xl:grid-cols-2">
        <section className="card flex min-w-0 flex-col gap-[18px] p-5 sm:p-6" aria-labelledby="sp">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 id="sp" className="m-0 text-base font-semibold">{cevir("Satış performansı")}</h2>
              <p className="m-0 mt-1 text-[13px] text-soluk">{cevir("Onaylanan satış sayısı, son 6 ay")}</p>
            </div>
            <div className="flex gap-4 text-xs text-ikincil">
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-[3px] bg-lacivert-900" />{cevir("Tamamlanan ay")}</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-[3px] bg-altin-500" />{cevir("Bu ay (devam ediyor)")}</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-7">
            <div>
              <p className="m-0 text-xs text-soluk">{cevir("Dönemde onaylanan")}</p>
              <p className="h-baslik m-0 mt-0.5 text-2xl font-extrabold">{cevir("{0} satış", sayi(p.donem_onaylanan))}</p>
            </div>
            <div>
              <p className="m-0 text-xs text-soluk">{cevir("Dönemde tahsil edilen")}</p>
              <p className="h-baslik m-0 mt-0.5 text-2xl font-extrabold">{cevir(tl(p.donem_tahsilat))}</p>
            </div>
            <div>
              <p className="m-0 text-xs text-soluk">{cevir("Dönüşüm oranı")}</p>
              <p className="h-baslik m-0 mt-0.5 text-2xl font-extrabold">
                {cevir(p.donusum_orani == null ? "—" : cevir("%{0}", new Intl.NumberFormat(yerel(), { maximumFractionDigits: 1 }).format(p.donusum_orani)))}
              </p>
            </div>
          </div>
          <div
            role="img"
            aria-label={cevir(`Aylık onaylanan satış: ${aylik.map((a, i) => `${ayAdlari[i]} ${a.onaylanan}`).join(", ")}`)}
            className="relative flex h-[200px] items-end gap-[18px] border-b border-girdi pl-8"
          >
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex flex-col justify-between">
              {cizgiler.map((c) => (
                <span key={c} className="border-t border-dashed border-cizgi text-[11px] leading-[0] text-soluk">
                  {Math.round(c)}
                </span>
              ))}
              <span />
            </div>
            {aylik.map((a, i) => (
              <div key={a.ay} className="relative flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                <span className="text-xs font-bold">{a.onaylanan}</span>
                <span
                  className="w-full max-w-[44px] rounded-t-md"
                  style={{
                    height: `${Math.round((a.onaylanan / ust) * 170)}px`,
                    background: i === aylik.length - 1 ? "#C9A86A" : "#0F1E3D",
                  }}
                />
              </div>
            ))}
          </div>
          <div className="-mt-2.5 flex gap-[18px] pl-8">
            {aylik.map((a) => (
              <span key={a.ay} className="flex-1 text-center text-xs text-soluk">
                {cevir(ayEtiketi(a.ay).split(" ")[0])}
              </span>
            ))}
          </div>
        </section>

        <section className="card flex min-w-0 flex-col gap-3.5 p-5 sm:p-6" aria-labelledby="sa">
          <div className="flex items-start justify-between">
            <div>
              <h2 id="sa" className="m-0 text-base font-semibold">{cevir("Satış aşamalarının dağılımı")}</h2>
              <p className="m-0 mt-1 text-[13px] text-soluk">{cevir("{0} aktif satış süreci", sayi(aktifToplam))}</p>
            </div>
            <Link href="/satis-yonetimi" className="text-[13px] font-semibold">
              {cevir("Panoya git →")}
            </Link>
          </div>
          <div className="flex flex-col gap-[9px]">
            {asamalar.map((s) => (
              <div key={s.sira} className="grid grid-cols-[minmax(0,150px)_1fr_32px] items-center gap-2.5 text-[13px]">
                <span className="truncate text-lacivert-600">{cevir(s.ad)}</span>
                <span className="h-2.5 overflow-hidden rounded-full bg-cizgi-acik">
                  <span className="block h-full rounded-full" style={{ width: `${(s.sayi / asamaMaks) * 100}%`, background: asamaRengi(s.sira) }} />
                </span>
                <span className="text-right font-bold">{s.sayi}</span>
              </div>
            ))}
          </div>
          <p className="m-0 mt-1 border-t border-cizgi-acik pt-3 text-xs text-soluk">
            {cevir("Dönemde kapanan: ")}<strong className="text-[#A3261C]">{cevir("{0} kaybedildi", ozet.donem_kayip.kaybedildi)}</strong> ·{" "}
            <strong className="text-[#A3261C]">{cevir("{0} iptal", ozet.donem_kayip.iptal)}</strong>
          </p>
        </section>
      </div>

      {/* Listeler */}
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        <section className="card p-5 sm:p-6" aria-labelledby="yr">
          <KartBaslik baslik="Yaklaşan randevular" baglanti="/randevular" baglantiAdi="Takvim" />
          {ozet.yaklasan_randevular.length === 0 ? (
            <p className="m-0 py-6 text-center text-sm text-soluk">{cevir("Yaklaşan randevu yok.")}</p>
          ) : (
            ozet.yaklasan_randevular.map((r) => (
              <Link
                key={r.id}
                href={`/musteriler/${r.musteri_id}`}
                className="flex items-center gap-3 border-t border-cizgi-acik py-3 text-metin no-underline first-of-type:border-0 hover:text-metin"
              >
                <span className="w-[52px] flex-none rounded-[10px] bg-zemin py-1.5 text-center">
                  <span className="block text-[15px] font-bold">{cevir(saat(r.baslangic))}</span>
                  <span className="block text-[11px] text-soluk">{cevir(gunEtiketi(r.baslangic, simdi))}</span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{cevir(r.ad_soyad)}</span>
                  <span className="block truncate text-xs text-soluk">{cevir(r.sorumlu ?? "—")}</span>
                </span>
                <span className={`tag ${randevuTuruSinifi(r.tur)}`}>{cevir(r.tur)}</span>
              </Link>
            ))
          )}
        </section>

        <section className="card p-5 sm:p-6" aria-labelledby="bg">
          <KartBaslik baslik="Bekleyen görevler" sayi={k.bekleyen_gorev} baglanti="/gorevler" />
          {ozet.bekleyen_gorevler.length === 0 ? (
            <p className="m-0 py-6 text-center text-sm text-soluk">{cevir("Bekleyen göreviniz yok.")}</p>
          ) : (
            ozet.bekleyen_gorevler.map((g) => {
              const gecikti = g.son_tarih && new Date(g.son_tarih).getTime() < simdi + 86400000;
              const [oAd, oSinif] = ONCELIK[g.oncelik] ?? ONCELIK.normal;
              return (
                <div key={g.id} className="flex items-start gap-3 border-t border-cizgi-acik py-3 first-of-type:border-0">
                  <GorevKutusu id={g.id} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold leading-snug">{cevir(g.baslik)}</span>
                    <span className="mt-0.5 block text-xs" style={{ color: gecikti ? "#A3261C" : "#5B6478" }}>
                      {cevir(g.son_tarih ? gunEtiketi(g.son_tarih, simdi) : "Tarihsiz")} · {cevir(g.sorumlu ?? "—")}
                    </span>
                  </span>
                  <span className={`tag ${oSinif}`}>{cevir(oAd)}</span>
                </div>
              );
            })
          )}
        </section>

        <section className="card p-5 sm:p-6 md:col-span-2 xl:col-span-1" aria-labelledby="si">
          <KartBaslik baslik="Son işlemler" />
          {ozet.son_islemler.length === 0 ? (
            <p className="m-0 py-6 text-center text-sm text-soluk">{cevir("Henüz işlem kaydı yok.")}</p>
          ) : (
            <ol className="m-0 mt-2.5 list-none p-0">
              {ozet.son_islemler.map((l) => (
                <li key={l.id} className="flex gap-3 pb-4">
                  <span className="mt-[5px] h-2.5 w-2.5 flex-none rounded-full" style={{ background: islemRengi(l.tur) }} />
                  <span className="min-w-0 flex-1 text-[13px] leading-normal text-lacivert-600">
                    <strong className="text-metin">{cevir(l.kullanici ?? "Sistem")}</strong> {cevir(l.aciklama)}
                    <span className="block text-xs text-soluk">{cevir(kisaZaman(l.created_at, simdi))}</span>
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      {yonetici && (
        <div className="grid gap-5 xl:grid-cols-2">
          <section className="card min-w-0 pb-2 pt-6" aria-labelledby="sy">
            <h2 id="sy" className="m-0 px-6 pb-3 text-base font-semibold">{cevir("Satış yöneticileri · {0}", donemAdi)}</h2>
            {ozet.satis_yoneticileri!.length === 0 ? (
              <p className="m-0 px-6 pb-4 text-sm text-soluk">{cevir("Henüz satış yöneticisi yok. Kullanıcılar ekranından davet edebilirsiniz.")}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="text-left text-xs text-soluk">
                      <th className="border-b border-cizgi px-6 py-2.5 font-semibold">{cevir("Satış yöneticisi")}</th>
                      <th className="border-b border-cizgi px-2.5 py-2.5 font-semibold">{cevir("Aktif süreç")}</th>
                      <th className="border-b border-cizgi px-2.5 py-2.5 font-semibold">{cevir("Onaylanan")}</th>
                      <th className="border-b border-cizgi px-6 py-2.5 text-right font-semibold">{cevir("Tahsilat")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ozet.satis_yoneticileri!.map((r) => (
                      <tr key={r.id}>
                        <td className="whitespace-nowrap border-b border-cizgi-acik px-6 py-3 font-semibold">{cevir(r.ad_soyad)}</td>
                        <td className="border-b border-cizgi-acik px-2.5 py-3">{r.aktif}</td>
                        <td className="border-b border-cizgi-acik px-2.5 py-3">{r.onaylanan}</td>
                        <td className="whitespace-nowrap border-b border-cizgi-acik px-6 py-3 text-right font-semibold">{cevir(tl(r.tahsilat))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
          <section className="card min-w-0 pb-2 pt-6" aria-labelledby="io">
            <h2 id="io" className="m-0 px-6 pb-3 text-base font-semibold">{cevir("En çok yönlendiren iş ortakları · {0}", donemAdi)}</h2>
            {ozet.is_ortaklari!.length === 0 ? (
              <p className="m-0 px-6 pb-4 text-sm text-soluk">{cevir("Henüz aktif iş ortağı yok.")}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="text-left text-xs text-soluk">
                      <th className="border-b border-cizgi px-6 py-2.5 font-semibold">{cevir("İş ortağı")}</th>
                      <th className="border-b border-cizgi px-2.5 py-2.5 font-semibold">{cevir("Yönlendirme")}</th>
                      <th className="border-b border-cizgi px-2.5 py-2.5 font-semibold">{cevir("Satış")}</th>
                      <th className="border-b border-cizgi px-6 py-2.5 text-right font-semibold">{cevir("Bekleyen komisyon")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ozet.is_ortaklari!.map((o) => (
                      <tr key={o.id}>
                        <td className="whitespace-nowrap border-b border-cizgi-acik px-6 py-3 font-semibold">{cevir(o.ad)}</td>
                        <td className="border-b border-cizgi-acik px-2.5 py-3">{o.yonlendirme}</td>
                        <td className="border-b border-cizgi-acik px-2.5 py-3">{o.satis}</td>
                        <td className="whitespace-nowrap border-b border-cizgi-acik px-6 py-3 text-right font-semibold">{cevir(tl(o.bekleyen_komisyon))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {yonetici && yonlendirmeler && <YonlendirmeListesi veri={yonlendirmeler} donemAdi={donemAdi} />}
    </div>
  );
}

const hucre = "border-b border-cizgi-acik px-2.5 py-3";
const baslikHucre = "border-b border-cizgi px-2.5 py-2.5 font-semibold";

/** Hangi iş ortağı hangi müşteriyi yönlendirdi (QR veya panelden). */
function YonlendirmeListesi({ veri, donemAdi }: { veri: OrtakYonlendirmeleri; donemAdi: string }) {
  return (
    <section className="card min-w-0 pb-2 pt-6" aria-labelledby="oy">
      <div className="flex flex-wrap items-baseline justify-between gap-2 px-6 pb-3">
        <h2 id="oy" className="m-0 text-base font-semibold">{cevir("İş ortağı yönlendirmeleri · {0}", donemAdi)}</h2>
        <span className="text-[13px] text-soluk">
          {cevir("{0} yönlendirme · {1} tanesi QR kod ile", sayi(veri.toplam), sayi(veri.qr))}
        </span>
      </div>
      {veri.liste.length === 0 ? (
        <p className="m-0 px-6 pb-4 text-sm text-soluk">{cevir("Bu dönemde iş ortağı yönlendirmesi yok.")}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="text-left text-xs text-soluk">
                <th className={`${baslikHucre} pl-6`}>{cevir("İş ortağı")}</th>
                <th className={baslikHucre}>{cevir("Müşteri")}</th>
                <th className={baslikHucre}>{cevir("Kanal")}</th>
                <th className={baslikHucre}>{cevir("Aşama")}</th>
                <th className={baslikHucre}>{cevir("Sorumlu")}</th>
                <th className={`${baslikHucre} pr-6 text-right`}>{cevir("Tarih")}</th>
              </tr>
            </thead>
            <tbody>
              {veri.liste.map((r) => (
                <tr key={r.id}>
                  <td className={`${hucre} whitespace-nowrap pl-6 font-semibold`}>
                    <Link href={`/is-ortaklari/${r.is_ortagi_id}?sekme=yonlendirme`}>{cevir(r.ortak)}</Link>
                  </td>
                  <td className={`${hucre} whitespace-nowrap`}>
                    <Link href={`/musteriler/${r.id}`}>{cevir(r.ad_soyad)}</Link>
                  </td>
                  <td className={hucre}>
                    <span className={`tag ${r.qr ? "t-gold" : "t-gray"}`}>{cevir(r.qr ? "QR kod" : "Panel")}</span>
                  </td>
                  <td className={`${hucre} whitespace-nowrap`}>{cevir(r.asama ?? "—")}</td>
                  <td className={`${hucre} whitespace-nowrap`}>{cevir(r.sorumlu) ?? <span className="text-[#9A4A0B]">{cevir("Havuzda")}</span>}</td>
                  <td className={`${hucre} whitespace-nowrap pr-6 text-right tabular-nums`}>{cevir(tarih(r.created_at))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function islemRengi(tur: string) {
  return (
    {
      sahiplenme: "#1E4FB8",
      atama: "#1E4FB8",
      gorusme: "#C9A86A",
      tahsilat: "#C2610C",
      havuz: "#B42318",
      musteri: "#8A93A6",
    }[tur] ?? "#0F1E3D"
  );
}

export function SistemHazir() {
  return (
    <div className="card">
      <BosDurum
        baslik="Sistem kullanıma hazır"
        aciklama="İlk iş ortaklarınızı ve kullanıcılarınızı ekleyin. Müşteri kayıtları oluştukça özetler burada görünecek."
        ikon={<MenuIkonu ad="raporlar" boyut={28} />}
      >
        <Link className="btn btn-s" href="/kullanicilar">
          {cevir("Kullanıcı Davet Et")}
        </Link>
        <Link className="btn btn-p" href="/is-ortaklari">
          {cevir("İş Ortağı Ekle")}
        </Link>
      </BosDurum>
    </div>
  );
}
