import Link from "next/link";
import { redirect } from "next/navigation";
import { Download, Users } from "lucide-react";
import { oturumProfili, PERSONEL_ROLLERI, yoneticiMi } from "@/lib/oturum";
import { supabaseSunucu } from "@/lib/supabase/sunucu";
import { asamaSinifi, KAYNAK_ADI, musteriNo, tarih, telefonBicim } from "@/lib/etiketler";
import { BosDurum, HataDurum, SayfaBasligi } from "@/components/ui";
import { durumSec, musteriSorgusu, SEKMELER, type ListeParametreleri, type MusteriSatiri } from "./sorgu";
import { Filtreler, SayfaBoyutu } from "./Filtreler";
import { SatirMenusu } from "./SatirMenusu";
import { YeniMusteriDugmesi, YeniMusteriPaneli } from "./YeniMusteriPaneli";
import { cevir, yerel } from "@/lib/i18n";

export const generateMetadata = () => ({ title: cevir("Müşteriler") });

const KISA_TARIH = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString(yerel(), { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Istanbul" }) : "—";

export default async function Musteriler({ searchParams }: { searchParams: Promise<ListeParametreleri> }) {
  const p = await searchParams;
  const profil = await oturumProfili();
  if (!PERSONEL_ROLLERI.includes(profil.rol)) redirect("/");
  const yonetici = yoneticiMi(profil);
  const supabase = await supabaseSunucu();

  const durum = durumSec(p.d);
  const boyut = [10, 20, 50].includes(Number(p.n)) ? Number(p.n) : 20;
  const sayfa = Math.max(1, Number(p.s) || 1);

  const [liste, sayilar, asamalar, satiscilar, ortaklar] = await Promise.all([
    musteriSorgusu(
      supabase,
      p,
      "id, musteri_no, ad_soyad, telefon, kaynak, durum, is_ortagi_adi, sorumlu_id, sorumlu_adi, surec_id, asama_adi, asama_sira, son_iletisim, created_at",
      true,
    ).range((sayfa - 1) * boyut, sayfa * boyut - 1),
    Promise.all(
      SEKMELER.map(([k]) => supabase.from("musteri_listesi").select("id", { count: "exact", head: true }).eq("durum", k)),
    ),
    supabase.from("satis_asamalari").select("id, ad, sira").eq("aktif", true).order("sira"),
    supabase.from("profiller").select("id, ad_soyad").eq("rol", "satis_yoneticisi").eq("aktif", true).order("ad_soyad"),
    supabase.from("is_ortaklari").select("id, ad_soyad, isletme_adi, sehir").eq("durum", "aktif").order("ad_soyad"),
  ]);

  const satirlar = (liste.data ?? []) as unknown as MusteriSatiri[];
  const toplam = liste.count ?? 0;
  const sayfaSayisi = Math.max(1, Math.ceil(toplam / boyut));
  const filtreVar = !!(p.q || p.asama || p.kaynak || p.sorumlu);
  const genelToplam = sayilar.reduce((t, r) => t + (r.count ?? 0), 0);

  const baglanti = (degisen: Partial<ListeParametreleri>) => {
    const u = new URLSearchParams();
    const birlesik = { ...p, yeni: undefined, ...degisen };
    for (const [k, v] of Object.entries(birlesik)) if (v) u.set(k, String(v));
    const s = u.toString();
    return s ? `/musteriler?${s}` : "/musteriler";
  };
  const siralamaOku = (alan: "ad" | "tarih") => {
    const aktif = (p.sira ?? "tarih") === alan;
    if (!aktif) return "↕";
    const artan = alan === "ad" ? p.yon !== "desc" : p.yon === "asc";
    return artan ? "↑" : "↓";
  };
  const siralamaBaglantisi = (alan: "ad" | "tarih") => {
    const aktif = (p.sira ?? "tarih") === alan;
    const artan = alan === "ad" ? p.yon !== "desc" : p.yon === "asc";
    const yeniYon = aktif ? (artan ? "desc" : "asc") : alan === "ad" ? "asc" : "desc";
    return baglanti({ sira: alan === "tarih" ? undefined : alan, yon: yeniYon, s: undefined });
  };

  const secenekler = {
    asamalar: (asamalar.data ?? []) as { id: number; ad: string; sira: number }[],
    satiscilar: (satiscilar.data ?? []) as { id: string; ad_soyad: string }[],
    ortaklar: ((ortaklar.data ?? []) as { id: string; ad_soyad: string; isletme_adi: string | null; sehir: string | null }[]).map((o) => ({
      id: o.id,
      ad: [o.isletme_adi || o.ad_soyad, o.sehir].filter(Boolean).join(" · "),
    })),
  };

  return (
    <>
      <SayfaBasligi
        baslik="Müşteriler"
        aciklama="Tüm müşteri kayıtları, ilk başvuru kaynakları ve güncel satış aşamaları."
        konum={[{ ad: "Ana Sayfa", yol: "/" }, { ad: "Müşteriler" }]}
      >
        <a className="btn btn-s hidden sm:inline-flex" href={`/musteriler/disa-aktar?${new URLSearchParams(Object.entries({ ...p, yeni: "" }).filter(([, v]) => v) as [string, string][]).toString()}`}>
          <Download />
          {cevir("Dışa Aktar")}
        </a>
        <YeniMusteriDugmesi />
      </SayfaBasligi>

      <div role="tablist" aria-label={cevir("Kayıt durumu")} className="flex flex-wrap border-b border-cizgi">
        {SEKMELER.map(([k, ad], i) => (
          <Link key={k} href={baglanti({ d: k === "aktif" ? undefined : k, s: undefined })} className="tab" role="tab" aria-selected={durum === k}>
            {cevir(ad)} <span className="text-xs font-semibold text-silik">({cevir((sayilar[i].count ?? 0).toLocaleString(yerel()))})</span>
          </Link>
        ))}
      </div>

      <section className="card overflow-visible">
        <Filtreler
          p={p}
          asamalar={secenekler.asamalar}
          satiscilar={secenekler.satiscilar}
          yonetici={yonetici}
          filtreVar={filtreVar}
        />

        {liste.error ? (
          <div className="p-4">
            <HataDurum baslik="Müşteri listesi yüklenemedi" aciklama="Bağlantınızı kontrol edip yeniden deneyin." />
          </div>
        ) : satirlar.length === 0 ? (
          filtreVar ? (
            <BosDurum baslik="Aramanızla eşleşen müşteri bulunamadı" aciklama="Farklı bir arama deneyin veya filtreleri temizleyin.">
              <Link className="btn btn-s btn-sm" href={baglanti({ q: undefined, asama: undefined, kaynak: undefined, sorumlu: undefined, s: undefined })}>
                {cevir("Filtreleri Temizle")}
              </Link>
              <YeniMusteriDugmesi kucuk />
            </BosDurum>
          ) : (
            <BosDurum
              ikon={<Users className="h-[26px] w-[26px]" strokeWidth={1.8} />}
              baslik={durum === "aktif" ? "Henüz müşteri kaydı yok" : durum === "pasif" ? "Pasif müşteri yok" : "Arşivde müşteri yok"}
              aciklama={durum === "aktif" ? "İlk müşteriyi ekleyin veya müşteri adayları havuzundan sahiplenin." : undefined}
            >
              {durum === "aktif" && <YeniMusteriDugmesi kucuk />}
            </BosDurum>
          )
        ) : (
          <>
            {/* Masaüstü tablo */}
            <div className="hidden overflow-x-auto md:block">
              <table className="tb">
                <thead>
                  <tr>
                    <th>
                      <Link href={siralamaBaglantisi("ad")} className="inline-flex items-center gap-1 text-soluk no-underline">
                        {cevir("Ad Soyad ")}<span aria-hidden="true">{cevir(siralamaOku("ad"))}</span>
                      </Link>
                    </th>
                    <th>{cevir("Telefon")}</th>
                    <th>{cevir("İlk başvuru kaynağı")}</th>
                    <th>{cevir("İlgili iş ortağı")}</th>
                    <th>{cevir("Sorumlu satış yöneticisi")}</th>
                    <th>{cevir("Güncel satış aşaması")}</th>
                    <th>{cevir("Son iletişim")}</th>
                    <th>
                      <Link href={siralamaBaglantisi("tarih")} className="inline-flex items-center gap-1 text-soluk no-underline">
                        {cevir("Kayıt tarihi ")}<span aria-hidden="true">{cevir(siralamaOku("tarih"))}</span>
                      </Link>
                    </th>
                    <th>
                      <span className="sr-only-tr">{cevir("İşlemler")}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {satirlar.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <Link href={`/musteriler/${r.id}`} className="flex flex-col no-underline">
                          <span className="font-semibold text-metin">{cevir(r.ad_soyad)}</span>
                          <span className="text-xs text-soluk">{cevir(musteriNo(r.musteri_no))}</span>
                        </Link>
                      </td>
                      <td className="tabular-nums">{cevir(telefonBicim(r.telefon))}</td>
                      <td>{cevir(KAYNAK_ADI[r.kaynak] ?? r.kaynak)}</td>
                      <td className={r.is_ortagi_adi ? "" : "text-silik"}>{cevir(r.is_ortagi_adi ?? "—")}</td>
                      <td className={r.sorumlu_adi ? "" : "text-silik"}>{cevir(r.sorumlu_adi ?? "Ortak havuzda")}</td>
                      <td>{r.asama_adi ? <span className={`tag ${asamaSinifi(r.asama_sira)}`}>{cevir(r.asama_adi)}</span> : <span className="text-silik">—</span>}</td>
                      <td>{cevir(KISA_TARIH(r.son_iletisim))}</td>
                      <td>{cevir(tarih(r.created_at))}</td>
                      <td className="relative w-12 text-right">
                        <SatirMenusu id={r.id} ad={r.ad_soyad} durum={r.durum} yonetici={yonetici} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobil kartlar */}
            <ul className="m-0 flex list-none flex-col gap-2.5 p-3 md:hidden">
              {satirlar.map((r) => (
                <li key={r.id}>
                  <Link href={`/musteriler/${r.id}`} className="block rounded-[14px] border border-cizgi bg-white p-3.5 text-metin no-underline">
                    <span className="flex items-start justify-between gap-2">
                      <span>
                        <span className="block text-[15px] font-bold">{cevir(r.ad_soyad)}</span>
                        <span className="mt-0.5 block text-[13px] text-soluk">{cevir(telefonBicim(r.telefon))}</span>
                      </span>
                      {r.asama_adi && <span className={`tag ${asamaSinifi(r.asama_sira)}`}>{cevir(r.asama_adi)}</span>}
                    </span>
                    <span className="mt-2.5 flex justify-between gap-2 text-xs text-soluk">
                      <span>{cevir(r.is_ortagi_adi ?? KAYNAK_ADI[r.kaynak])}</span>
                      <span>{cevir("Son iletişim {0}", KISA_TARIH(r.son_iletisim))}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>

            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-[13px] text-soluk">
              <span>
                {cevir("{0} kayıt gösteriliyor · toplam {1} müşteri", satirlar.length.toLocaleString(yerel()), genelToplam.toLocaleString(yerel()))}
              </span>
              <div className="flex flex-wrap items-center gap-3">
                <SayfaBoyutu boyut={boyut} />
                <Sayfalama sayfa={sayfa} sayfaSayisi={sayfaSayisi} baglanti={(s) => baglanti({ s: s > 1 ? String(s) : undefined })} />
              </div>
            </div>
          </>
        )}
      </section>
      <p className="m-0 text-[13px] text-soluk">
        {cevir("Pasif müşteriler listede kalır ancak yeni satış süreci açılamaz. Arşivdeki müşteriler yalnızca Arşiv sekmesinde görünür ve geri alınabilir.")}
      </p>

      <YeniMusteriPaneli
        acikBaslar={p.yeni === "1"}
        rol={profil.rol}
        benimId={profil.id}
        satiscilar={secenekler.satiscilar}
        ortaklar={secenekler.ortaklar}
      />
    </>
  );
}

function Sayfalama({ sayfa, sayfaSayisi, baglanti }: { sayfa: number; sayfaSayisi: number; baglanti: (s: number) => string }) {
  const sayfalar = new Set([1, sayfa - 1, sayfa, sayfa + 1, sayfaSayisi].filter((s) => s >= 1 && s <= sayfaSayisi));
  const sirali = [...sayfalar].sort((a, b) => a - b);
  return (
    <nav aria-label={cevir("Sayfalama")} className="flex items-center gap-1.5">
      {sayfa > 1 ? (
        <Link className="btn btn-s btn-sm" href={baglanti(sayfa - 1)}>
          {cevir("Önceki")}
        </Link>
      ) : (
        <span className="btn btn-s btn-sm" aria-disabled="true">
          {cevir("Önceki")}
        </span>
      )}
      {sirali.map((s, i) => (
        <span key={s} className="flex items-center gap-1.5">
          {i > 0 && s - sirali[i - 1] > 1 && <span className="px-1">…</span>}
          <Link className={`btn btn-sm ${s === sayfa ? "btn-p" : "btn-t"}`} aria-current={s === sayfa ? "page" : undefined} href={baglanti(s)}>
            {s}
          </Link>
        </span>
      ))}
      {sayfa < sayfaSayisi ? (
        <Link className="btn btn-s btn-sm" href={baglanti(sayfa + 1)}>
          {cevir("Sonraki")}
        </Link>
      ) : (
        <span className="btn btn-s btn-sm" aria-disabled="true">
          {cevir("Sonraki")}
        </span>
      )}
    </nav>
  );
}
