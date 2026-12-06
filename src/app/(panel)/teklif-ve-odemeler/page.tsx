import { redirect } from "next/navigation";
import { oturumProfili, PERSONEL_ROLLERI, yoneticiMi } from "@/lib/oturum";
import { supabaseSunucu } from "@/lib/supabase/sunucu";
import { gunKodu, suAn } from "@/lib/etiketler";
import { HataDurum } from "@/components/ui";
import { TeklifListesi, type TeklifSatiri, type Surum } from "./TeklifListesi";
import { cevir } from "@/lib/i18n";

export const generateMetadata = () => ({ title: cevir("Teklifler ve Ödemeler") });

export default async function Teklifler() {
  const profil = await oturumProfili();
  if (!PERSONEL_ROLLERI.includes(profil.rol)) redirect("/");
  const supabase = await supabaseSunucu();

  const [liste, surumler, surecler, ayar, onay] = await Promise.all([
    supabase
      .from("teklif_listesi")
      .select("id, teklif_no, versiyon, musteri_id, ad_soyad, surec_no, paket, normal_fiyat, indirim, son_fiyat, dahil_hizmetler, odeme_secenekleri, gecerlilik, notlar, durum, olusturan_id, hazirlayan, created_at, guncellendi, para_birimi, doviz_kuru, tl_karsiligi, islem_fiyati, kalemler, kapora")
      .order("teklif_no", { ascending: false })
      .limit(500),
    supabase.from("teklif_surumleri").select("teklif_id, versiyon, ozet, created_at, olusturan:profiller(ad_soyad)").order("versiyon", { ascending: false }).limit(2000),
    supabase.from("satis_surecleri").select("musteri_id, musteriler(ad_soyad)").eq("acik", true).order("created_at", { ascending: false }).limit(500),
    supabase.from("ayarlar").select("deger").eq("anahtar", "genel").maybeSingle(),
    supabase.from("tahsilatlar").select("id", { count: "exact", head: true }).eq("durum", "onay_bekliyor"),
  ]);
  if (liste.error) return <HataDurum baslik="Teklifler yüklenemedi" aciklama="Bağlantınızı kontrol edip yeniden deneyin." />;

  const surumHaritasi: Record<string, Surum[]> = {};
  for (const s of (surumler.data ?? []) as unknown as { teklif_id: string; versiyon: number; ozet: string; created_at: string; olusturan: { ad_soyad: string } | null }[]) {
    (surumHaritasi[s.teklif_id] ??= []).push({ versiyon: s.versiyon, ozet: s.ozet, created_at: s.created_at, kim: s.olusturan?.ad_soyad ?? "" });
  }
  const musteriler = new Map<string, string>();
  for (const s of (surecler.data ?? []) as unknown as { musteri_id: string; musteriler: { ad_soyad: string } | null }[]) {
    if (!musteriler.has(s.musteri_id)) musteriler.set(s.musteri_id, s.musteriler?.ad_soyad ?? "—");
  }
  const genel = (ayar.data?.deger ?? {}) as { indirim_esigi?: number; teklif_gecerlilik_gun?: number };

  return (
    <TeklifListesi
      satirlar={(liste.data ?? []) as TeklifSatiri[]}
      surumler={surumHaritasi}
      musteriler={[...musteriler].map(([id, ad]) => ({ id, ad })).sort((a, b) => a.ad.localeCompare(b.ad, "tr"))}
      esik={Number(genel.indirim_esigi ?? 15)}
      gecerlilikGun={Number(genel.teklif_gecerlilik_gun ?? 14)}
      yonetici={yoneticiMi(profil)}
      bugun={gunKodu(suAn())}
      onayBekleyen={onay.count ?? 0}
    />
  );
}
