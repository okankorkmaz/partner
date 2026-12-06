import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { oturumProfili, yoneticiMi } from "@/lib/oturum";
import { supabaseSunucu } from "@/lib/supabase/sunucu";
import {
  HAK_EDIS_KOSULU,
  KOMISYON_MODELI,
  ODEME_KAYIT_DURUM,
  ORTAK_DURUM,
  anlasmaNo,
  gunKodu,
  komisyonDegeri,
  komisyonEtiketi,
  odemeNo,
  ortakNo,
  suAn,
  tarih,
  tarihSaat,
  telefonBicim,
  tl,
} from "@/lib/etiketler";
import { BosDurum } from "@/components/ui";
import { QrKodu } from "@/components/qr/QrKodu";
import { OrtakRozeti } from "../OrtakListesi";
import { DetayIslemleri, ItirazDugmesi, OdemeOnayDugmeleri, SubeEkleDugmesi, YeniAnlasmaDugmesi, YonlendirmeTablosu, type Yonlendirme } from "./Detay";
import { cevir, yerel } from "@/lib/i18n";
import { turkiyeMi, ulkeAdi } from "@/lib/ulkeler";

export const generateMetadata = () => ({ title: cevir("İş Ortağı Kartı") });

const SEKMELER = [
  ["genel", "Genel Bilgiler"],
  ["yonlendirme", "Yönlendirme Geçmişi"],
  ["komisyon", "Komisyon Bilgileri"],
  ["odeme", "Ödeme Geçmişi"],
  ["gecmis", "İşlem Geçmişi"],
] as const;

type Ortak = {
  id: string;
  ortak_no: number;
  ad_soyad: string;
  ad: string;
  telefon: string | null;
  e_posta: string | null;
  ulke: string | null;
  sehir: string | null;
  ilce: string | null;
  adres: string | null;
  isletme_turu: string | null;
  vergi_no: string | null;
  durum: string;
  durum_grubu: "aktif" | "askida" | "pasif";
  durum_gerekcesi: string | null;
  kullanici_id: string | null;
  sorumlu_id: string | null;
  sorumlu_adi: string | null;
  yonlendirme: number;
  satis: number;
  bekleyen_komisyon: number;
  odenen_komisyon: number;
  anlasma_no: number | null;
  komisyon_modeli: string | null;
  komisyon_tutari: number | null;
  komisyon_yuzdesi: number | null;
  komisyon_aciklamasi: string | null;
  created_at: string;
};

type Komisyon = {
  id: string;
  musteri_id: string;
  ad_soyad: string;
  anlasma_no: number | null;
  tutar: number;
  para_birimi: string;
  durum: string;
  odeme_id: string | null;
  itiraz_acik: boolean;
  itiraz_nedeni: string | null;
  itiraz_aciklama: string | null;
  itiraz_sonucu: string | null;
  satis_tarihi: string | null;
  created_at: string;
};

const ALAN_ADI: Record<string, string> = {
  isletme_adi: "İşletme adı",
  ad_soyad: "Yetkili",
  telefon: "Telefon",
  e_posta: "E-posta",
  ulke: "Ülke",
  sehir: "İl",
  ilce: "İlçe",
  adres: "Adres",
  isletme_turu: "İşletme türü",
  vergi_no: "Vergi no",
  sorumlu_id: "Sorumlu yönetici",
  kullanici_id: "Panel hesabı",
};
const DURUM_ADI: Record<string, string> = {
  aktif: "Aktif",
  davet_bekliyor: "Aktif",
  askiya_alindi: "Askıda",
  beklemede: "Askıda",
  sonlandirildi: "Pasif",
};

