import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CalendarDays, Info, ListChecks, Lock, Phone } from "lucide-react";
import { oturumProfili, PERSONEL_ROLLERI, yoneticiMi } from "@/lib/oturum";
import { supabaseSunucu } from "@/lib/supabase/sunucu";
import {
  asamaSinifi,
  dokulmeSuresiEtiketi,
  FOTO_ACILARI,
  FOTO_KOVASI,
  GOREV_DURUMU,
  GORUSME_SONUCU,
  ISLEM_ZAMANI,
  KAYNAK_ADI,
  MUSTERI_DURUM_ETIKETI,
  ONCELIK,
  RANDEVU_DURUM_ETIKETI,
  TAHSILAT_DURUMU,
  TEKLIF_DURUMU,
  musteriNo,
  norwoodEtiketi,
  paraBicim,
  randevuTuruSinifi,
  surecNo,
  TEKNIK_ADI,
  tarih,
  tarihSaat,
  telefonBicim,
} from "@/lib/etiketler";
import { Avatar, BosDurum } from "@/components/ui";
import { GorevKutusu } from "@/components/ana-sayfa/GorevKutusu";
import { AdayAnaliziDuzenle, DetayMenusu, GorevFormu, GorusmeFormu, NotFormu, YeniSurecDugmesi } from "./Formlar";

export const metadata = { title: "Müşteri Kartı" };

const SEKMELER = [
  ["genel", "Genel Bakış"],
  ["gorusmeler", "Görüşmeler"],
  ["notlar", "Notlar"],
  ["gorevler", "Görevler"],
  ["randevular", "Randevular"],
  ["teklif", "Teklif ve Ödemeler"],
  ["gecmis", "İşlem Geçmişi"],
] as const;

type Ad = { ad_soyad: string } | null;