export default async function IsOrtagiKarti({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ sekme?: string; odeme?: string }> }) {
  const [{ id }, p] = await Promise.all([params, searchParams]);
  const profil = await oturumProfili();
  if (!yoneticiMi(profil)) redirect("/");
  const supabase = await supabaseSunucu();
  const sekme = SEKMELER.some(([k]) => k === p.sekme) ? (p.sekme as (typeof SEKMELER)[number][0]) : "genel";

  const { data: o } = await supabase.from("is_ortagi_listesi").select("*").eq("id", id).maybeSingle<Ortak>();
  if (!o) notFound();
  const konum = [[o.sehir, o.ilce].filter(Boolean).join(" / "), turkiyeMi(o.ulke) ? "" : ulkeAdi(o.ulke)].filter(Boolean).join(", ");

  const [subeler, musteriler, musteriSube, komisyonlar, anlasmalar, odemeler, davet, yoneticiler, denetim, kodSorgu] = await Promise.all([
    supabase.from("is_ortagi_subeleri").select("id, ad, adres, sorumlu, aktif").eq("is_ortagi_id", id).order("created_at"),
    supabase.from("musteri_listesi").select("id, ad_soyad, musteri_no, asama_adi, asama_sira, sorumlu_adi, created_at, durum").eq("is_ortagi_id", id).neq("durum", "birlesik").order("created_at", { ascending: false }),
    supabase.from("musteriler").select("id, sube_id").eq("is_ortagi_id", id),
    supabase.from("komisyon_listesi").select("id, musteri_id, ad_soyad, anlasma_no, tutar, para_birimi, durum, odeme_id, itiraz_acik, itiraz_nedeni, itiraz_aciklama, itiraz_sonucu, satis_tarihi, created_at").eq("is_ortagi_id", id).order("created_at", { ascending: false }),
    supabase.from("komisyon_anlasmalari").select("id, anlasma_no, model, tutar, yuzde, aciklama, hak_edis_kosulu, baslangic, bitis, created_at, profiller(ad_soyad)").eq("is_ortagi_id", id).order("baslangic", { ascending: false }),
    supabase.from("komisyon_odemeleri").select("id, odeme_no, tarih, yontem, aciklama, tutar, durum, kaydeden_id, ret_gerekcesi, kaydeden:profiller!komisyon_odemeleri_kaydeden_id_fkey(ad_soyad)").eq("is_ortagi_id", id).order("tarih", { ascending: false }),
    supabase.from("davetler").select("e_posta, son_gecerlilik, kullanildi_tarihi, iptal").eq("is_ortagi_id", id).order("created_at", { ascending: false }).limit(1),
    supabase.from("profiller").select("id, ad_soyad").in("rol", ["ana_yonetici", "yonetici"]).eq("aktif", true).order("ad_soyad"),
    sekme === "gecmis"
      ? supabase
          .from("denetim_kayitlari")
          .select("id, islem, tablo, onceki, yeni, created_at, profiller(ad_soyad)")
          .or(`kayit_id.eq.${id},yeni->>is_ortagi_id.eq.${id},onceki->>is_ortagi_id.eq.${id}`)
          .in("tablo", ["is_ortaklari", "is_ortagi_subeleri", "komisyon_anlasmalari", "komisyon_odemeleri"])
          .order("created_at", { ascending: false })
          .limit(200)
      : Promise.resolve({ data: [] }),
    supabase.from("is_ortaklari").select("yonlendirme_kodu").eq("id", id).maybeSingle<{ yonlendirme_kodu: string }>(),
  ]);
  const qrKod = kodSorgu.data?.yonlendirme_kodu ?? null;

  const bugun = gunKodu(suAn());
  const subeListesi = (subeler.data ?? []) as { id: string; ad: string; adres: string | null; sorumlu: string | null; aktif: boolean }[];
  const subeAdi = new Map(subeListesi.map((s) => [s.id, s.ad]));
  const subeOf = new Map(((musteriSube.data ?? []) as { id: string; sube_id: string | null }[]).map((m) => [m.id, m.sube_id]));
  const komListesi = (komisyonlar.data ?? []) as Komisyon[];
  const komOf = new Map<string, Komisyon>();
  for (const k of komListesi) if (k.durum !== "iptal" && !komOf.has(k.musteri_id)) komOf.set(k.musteri_id, k);
  const musteriListesi = (musteriler.data ?? []) as { id: string; ad_soyad: string; musteri_no: number; asama_adi: string | null; asama_sira: number | null; sorumlu_adi: string | null; created_at: string }[];

  const yonlendirmeler: Yonlendirme[] = musteriListesi.map((m) => {
    const k = komOf.get(m.id);
    return {
      id: m.id,
      ad: m.ad_soyad,
      sube: subeAdi.get(subeOf.get(m.id) ?? "") ?? "—",
      tarih: m.created_at,
      asama: m.asama_adi,
      sira: m.asama_sira,
      sorumlu: m.sorumlu_adi,
      komisyon: k ? Number(k.tutar) : null,
      komisyonDurum: k ? komisyonEtiketi(k.durum, k.itiraz_acik) : null,
    };
  });

  const subeSayim = (sid: string) => {
    const ms = musteriListesi.filter((m) => subeOf.get(m.id) === sid);
    return { y: ms.length, s: ms.filter((m) => (m.asama_sira ?? 0) >= 9 && (m.asama_sira ?? 0) <= 12).length };
  };

  const anlasmaListesi = (anlasmalar.data ?? []) as unknown as {
    id: string;
    anlasma_no: number;
    model: string;
    tutar: number | null;
    yuzde: number | null;
    aciklama: string | null;
    hak_edis_kosulu: string | null;
    baslangic: string;
    bitis: string | null;
    created_at: string;
    profiller: { ad_soyad: string } | null;
  }[];
  const gecerli = anlasmaListesi.find((a) => a.baslangic <= bugun && (!a.bitis || a.bitis >= bugun));
  const gelecek = anlasmaListesi.filter((a) => a.baslangic > bugun);
  const gecmisAnlasmalar = anlasmaListesi.filter((a) => a !== gecerli && !gelecek.includes(a));

  const odemeListesi = (odemeler.data ?? []) as unknown as {
    id: string;
    odeme_no: number;
    tarih: string;
    yontem: string;
    aciklama: string | null;
    tutar: number;
    durum: string;
    kaydeden_id: string | null;
    ret_gerekcesi: string | null;
    kaydeden: { ad_soyad: string } | null;
  }[];
  const odemeAdet = new Map<string, number>();
  for (const k of komListesi) if (k.odeme_id) odemeAdet.set(k.odeme_id, (odemeAdet.get(k.odeme_id) ?? 0) + 1);
  const odenebilir = komListesi
    .filter((k) => k.durum === "hak_edildi" && !k.odeme_id && !k.itiraz_acik && k.para_birimi === "TRY")
    .map((k) => ({ id: k.id, ad: k.ad_soyad, satis: k.satis_tarihi, anlasma: anlasmaNo(k.anlasma_no), tutar: Number(k.tutar) }));

  const sonDavet = (davet.data?.[0] ?? null) as { e_posta: string; son_gecerlilik: string; kullanildi_tarihi: string | null; iptal: boolean } | null;
  const panelHesabi = o.kullanici_id
    ? { metin: "Aktif", sinif: "text-[#166A45]" }
    : sonDavet && !sonDavet.iptal && !sonDavet.kullanildi_tarihi && sonDavet.son_gecerlilik > new Date(suAn()).toISOString()
      ? { metin: `Davet bekliyor · ${sonDavet.e_posta}`, sinif: "text-[#9A4A0B]" }
      : { metin: "Hesap yok", sinif: "text-soluk" };

  const donusum = o.yonlendirme ? ((o.satis / o.yonlendirme) * 100).toLocaleString(yerel(), { maximumFractionDigits: 1 }) : "0";
  const durumEt = ORTAK_DURUM[o.durum_grubu];
  const yoneticiAdi = new Map(((yoneticiler.data ?? []) as { id: string; ad_soyad: string }[]).map((y) => [y.id, y.ad_soyad]));

  const gecmis = ((denetim.data ?? []) as unknown as { id: number; islem: string; tablo: string; onceki: Record<string, unknown> | null; yeni: Record<string, unknown> | null; created_at: string; profiller: { ad_soyad: string } | null }[]).flatMap(
    (d) => islemSatirlari(d, yoneticiAdi),
  );

  return (
    <>
      <nav aria-label={cevir("Konum")} className="text-[13px] text-soluk">
        <Link href="/" className="text-soluk underline">
          {cevir("Ana Sayfa")}
        </Link>{" "}
        /{" "}
        <Link href="/is-ortaklari" className="text-soluk underline">
          {cevir("Partnerler / İş Ortakları")}
        </Link>{" "}
        / <span className="font-semibold text-metin">{cevir(o.ad)}</span>
      </nav>

      <section className="card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <OrtakRozeti ad={o.ad} buyuk />
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="h-baslik m-0 text-2xl font-extrabold">{cevir(o.ad)}</h1>
                <span className={`tag ${durumEt[1]}`}>{cevir(durumEt[0])}</span>
              </div>
              <p className="m-0 mt-1 text-sm text-soluk">
                {cevir("{0} · Yetkili: {1} · İş ortağı {2}'ten beri{3}", ortakNo(o.ortak_no), o.ad_soyad, tarih(o.created_at), konum ? ` · ${konum}` : "")}
              </p>
              {o.durum_grubu !== "aktif" && o.durum_gerekcesi && <p className="m-0 mt-1 text-[13px] text-[#9A4A0B]">{cevir("Neden: {0}", o.durum_gerekcesi)}</p>}
            </div>
          </div>
          <DetayIslemleri
            odemeAcik={p.odeme === "1"}
            ortak={{
              id: o.id,
              ad: o.ad,
              durum_grubu: o.durum_grubu,
              isletme: o.ad,
              yetkili: o.ad_soyad,
              telefon: o.telefon ?? "",
              e_posta: o.e_posta ?? "",
              ulke: o.ulke ?? "TR",
              sehir: o.sehir ?? "",
              ilce: o.ilce ?? "",
              adres: o.adres ?? "",
              isletme_turu: o.isletme_turu ?? "",
              vergi_no: o.vergi_no ?? "",
              sorumlu_id: o.sorumlu_id ?? "",
            }}
            yoneticiler={(yoneticiler.data ?? []) as { id: string; ad_soyad: string }[]}
            odenebilir={odenebilir}
            bugun={bugun}
          />
        </div>
        <div className="mt-5 grid grid-cols-2 gap-4 border-t border-cizgi pt-4 sm:grid-cols-3 lg:grid-cols-5">
          <Ist baslik="Toplam yönlendirme" deger={o.yonlendirme} />
          <Ist
            baslik="Gerçekleşen satış"
            deger={
              <>
                {o.satis} <span className="text-[13px] font-semibold text-[#166A45]">{cevir("%{0} dönüşüm", donusum)}</span>
              </>
            }
          />
          <Ist baslik="Bekleyen komisyon" deger={tl(o.bekleyen_komisyon)} />
          <Ist baslik="Ödenen komisyon" deger={tl(o.odenen_komisyon)} />
          <Ist
            baslik="Geçerli anlaşma"
            kucuk
            deger={o.komisyon_modeli ? `${KOMISYON_MODELI[o.komisyon_modeli].split(" ")[0]} · ${komisyonDegeri(o.komisyon_modeli, o.komisyon_tutari, o.komisyon_yuzdesi, o.komisyon_aciklamasi)}` : "Anlaşma yok"}
          />
        </div>
      </section>

      <div role="tablist" aria-label={cevir("İş ortağı bölümleri")} className="flex flex-wrap overflow-x-auto border-b border-cizgi">
        {SEKMELER.map(([k, ad]) => (
          <Link key={k} href={k === "genel" ? `/is-ortaklari/${id}` : `/is-ortaklari/${id}?sekme=${k}`} className="tab" role="tab" aria-selected={sekme === k} scroll={false}>
            {cevir(ad)}
          </Link>
        ))}
      </div>

      {sekme === "genel" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="card p-5">
            <h2 className="m-0 mb-2 text-base font-semibold">{cevir("Kişi ve işletme bilgileri")}</h2>
            <dl className="kv m-0">
              <div>
                <dt>{cevir("İşletme adı")}</dt>
                <dd>{cevir(o.ad)}</dd>
              </div>
              <div>
                <dt>{cevir("Yetkili")}</dt>
                <dd>{cevir(o.ad_soyad)}</dd>
              </div>
              <div>
                <dt>{cevir("İşletme türü")}</dt>
                <dd>{cevir(o.isletme_turu || "—")}</dd>
              </div>
              <div>
                <dt>{cevir("Vergi no")}</dt>
                <dd>{cevir(o.vergi_no || "—")}</dd>
              </div>
              <div>
                <dt>{cevir("Kayıt tarihi")}</dt>
                <dd>{cevir(tarih(o.created_at))}</dd>
              </div>
            </dl>
          </section>
          <section className="card p-5">
            <h2 className="m-0 mb-2 text-base font-semibold">{cevir("İletişim bilgileri")}</h2>
            <dl className="kv m-0">
              <div>
                <dt>{cevir("Telefon")}</dt>
                <dd className="tabular-nums">{cevir(telefonBicim(o.telefon))}</dd>
              </div>
              <div>
                <dt>{cevir("E-posta")}</dt>
                <dd>{cevir(o.e_posta || "—")}</dd>
              </div>
              <div>
                <dt>{cevir("Ülke")}</dt>
                <dd>{ulkeAdi(o.ulke)}</dd>
              </div>
              <div>
                <dt>{cevir("Adres")}</dt>
                <dd>{cevir(o.adres || [o.ilce, o.sehir].filter(Boolean).join(" / ") || "—")}</dd>
              </div>
              <div>
                <dt>{cevir("Panel hesabı")}</dt>
                <dd className={panelHesabi.sinif}>{cevir(panelHesabi.metin)}</dd>
              </div>
              <div>
                <dt>{cevir("Sorumlu yönetici")}</dt>
                <dd>{cevir(o.sorumlu_adi || "—")}</dd>
              </div>
            </dl>
          </section>
          {qrKod && (
            <div id="qr-kodu" className="scroll-mt-20 lg:col-span-2">
              <QrKodu
                kod={qrKod}
                ortak={o.ad}
                yenilenecekOrtak={o.id}
                aciklama={
                  o.durum_grubu === "aktif"
                    ? "Bu iş ortağına özel başvuru QR kodu. Okutulup doldurulan başvurular bu iş ortağının yönlendirmesi olarak aday havuzuna düşer ve komisyon akışına girer."
                    : "İş ortaklığı askıda veya pasif olduğu için bu QR kodla yeni başvuru alınmıyor."
                }
              />
            </div>
          )}
          <section className="card overflow-hidden lg:col-span-2">
            <div className="flex items-center justify-between gap-3 px-5 py-4">
              <h2 className="m-0 text-base font-semibold">{cevir("Bağlı şubeler")}</h2>
              <SubeEkleDugmesi ortak={o.id} />
            </div>
            <div className="overflow-x-auto">
              <table className="tb">
                <thead>
                  <tr>
                    <th>{cevir("Şube")}</th>
                    <th>{cevir("Adres")}</th>
                    <th>{cevir("Şube sorumlusu")}</th>
                    <th className="num">{cevir("Yönlendirme")}</th>
                    <th className="num">{cevir("Satış")}</th>
                    <th>{cevir("Durum")}</th>
                  </tr>
                </thead>
                <tbody>
                  {subeListesi.map((s) => {
                    const c = subeSayim(s.id);
                    return (
                      <tr key={s.id}>
                        <td className="font-semibold">{cevir(s.ad)}</td>
                        <td>{cevir(s.adres || "—")}</td>
                        <td>{cevir(s.sorumlu || "—")}</td>
                        <td className="num">{c.y}</td>
                        <td className="num">{c.s}</td>
                        <td>
                          <span className={`tag ${s.aktif ? "t-green" : "t-gray"}`}>{cevir(s.aktif ? "Aktif" : "Pasif")}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {sekme === "yonlendirme" && <YonlendirmeTablosu satirlar={yonlendirmeler} bugun={bugun} />}

      {sekme === "komisyon" && (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
          <section className="card p-5">
            {gecerli ? (
              <>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <h2 className="m-0 text-base font-semibold">{cevir("Geçerli anlaşma · {0}", anlasmaNo(gecerli.anlasma_no))}</h2>
                  <span className="tag t-green">{cevir("Yürürlükte")}</span>
                </div>
                <dl className="kv m-0">
                  <div>
                    <dt>{cevir("Komisyon türü")}</dt>
                    <dd>{cevir(KOMISYON_MODELI[gecerli.model])}</dd>
                  </div>
                  <div>
                    <dt>{cevir(gecerli.model === "yuzde" ? "Oran" : "Tutar")}</dt>
                    <dd>{cevir(komisyonDegeri(gecerli.model, gecerli.tutar, gecerli.yuzde, gecerli.aciklama))}</dd>
                  </div>
                  <div>
                    <dt>{cevir("Hak ediş koşulu")}</dt>
                    <dd>{cevir(HAK_EDIS_KOSULU[gecerli.hak_edis_kosulu ?? ""] ?? "—")}</dd>
                  </div>
                  <div>
                    <dt>{cevir("Geçerlilik")}</dt>
                    <dd>
                      {cevir(tarih(gecerli.baslangic))} – {cevir(gecerli.bitis ? tarih(gecerli.bitis) : "süresiz")}
                    </dd>
                  </div>
                  <div>
                    <dt>{cevir("Oluşturan")}</dt>
                    <dd>
                      {cevir(gecerli.profiller?.ad_soyad ?? "—")} · {cevir(tarih(gecerli.created_at))}
                    </dd>
                  </div>
                </dl>
              </>
            ) : (
              <p className="m-0 text-sm text-soluk">{cevir("Bugün yürürlükte bir komisyon anlaşması yok.")}</p>
            )}
            {gelecek.map((a) => (
              <div key={a.id} className="uyari-b uyari mt-3">
                <strong>{cevir(anlasmaNo(a.anlasma_no))}</strong> {cevir(tarih(a.baslangic))}{cevir(" tarihinde başlayacak: ")}{cevir(KOMISYON_MODELI[a.model])} ·{" "}
                {cevir(komisyonDegeri(a.model, a.tutar, a.yuzde, a.aciklama))}
              </div>
            ))}
            <YeniAnlasmaDugmesi ortak={o.id} gecerliNo={gecerli ? anlasmaNo(gecerli.anlasma_no) : null} bugun={bugun} />
          </section>
          <section className="card overflow-hidden">
            <div className="px-5 pt-4">
              <h2 className="m-0 text-base font-semibold">{cevir("Geçmiş anlaşmalar")}</h2>
              <p className="m-0 mt-1 text-[13px] text-soluk">{cevir("Eski anlaşmalar silinmez. Hak edişler, satışın gerçekleştiği tarihteki anlaşmaya göre hesaplanır.")}</p>
            </div>
            {gecmisAnlasmalar.length === 0 ? (
              <p className="m-0 px-5 py-6 text-sm text-soluk">{cevir("Geçmiş anlaşma yok.")}</p>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="tb">
                  <thead>
                    <tr>
                      <th>{cevir("Anlaşma")}</th>
                      <th>{cevir("Tür")}</th>
                      <th>{cevir("Değer")}</th>
                      <th>{cevir("Geçerlilik")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {gecmisAnlasmalar.map((a) => (
                      <tr key={a.id}>
                        <td className="font-semibold">{cevir(anlasmaNo(a.anlasma_no))}</td>
                        <td>{cevir(KOMISYON_MODELI[a.model])}</td>
                        <td>{cevir(komisyonDegeri(a.model, a.tutar, a.yuzde, a.aciklama))}</td>
                        <td>
                          {cevir(tarih(a.baslangic))} – {cevir(a.bitis ? tarih(a.bitis) : "süresiz")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
          <section className="card overflow-hidden lg:col-span-2">
            <h2 className="m-0 px-5 py-4 text-base font-semibold">{cevir("Hak edişler")}</h2>
            {komListesi.length === 0 ? (
              <BosDurum baslik="Henüz komisyon kaydı yok" aciklama="Yönlendirilen hastanın satışı onaylandığında komisyon kaydı otomatik oluşur." />
            ) : (
              <div className="overflow-x-auto">
                <table className="tb">
                  <thead>
                    <tr>
                      <th>{cevir("Hasta")}</th>
                      <th>{cevir("Satış")}</th>
                      <th>{cevir("Anlaşma")}</th>
                      <th className="num">{cevir("Tutar")}</th>
                      <th>{cevir("Durum")}</th>
                      <th>{cevir("Not")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {komListesi.map((k) => {
                      const [et, sinif] = komisyonEtiketi(k.durum, k.itiraz_acik);
                      return (
                        <tr key={k.id}>
                          <td>
                            <Link href={`/musteriler/${k.musteri_id}`} className="font-semibold">
                              {cevir(k.ad_soyad)}
                            </Link>
                          </td>
                          <td>{cevir(k.satis_tarihi ? tarih(k.satis_tarihi) : "—")}</td>
                          <td>{cevir(anlasmaNo(k.anlasma_no))}</td>
                          <td className="num font-semibold">{cevir(tl(k.tutar))}</td>
                          <td>
                            <span className={`tag ${sinif}`}>{cevir(et)}</span>
                          </td>
                          <td className="whitespace-normal text-[13px] text-soluk">
                            {k.itiraz_acik ? (
                              <span className="flex flex-wrap items-center gap-2">
                                <span>
                                  {cevir(k.itiraz_nedeni)}: {cevir(k.itiraz_aciklama)}
                                </span>
                                <ItirazDugmesi ortak={o.id} komisyon={k.id} ad={k.ad_soyad} />
                              </span>
                            ) : cevir(k.itiraz_sonucu ? (
                              `İtiraz sonucu: ${k.itiraz_sonucu}`
                            ) : k.odeme_id && k.durum !== "odendi" ? (
                              "Ödeme onayı bekliyor"
                            ) : k.durum === "bekleyen" ? (
                              "İşlem tamamlanınca hak edilir"
                            ) : (
                              "—"
                            ))}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {sekme === "odeme" && (
        <section className="card overflow-hidden">
          {odemeListesi.length === 0 ? (
            <BosDurum baslik="Henüz komisyon ödemesi yok" aciklama="Hak edilen komisyonlar için “Komisyon Ödemesi Kaydet” düğmesini kullanın." />
          ) : (
            <div className="overflow-x-auto">
              <table className="tb">
                <thead>
                  <tr>
                    <th>{cevir("Ödeme no")}</th>
                    <th>{cevir("Tarih")}</th>
                    <th>{cevir("Kapsam")}</th>
                    <th>{cevir("Yöntem")}</th>
                    <th className="num">{cevir("Tutar")}</th>
                    <th>{cevir("Kaydeden")}</th>
                    <th>{cevir("Durum")}</th>
                    <th>
                      <span className="sr-only-tr">{cevir("İşlemler")}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {odemeListesi.map((od) => {
                    const [et, sinif] = ODEME_KAYIT_DURUM[od.durum] ?? ["—", "t-gray"];
                    return (
                      <tr key={od.id}>
                        <td className="font-semibold">{cevir(odemeNo(od.odeme_no))}</td>
                        <td>{cevir(tarih(od.tarih))}</td>
                        <td>
                          {cevir("{0} hak ediş{1}", odemeAdet.get(od.id) ?? 0, od.aciklama ? ` · ${od.aciklama}` : "")}
                        </td>
                        <td>{cevir(od.yontem)}</td>
                        <td className="num font-semibold">{cevir(tl(od.tutar))}</td>
                        <td>{cevir(od.kaydeden?.ad_soyad ?? "—")}</td>
                        <td>
                          <span className={`tag ${sinif}`} title={cevir(od.ret_gerekcesi ?? undefined)}>
                            {cevir(et)}
                          </span>
                        </td>
                        <td className="text-right">
                          {od.durum === "onay_bekliyor" && (
                            <OdemeOnayDugmeleri ortak={o.id} odeme={od.id} no={odemeNo(od.odeme_no)} kendi={od.kaydeden_id === profil.id && profil.rol !== "ana_yonetici"} />
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <p className="m-0 border-t border-cizgi px-5 py-3 text-[13px] text-soluk">
            {cevir("Ödemeler sistem dışında yapılır ve buraya manuel kaydedilir. Kayıt yönetici onayından sonra “Ödendi” olur.")}
          </p>
        </section>
      )}

      {sekme === "gecmis" && (
        <section className="card overflow-hidden">
          {gecmis.length === 0 ? (
            <BosDurum
              baslik="İşlem geçmişi görüntülenemiyor"
              aciklama={profil.rol === "ana_yonetici" ? "Bu iş ortağı için kayıtlı işlem yok." : "İşlem geçmişini yalnızca Ana Yönetici görüntüleyebilir."}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="tb">
                <thead>
                  <tr>
                    <th>{cevir("Tarih")}</th>
                    <th>{cevir("Kullanıcı")}</th>
                    <th>{cevir("İşlem")}</th>
                    <th>{cevir("Eski değer")}</th>
                    <th>{cevir("Yeni değer")}</th>
                  </tr>
                </thead>
                <tbody>
                  {gecmis.map((g) => (
                    <tr key={g.k}>
                      <td>{cevir(tarihSaat(g.t))}</td>
                      <td className="font-semibold">{cevir(g.u)}</td>
                      <td>{cevir(g.i)}</td>
                      <td className="text-soluk">{cevir(g.o)}</td>
                      <td>{cevir(g.n)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </>
  );
}

function Ist({ baslik, deger, kucuk }: { baslik: string; deger: React.ReactNode; kucuk?: boolean }) {
  return (
    <div>
      <p className="m-0 text-xs text-soluk">{cevir(baslik)}</p>
      <p className={`h-baslik m-0 mt-1 font-extrabold ${kucuk ? "text-[15px]" : "text-xl"}`}>{cevir(deger)}</p>
    </div>
  );
}

const yaz = (v: unknown) => (v == null || v === "" ? "—" : String(v));

function islemSatirlari(
  d: { id: number; islem: string; tablo: string; onceki: Record<string, unknown> | null; yeni: Record<string, unknown> | null; created_at: string; profiller: { ad_soyad: string } | null },
  yoneticiAdi: Map<string, string>,
) {
  const u = d.profiller?.ad_soyad ?? "Sistem";
  const t = d.created_at;
  const s = (i: string, o: string, n: string, ek = "") => ({ k: `${d.id}${ek}`, t, u, i, o, n });
  const y = d.yeni ?? {};
  const e = d.onceki ?? {};
  if (d.tablo === "is_ortaklari") {
    if (d.islem === "insert") return [s("İş ortağı kaydı oluşturuldu", "—", yaz(y.isletme_adi ?? y.ad_soyad))];
    if (d.islem !== "update") return [];
    const satirlar = [];
    if (e.durum !== y.durum) satirlar.push(s("Durum değişti", DURUM_ADI[String(e.durum)] ?? yaz(e.durum), `${DURUM_ADI[String(y.durum)] ?? yaz(y.durum)}${y.durum_gerekcesi ? ` (${y.durum_gerekcesi})` : ""}`, "d"));
    for (const [alan, ad] of Object.entries(ALAN_ADI)) {
      if (JSON.stringify(e[alan] ?? null) === JSON.stringify(y[alan] ?? null)) continue;
      const degerYaz = (v: unknown) => (alan === "sorumlu_id" ? (yoneticiAdi.get(String(v)) ?? yaz(v)) : alan === "kullanici_id" ? (v ? "Bağlandı" : "—") : alan === "ulke" ? (v ? ulkeAdi(String(v)) : "—") : yaz(v));
      satirlar.push(s(`${ad} güncellendi`, degerYaz(e[alan]), degerYaz(y[alan]), alan));
    }
    return satirlar;
  }
  if (d.tablo === "is_ortagi_subeleri") {
    if (d.islem === "insert") return [s("Şube eklendi", "—", yaz(y.ad))];
    if (d.islem === "update" && e.aktif !== y.aktif) return [s("Şube durumu değişti", `${yaz(e.ad)} · ${e.aktif ? "Aktif" : "Pasif"}`, y.aktif ? "Aktif" : "Pasif")];
    return [];
  }
  if (d.tablo === "komisyon_anlasmalari") {
    const deger = (r: Record<string, unknown>) =>
      `${anlasmaNo(Number(r.anlasma_no))} · ${komisyonDegeri(String(r.model), r.tutar as number | null, r.yuzde as number | null, r.aciklama as string | null)}`;
    if (d.islem === "insert") return [s("Komisyon anlaşması oluşturuldu", "—", `${deger(y)} · ${tarih(String(y.baslangic))} itibarıyla`)];
    if (d.islem === "update" && e.bitis !== y.bitis) return [s("Komisyon anlaşması kapandı", deger(e), y.bitis ? `Bitiş ${tarih(String(y.bitis))}` : "Süresiz")];
    if (d.islem === "delete") return [s("Başlamamış anlaşma kaldırıldı", deger(e), "—")];
    return [];
  }
  if (d.tablo === "komisyon_odemeleri") {
    const no = odemeNo(Number(y.odeme_no ?? e.odeme_no));
    if (d.islem === "insert") return [s("Komisyon ödemesi kaydedildi", "—", `${no} · ${tl(Number(y.tutar))} · onay bekliyor`)];
    if (d.islem === "update" && e.durum !== y.durum)
      return [s(y.durum === "odendi" ? "Komisyon ödemesi onaylandı" : "Komisyon ödemesi reddedildi", `${no} · Onay bekliyor`, y.durum === "odendi" ? "Ödendi" : `Reddedildi${y.ret_gerekcesi ? ` (${y.ret_gerekcesi})` : ""}`)];
    return [];
  }
  return [];
}