export default async function MusteriKarti({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ sekme?: string; yeni?: string }>;
}) {
  const { id } = await params;
  const { sekme: s, yeni } = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const profil = await oturumProfili();
  if (!PERSONEL_ROLLERI.includes(profil.rol)) redirect("/");
  const yonetici = yoneticiMi(profil);
  const sekme = SEKMELER.some(([k]) => k === s) ? s! : "genel";
  const supabase = await supabaseSunucu();

  const { data: m } = await supabase.from("musteri_listesi").select("*").eq("id", id).maybeSingle();
  if (!m) notFound();

  const [ek, fotoDosyalari, surecler, asamalar, gorusmeler, notlar, gorevler, randevular, teklifler, tahsilatlar, aktiviteler, asamaGecmisi, etiketler, satiscilar] =
    await Promise.all([
      supabase
        .from("musteriler")
        .select(
          "durum_gerekcesi, sac_dokulme_derecesi, dokulme_suresi_yil, islem_zamani, tercih_edilen_teknik, ulke, dil, tercih_edilen_iletisim, dusunulen_tarih, aciklama, ilk_iletisim_tarihi",
        )
        .eq("id", id)
        .single(),
      supabase.storage.from(FOTO_KOVASI).list(id, { limit: 10 }),
      supabase.from("satis_panosu").select("id, surec_no, hizmet, asama_id, asama_adi, sira, grup, acik, sorumlu_adi, teklif_tutari, teklif_para_birimi, kayip_nedeni, created_at").eq("musteri_id", id).order("created_at", { ascending: false }),
      supabase.from("satis_asamalari").select("id, ad, sira, grup").eq("aktif", true).order("sira"),
      supabase.from("gorusmeler").select("id, tur, tarih, sure_dakika, sonuc, notlar, profiller(ad_soyad)").eq("musteri_id", id).order("tarih", { ascending: false }),
      supabase.from("musteri_notlari").select("id, metin, ozel, created_at, profiller(ad_soyad)").eq("musteri_id", id).order("created_at", { ascending: false }),
      supabase
        .from("gorevler")
        .select("id, baslik, son_tarih, oncelik, durum, sorumlu:profiller!gorevler_sorumlu_id_fkey(ad_soyad)")
        .eq("musteri_id", id)
        .eq("arsiv", false)
        .is("ust_gorev_id", null)
        .order("son_tarih", { ascending: true, nullsFirst: false }),
      supabase
        .from("randevular")
        .select("id, baslangic, durum, notlar, randevu_turleri(ad), sorumlu:profiller!randevular_sorumlu_id_fkey(ad_soyad)")
        .eq("musteri_id", id)
        .order("baslangic", { ascending: false }),
      supabase.from("teklifler").select("id, versiyon, paket, normal_fiyat, indirim, son_fiyat, para_birimi, dahil_hizmetler, odeme_secenekleri, gecerlilik, durum, surec_id").eq("musteri_id", id).order("created_at", { ascending: false }),
      supabase.from("tahsilatlar").select("id, tarih, tutar, para_birimi, yontem, durum").eq("musteri_id", id).order("tarih", { ascending: false }),
      supabase.from("aktivite_listesi").select("id, tur, aciklama, created_at, kullanici_adi").eq("musteri_id", id).order("created_at", { ascending: false }).limit(100),
      supabase.from("asama_gecmisi_listesi").select("id, created_at, surec_no, onceki_asama, yeni_asama, aciklama, degistiren_adi").eq("musteri_id", id).order("created_at", { ascending: false }),
      supabase.from("musteri_etiketleri").select("etiketler(ad)").eq("musteri_id", id),
      supabase.from("profiller").select("id, ad_soyad").eq("rol", "satis_yoneticisi").eq("aktif", true).order("ad_soyad"),
    ]);

  const surecListesi = (surecler.data ?? []) as {
    id: string;
    surec_no: number;
    hizmet: string | null;
    asama_id: number;
    asama_adi: string;
    sira: number;
    grup: string;
    acik: boolean;
    sorumlu_adi: string | null;
    teklif_tutari: number | null;
    teklif_para_birimi: string | null;
    kayip_nedeni: string | null;
    created_at: string;
  }[];
  const aktifSurec = surecListesi.find((x) => x.acik) ?? surecListesi[0];
  const asamaListesi = ((asamalar.data ?? []) as { id: number; ad: string; sira: number; grup: string }[]).filter((a) => a.grup !== "kayip");
  const gorusmeListesi = (gorusmeler.data ?? []) as unknown as { id: string; tur: string; tarih: string; sure_dakika: number | null; sonuc: string; notlar: string | null; profiller: Ad }[];
  const notListesi = (notlar.data ?? []) as unknown as { id: number; metin: string; ozel: boolean; created_at: string; profiller: Ad }[];
  const gorevListesi = (gorevler.data ?? []) as unknown as { id: string; baslik: string; son_tarih: string | null; oncelik: string; durum: string; sorumlu: Ad }[];
  const randevuListesi = (randevular.data ?? []) as unknown as { id: string; baslangic: string; durum: string; notlar: string | null; randevu_turleri: { ad: string } | null; sorumlu: Ad }[];
  const teklifListesi = (teklifler.data ?? []) as {
    id: string;
    versiyon: number;
    paket: string;
    normal_fiyat: number;
    indirim: number;
    son_fiyat: number;
    para_birimi: string;
    dahil_hizmetler: string | null;
    odeme_secenekleri: string | null;
    gecerlilik: string | null;
    durum: string;
  }[];
  const tahsilatListesi = (tahsilatlar.data ?? []) as { id: string; tarih: string; tutar: number; para_birimi: string; yontem: string; durum: string }[];
  const etiketListesi = ((etiketler.data ?? []) as unknown as { etiketler: { ad: string } | null }[]).map((e) => e.etiketler?.ad).filter(Boolean) as string[];
  const bilgi = ek.data as {
    durum_gerekcesi: string | null;
    sac_dokulme_derecesi: string | null;
    dokulme_suresi_yil: number | null;
    islem_zamani: string | null;
    tercih_edilen_teknik: string | null;
    ulke: string | null;
    dil: string | null;
    tercih_edilen_iletisim: string | null;
    dusunulen_tarih: string | null;
    aciklama: string | null;
    ilk_iletisim_tarihi: string | null;
  } | null;

  // Aday fotoğrafları: gizli kovadan 1 saatlik imzalı bağlantılar
  const acilar = FOTO_ACILARI.map(([k]) => k);
  const fotoYollari = (fotoDosyalari.data ?? []).map((d) => d.name).filter((n) => acilar.includes(n));
  const fotolar: Record<string, string> = {};
  if (fotoYollari.length) {
    const { data: imzali } = await supabase.storage
      .from(FOTO_KOVASI)
      .createSignedUrls(fotoYollari.map((n) => `${id}/${n}`), 3600);
    for (const x of imzali ?? []) {
      if (x.signedUrl && x.path) fotolar[x.path.split("/")[1]] = x.signedUrl;
    }
  }

  const sonGorusme = gorusmeListesi[0];
  const simdi = new Date().toISOString();
  const yaklasanRandevu = randevuListesi.filter((r) => r.baslangic >= simdi && r.durum !== "iptal").at(-1);
  const acikGorevler = gorevListesi.filter((g) => g.durum !== "tamamlandi" && g.durum !== "iptal");
  const duzenlenebilir = m.durum === "aktif";

  const gecmis = [
    ...((aktiviteler.data ?? []) as { id: number; tur: string; aciklama: string; created_at: string; kullanici_adi: string | null }[])
      .filter((a) => a.tur !== "asama")
      .map((a) => ({ k: `a${a.id}`, t: a.created_at, u: a.kullanici_adi ?? "Sistem", i: a.aciklama, o: "—", n: "—" })),
    ...((asamaGecmisi.data ?? []) as { id: number; created_at: string; surec_no: number; onceki_asama: string | null; yeni_asama: string; aciklama: string | null; degistiren_adi: string | null }[]).map((h) => ({
      k: `h${h.id}`,
      t: h.created_at,
      u: h.degistiren_adi ?? "Sistem",
      i: h.onceki_asama ? `Satış aşaması değişti · ${surecNo(h.surec_no)}` : `Satış süreci açıldı · ${surecNo(h.surec_no)}`,
      o: h.onceki_asama ?? "—",
      n: h.yeni_asama + (h.aciklama ? ` (${h.aciklama})` : ""),
    })),
  ].sort((a, b) => (a.t < b.t ? 1 : -1));

  const sayilar: Record<string, number> = {
    gorusmeler: gorusmeListesi.length,
    notlar: notListesi.length,
    gorevler: gorevListesi.length,
    randevular: randevuListesi.length,
  };
  const [durumAdi, durumSinifi] = MUSTERI_DURUM_ETIKETI[m.durum] ?? [m.durum, "t-gray"];
  const kayitliTarih = tarih(m.created_at);

  return (
    <>
      <nav aria-label="Konum" className="text-[13px] text-soluk">
        <Link href="/" className="text-soluk underline">
          Ana Sayfa
        </Link>{" "}
        /{" "}
        <Link href="/musteriler" className="text-soluk underline">
          Müşteriler
        </Link>{" "}
        / <span className="font-semibold text-metin">{m.ad_soyad}</span>
      </nav>

      {/* ÜST KART */}
      <section className="card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-4">
            <Avatar ad={m.ad_soyad} boyut={56} />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="h-baslik m-0 text-2xl font-extrabold">{m.ad_soyad}</h1>
                <span className={`tag ${durumSinifi}`}>{durumAdi}</span>
                {aktifSurec && <span className={`tag ${asamaSinifi(aktifSurec.sira, aktifSurec.grup)}`}>{aktifSurec.asama_adi}</span>}
              </div>
              <p className="m-0 mt-1 text-sm text-soluk">
                {[musteriNo(m.musteri_no), `Kayıt ${kayitliTarih}`, m.sehir].filter(Boolean).join(" · ")}
              </p>
              {etiketListesi.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {etiketListesi.map((e) => (
                    <span key={e} className="lt">
                      {e}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {duzenlenebilir && (
              <>
                <Link className="btn btn-s" href={`/musteriler/${id}?sekme=gorusmeler`}>
                  <Phone />
                  Görüşme Ekle
                </Link>
                <Link className="btn btn-s" href={`/musteriler/${id}?sekme=gorevler&yeni=1`}>
                  <ListChecks />
                  Görev
                </Link>
              </>
            )}
            <DetayMenusu id={id} ad={m.ad_soyad} durum={m.durum} yonetici={yonetici} />
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-4 border-t border-cizgi-acik pt-5 lg:grid-cols-5">
          <Bilgi baslik="Telefon" deger={telefonBicim(m.telefon)} />
          <Bilgi baslik="E-posta" deger={m.e_posta ?? "—"} />
          <Bilgi baslik="Sorumlu satış yöneticisi" deger={m.sorumlu_adi ?? "Ortak havuzda"} />
          <Bilgi baslik="Yönlendiren iş ortağı" deger={m.is_ortagi_adi ?? "—"} />
          <Bilgi baslik="Son iletişim" deger={sonGorusme ? `${tarih(sonGorusme.tarih)} · ${sonGorusme.tur}` : "Henüz yok"} />
        </div>

        {/* AŞAMA ÇUBUĞU */}
        {aktifSurec && (
          <div className="mt-5 border-t border-cizgi-acik pt-5">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-[13px]">
              <span className="font-semibold text-ikincil">
                Satış süreci {surecNo(aktifSurec.surec_no)}
                {aktifSurec.grup !== "kayip" ? ` · ${aktifSurec.sira} / ${asamaListesi.length} aşama` : ` · ${aktifSurec.asama_adi}`}
              </span>
              <Link href="/satis-yonetimi" className="font-semibold">
                Satış panosunda gör
              </Link>
            </div>
            <ol aria-label="Satış aşamaları" className="m-0 flex list-none gap-1 p-0">
              {asamaListesi.map((a) => {
                const kayip = aktifSurec.grup === "kayip";
                const durum = kayip ? "" : a.sira < aktifSurec.sira ? "(tamamlandı)" : a.sira === aktifSurec.sira ? "(güncel)" : "";
                const renk = kayip ? "#E3E6EC" : a.sira < aktifSurec.sira ? "#0F1E3D" : a.sira === aktifSurec.sira ? "#C9A86A" : "#E3E6EC";
                return (
                  <li key={a.id} title={a.ad} className="h-2 flex-1 rounded-full" style={{ background: renk }}>
                    <span className="sr-only-tr">
                      {a.ad} {durum}
                    </span>
                  </li>
                );
              })}
            </ol>
            <div className="mt-2 flex justify-between text-xs text-soluk">
              <span>{asamaListesi[0]?.ad}</span>
              {aktifSurec.grup !== "kayip" && <span className="font-semibold text-metin">{aktifSurec.asama_adi}</span>}
              <span>{asamaListesi.at(-1)?.ad}</span>
            </div>
          </div>
        )}
      </section>

      {m.durum !== "aktif" && (
        <div role="note" className="flex items-start gap-2.5 rounded-xl border border-[#F5D2AE] bg-[#FDEEDF] px-4 py-3 text-[13px] text-[#6E3507]">
          <Info className="mt-0.5 h-4 w-4 flex-none" />
          <span>
            Bu müşteri {m.durum === "pasif" ? "pasif" : "arşivde"}. Yeni satış süreci, görüşme ve görev eklenemez.
            {bilgi?.durum_gerekcesi && (
              <>
                {" "}
                Gerekçe: <strong>{bilgi.durum_gerekcesi}</strong>
              </>
            )}
          </span>
        </div>
      )}

      {/* SEKMELER */}
      <div role="tablist" aria-label="Müşteri bölümleri" className="flex overflow-x-auto border-b border-cizgi">
        {SEKMELER.map(([k, ad]) => (
          <Link key={k} href={k === "genel" ? `/musteriler/${id}` : `/musteriler/${id}?sekme=${k}`} className="tab" role="tab" aria-selected={sekme === k} scroll={false}>
            {ad}
            {sayilar[k] ? <span className="rounded-full bg-[#EEF0F4] px-2 py-0.5 text-xs text-ikincil">{sayilar[k]}</span> : null}
          </Link>
        ))}
      </div>

      {sekme === "genel" && (
        <div className="grid items-start gap-5 lg:grid-cols-[1.1fr_1fr]">
          <section className="card p-5">
            <h2 className="m-0 mb-2 text-base font-semibold">Müşteri bilgileri</h2>
            <dl className="kv m-0">
              <div>
                <dt>İlk başvuru kaynağı</dt>
                <dd className="flex items-center gap-1.5">
                  {m.kaynak === "berber" ? "İş Ortağı Yönlendirmesi" : (KAYNAK_ADI[m.kaynak] ?? m.kaynak)}
                  <Lock className="h-3.5 w-3.5 text-silik" aria-label="Değiştirilemez" />
                </dd>
              </div>
              <div>
                <dt>İlk başvuru tarihi</dt>
                <dd>{kayitliTarih}</dd>
              </div>
              <div>
                <dt>İlk iletişim</dt>
                <dd>{bilgi?.ilk_iletisim_tarihi ? tarihSaat(bilgi.ilk_iletisim_tarihi) : "Henüz yok"}</dd>
              </div>
              <div>
                <dt>İlgilendiği işlem</dt>
                <dd>{m.talep ?? "—"}</dd>
              </div>
              <div>
                <dt>Saç dökülme derecesi</dt>
                <dd>{norwoodEtiketi(bilgi?.sac_dokulme_derecesi) ?? "—"}</dd>
              </div>
              <div>
                <dt>Dökülme süresi</dt>
                <dd>{dokulmeSuresiEtiketi(bilgi?.dokulme_suresi_yil) ?? "—"}</dd>
              </div>
              <div>
                <dt>İşlem zamanı tercihi</dt>
                <dd>{bilgi?.islem_zamani ? (ISLEM_ZAMANI[bilgi.islem_zamani] ?? bilgi.islem_zamani) : "—"}</dd>
              </div>
              <div>
                <dt>Tercih edilen teknik</dt>
                <dd>{bilgi?.tercih_edilen_teknik ? (TEKNIK_ADI[bilgi.tercih_edilen_teknik] ?? bilgi.tercih_edilen_teknik) : "—"}</dd>
              </div>
              <div>
                <dt>Ülke</dt>
                <dd>{bilgi?.ulke ?? "—"}</dd>
              </div>
              <div>
                <dt>İletişim dili</dt>
                <dd>{bilgi?.dil ?? "—"}</dd>
              </div>
              <div>
                <dt>Tercih edilen iletişim</dt>
                <dd>{bilgi?.tercih_edilen_iletisim ?? "—"}</dd>
              </div>
              {bilgi?.dusunulen_tarih && (
                <div>
                  <dt>Düşündüğü tarih</dt>
                  <dd>{tarih(bilgi.dusunulen_tarih)}</dd>
                </div>
              )}
            </dl>
            {bilgi?.aciklama && <p className="m-0 mt-3 text-sm text-ikincil">{bilgi.aciklama}</p>}
            <div className="mt-4 border-t border-cizgi pt-4">
              <div className="mb-2.5 flex items-center justify-between gap-3">
                <h3 className="m-0 text-sm font-semibold">Fotoğraflar</h3>
                {duzenlenebilir && (
                  <AdayAnaliziDuzenle
                    musteriId={id}
                    fotolar={fotolar}
                    deger={{
                      sac_dokulme_derecesi: bilgi?.sac_dokulme_derecesi ?? "",
                      dokulme_suresi_yil: bilgi?.dokulme_suresi_yil?.toString() ?? "",
                      islem_zamani: bilgi?.islem_zamani ?? "",
                      tercih_edilen_teknik: bilgi?.tercih_edilen_teknik ?? "",
                      ulke: bilgi?.ulke ?? "",
                      dil: bilgi?.dil ?? "",
                    }}
                  />
                )}
              </div>
              <div className="grid grid-cols-4 gap-2">
                {FOTO_ACILARI.map(([aci, ad]) => (
                  <figure key={aci} className="m-0 flex flex-col gap-1">
                    {fotolar[aci] ? (
                      <a href={fotolar[aci]} target="_blank" rel="noreferrer" className="block aspect-square overflow-hidden rounded-[10px] border border-cizgi">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={fotolar[aci]} alt={`${ad} fotoğrafı`} className="h-full w-full object-cover" />
                      </a>
                    ) : (
                      <div className="flex aspect-square items-center justify-center rounded-[10px] border border-dashed border-cizgi bg-zemin text-xs text-silik">Yok</div>
                    )}
                    <figcaption className="text-xs text-soluk">{ad}</figcaption>
                  </figure>
                ))}
              </div>
            </div>
          </section>
          <div className="flex flex-col gap-5">
            <section className="card p-5">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h2 className="m-0 text-base font-semibold">Satış süreçleri</h2>
                {duzenlenebilir && <YeniSurecDugmesi musteriId={id} satiscilar={yonetici ? ((satiscilar.data ?? []) as { id: string; ad_soyad: string }[]) : []} />}
              </div>
              {surecListesi.length === 0 ? (
                <p className="m-0 text-sm text-soluk">Henüz satış süreci yok.</p>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {surecListesi.map((x) => (
                    <Link
                      key={x.id}
                      href="/satis-yonetimi"
                      className="flex flex-col gap-1 rounded-xl border border-cizgi px-3.5 py-3 text-metin no-underline hover:bg-[#FAFBFC]"
                    >
                      <span className="flex flex-wrap items-center justify-between gap-2">
                        <strong className="text-sm">
                          {surecNo(x.surec_no)}
                          {x.hizmet ? ` · ${x.hizmet}` : ""}
                        </strong>
                        <span className={`tag ${asamaSinifi(x.sira, x.grup)}`}>{x.asama_adi}</span>
                      </span>
                      <span className="text-xs text-soluk">
                        {[
                          `Açılış ${tarih(x.created_at)}`,
                          x.sorumlu_adi,
                          x.teklif_tutari != null ? paraBicim(x.teklif_tutari, x.teklif_para_birimi ?? "TRY", false) : null,
                          x.kayip_nedeni && x.grup === "kayip" ? `Neden: ${x.kayip_nedeni}` : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </section>
            <section className="card p-5">
              <h2 className="m-0 mb-3 text-base font-semibold">Yaklaşan</h2>
              {!yaklasanRandevu && acikGorevler.length === 0 && <p className="m-0 text-sm text-soluk">Planlanmış randevu veya açık görev yok.</p>}
              {yaklasanRandevu && (
                <div className="flex items-center gap-3 border-b border-cizgi-acik py-2.5">
                  <span className="grid h-11 w-11 flex-none place-items-center rounded-xl bg-altin-100 text-center leading-none text-altin-metin">
                    <CalendarDays className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{yaklasanRandevu.randevu_turleri?.ad}</span>
                    <span className="block text-xs text-soluk">
                      {tarihSaat(yaklasanRandevu.baslangic)} · {yaklasanRandevu.sorumlu?.ad_soyad}
                    </span>
                  </span>
                </div>
              )}
              {acikGorevler.slice(0, 4).map((g) => (
                <div key={g.id} className="flex items-center gap-3 border-b border-cizgi-acik py-2.5 last:border-0">
                  <GorevKutusu id={g.id} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{g.baslik}</span>
                    <span className="block text-xs text-soluk">
                      {g.son_tarih ? `Son tarih: ${tarih(g.son_tarih)}` : "Son tarih yok"}
                      {g.sorumlu ? ` · ${g.sorumlu.ad_soyad}` : ""}
                    </span>
                  </span>
                  <span className={`tag ${ONCELIK[g.oncelik]?.[1] ?? "t-gray"}`}>{ONCELIK[g.oncelik]?.[0]}</span>
                </div>
              ))}
            </section>
          </div>
        </div>
      )}

      {sekme === "gorusmeler" && (
        <div className="grid items-start gap-5 lg:grid-cols-[1.4fr_1fr]">
          <section className="card p-5">
            <h2 className="m-0 mb-3 text-base font-semibold">Görüşme geçmişi</h2>
            {gorusmeListesi.length === 0 ? (
              <p className="m-0 text-sm text-soluk">Henüz görüşme kaydı yok. İlk görüşme kaydedildiğinde 24 saat kuralı tamamlanır.</p>
            ) : (
              <ol className="m-0 flex list-none flex-col p-0">
                {gorusmeListesi.map((c) => (
                  <li key={c.id} className="border-b border-cizgi-acik py-3.5 last:border-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="flex items-center gap-2">
                        <span className="tag t-blue">{c.tur}</span>
                        <strong className="text-sm">{c.profiller?.ad_soyad ?? "—"}</strong>
                      </span>
                      <span className="text-xs text-soluk">
                        {tarihSaat(c.tarih)}
                        {c.sure_dakika ? ` · ${c.sure_dakika} dk` : ""}
                      </span>
                    </div>
                    {c.notlar && <p className="m-0 mt-2 text-sm leading-relaxed text-govde">{c.notlar}</p>}
                    <p className="m-0 mt-1.5 text-[13px] text-soluk">
                      Sonuç: <strong className="text-metin">{GORUSME_SONUCU[c.sonuc] ?? c.sonuc}</strong>
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </section>
          {duzenlenebilir && <GorusmeFormu musteriId={id} surecId={aktifSurec?.acik ? aktifSurec.id : null} />}
        </div>
      )}

      {sekme === "notlar" && (
        <section className="card p-5">
          {duzenlenebilir && <NotFormu musteriId={id} />}
          {notListesi.length === 0 ? (
            <p className="m-0 mt-4 text-sm text-soluk">Henüz not yok.</p>
          ) : (
            notListesi.map((n) => (
              <article key={n.id} className="border-t border-cizgi-acik py-3.5 first:border-0">
                <div className="flex flex-wrap items-center gap-2 text-[13px] text-soluk">
                  <strong className="text-metin">{n.profiller?.ad_soyad ?? "—"}</strong>· {tarihSaat(n.created_at)}
                  {n.ozel && <span className="tag t-gold">Özel not</span>}
                </div>
                <p className="m-0 mt-1.5 whitespace-pre-line text-sm leading-relaxed text-govde">{n.metin}</p>
              </article>
            ))
          )}
        </section>
      )}

      {sekme === "gorevler" && (
        <>
          {duzenlenebilir && <GorevFormu musteriId={id} acikBaslar={yeni === "1"} satiscilar={yonetici ? ((satiscilar.data ?? []) as { id: string; ad_soyad: string }[]) : []} />}
          <section className="card overflow-hidden">
            {gorevListesi.length === 0 ? (
              <BosDurum baslik="Bu müşteri için görev yok" aciklama="Takip edilecek işleri görev olarak ekleyin." />
            ) : (
              <div className="overflow-x-auto">
                <table className="tb">
                  <thead>
                    <tr>
                      <th>Görev</th>
                      <th>Sorumlu</th>
                      <th>Son tarih</th>
                      <th>Öncelik</th>
                      <th>Durum</th>
                    </tr>
                  </thead>
                  <tbody>
                    {gorevListesi.map((g) => (
                      <tr key={g.id}>
                        <td className="font-semibold">
                          <Link href={`/gorevler?g=${g.id}`}>{g.baslik}</Link>
                        </td>
                        <td>{g.sorumlu?.ad_soyad ?? "—"}</td>
                        <td>{g.son_tarih ? tarih(g.son_tarih) : "—"}</td>
                        <td>
                          <span className={`tag ${ONCELIK[g.oncelik]?.[1]}`}>{ONCELIK[g.oncelik]?.[0]}</span>
                        </td>
                        <td>
                          <span className={`tag ${GOREV_DURUMU[g.durum]?.[1]}`}>{GOREV_DURUMU[g.durum]?.[0]}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {sekme === "randevular" && (
        <section className="card overflow-hidden">
          {randevuListesi.length === 0 ? (
            <BosDurum baslik="Randevu yok" aciklama="Randevu planlama 4. aşamada randevu modülüyle eklenecek." ikon={<CalendarDays className="h-[26px] w-[26px]" />} />
          ) : (
            <div className="overflow-x-auto">
              <table className="tb">
                <thead>
                  <tr>
                    <th>Tarih</th>
                    <th>Tür</th>
                    <th>Doktor / Görevli</th>
                    <th>Not</th>
                    <th>Durum</th>
                  </tr>
                </thead>
                <tbody>
                  {randevuListesi.map((r) => (
                    <tr key={r.id}>
                      <td>{tarihSaat(r.baslangic)}</td>
                      <td>
                        <span className={`tag ${randevuTuruSinifi(r.randevu_turleri?.ad ?? "")}`}>{r.randevu_turleri?.ad}</span>
                      </td>
                      <td>{r.sorumlu?.ad_soyad ?? "—"}</td>
                      <td className="max-w-[260px] truncate">{r.notlar ?? "—"}</td>
                      <td>
                        <span className={`tag ${RANDEVU_DURUM_ETIKETI[r.durum]?.[1]}`}>{RANDEVU_DURUM_ETIKETI[r.durum]?.[0]}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {sekme === "teklif" && (
        <div className="grid items-start gap-5 lg:grid-cols-2">
          {teklifListesi.length === 0 ? (
            <section className="card lg:col-span-2">
              <BosDurum baslik="Teklif yok" aciklama="Teklif oluşturma ve ödeme planı 5. aşamada eklenecek." />
            </section>
          ) : (
            teklifListesi.slice(0, 1).map((t) => (
              <section key={t.id} className="card p-5">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h2 className="m-0 text-base font-semibold">Teklif · sürüm {t.versiyon}</h2>
                  <span className={`tag ${TEKLIF_DURUMU[t.durum]?.[1]}`}>{TEKLIF_DURUMU[t.durum]?.[0]}</span>
                </div>
                <dl className="kv m-0">
                  <div>
                    <dt>Paket / hizmet</dt>
                    <dd>{t.paket}</dd>
                  </div>
                  <div>
                    <dt>Normal fiyat</dt>
                    <dd>{paraBicim(t.normal_fiyat, t.para_birimi)}</dd>
                  </div>
                  <div>
                    <dt>İndirim</dt>
                    <dd>−{paraBicim(t.indirim, t.para_birimi)}</dd>
                  </div>
                  <div>
                    <dt>Son fiyat</dt>
                    <dd>{paraBicim(t.son_fiyat, t.para_birimi)}</dd>
                  </div>
                  {t.dahil_hizmetler && (
                    <div>
                      <dt>Dahil hizmetler</dt>
                      <dd>{t.dahil_hizmetler}</dd>
                    </div>
                  )}
                  {t.odeme_secenekleri && (
                    <div>
                      <dt>Ödeme seçenekleri</dt>
                      <dd>{t.odeme_secenekleri}</dd>
                    </div>
                  )}
                  {t.gecerlilik && (
                    <div>
                      <dt>Geçerlilik</dt>
                      <dd>{tarih(t.gecerlilik)}&apos;e kadar</dd>
                    </div>
                  )}
                </dl>
              </section>
            ))
          )}
          {teklifListesi.length > 0 && (
            <section className="card p-5">
              <h2 className="m-0 mb-3 text-base font-semibold">Tahsilatlar</h2>
              {tahsilatListesi.length === 0 ? (
                <p className="m-0 text-sm text-soluk">Henüz tahsilat yok.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="tb">
                    <thead>
                      <tr>
                        <th>Tarih</th>
                        <th>Yöntem</th>
                        <th>Tutar</th>
                        <th>Onay</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tahsilatListesi.map((t) => (
                        <tr key={t.id}>
                          <td>{tarih(t.tarih)}</td>
                          <td>{t.yontem}</td>
                          <td className="font-semibold">{paraBicim(t.tutar, t.para_birimi)}</td>
                          <td>
                            <span className={`tag ${TAHSILAT_DURUMU[t.durum]?.[1]}`}>{TAHSILAT_DURUMU[t.durum]?.[0]}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <p className="m-0 mt-3 text-[13px] text-soluk">Nakit tahsilatlar finans onayından sonra kesinleşir.</p>
            </section>
          )}
        </div>
      )}

      {sekme === "gecmis" && (
        <section className="card overflow-hidden">
          {gecmis.length === 0 ? (
            <BosDurum baslik="İşlem geçmişi boş" />
          ) : (
            <div className="overflow-x-auto">
              <table className="tb">
                <thead>
                  <tr>
                    <th>Tarih</th>
                    <th>Kullanıcı</th>
                    <th>İşlem</th>
                    <th>Eski değer</th>
                    <th>Yeni değer</th>
                  </tr>
                </thead>
                <tbody>
                  {gecmis.map((g) => (
                    <tr key={g.k}>
                      <td>{tarihSaat(g.t)}</td>
                      <td>{g.u}</td>
                      <td className="whitespace-normal">{g.i}</td>
                      <td className="text-soluk">{g.o}</td>
                      <td>{g.n}</td>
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

function Bilgi({ baslik, deger }: { baslik: string; deger: string }) {
  return (
    <div className="min-w-0">
      <p className="m-0 text-xs text-soluk">{baslik}</p>
      <p className="m-0 mt-1 truncate text-sm font-semibold" title={deger}>
        {deger}
      </p>
    </div>
  );
}
