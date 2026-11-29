import { redirect } from "next/navigation";
import { oturumProfili, PERSONEL_ROLLERI, yoneticiMi } from "@/lib/oturum";
import { supabaseSunucu } from "@/lib/supabase/sunucu";
import { gunKodu, suAn } from "@/lib/etiketler";
import { HataDurum } from "@/components/ui";
import { Tahsilatlar, type PlanKalemi, type TahsilatSatiri, type KabulTeklif } from "./Tahsilatlar";
import { cevir } from "@/lib/i18n";

export const generateMetadata = () => ({ title: cevir("Tahsilatlar ve Ödeme Planları") });

export default async function TahsilatSayfasi({ searchParams }: { searchParams: Promise<{ sekme?: string }> }) {
  const p = await searchParams;
  const profil = await oturumProfili();
  if (!PERSONEL_ROLLERI.includes(profil.rol)) redirect("/");
  const supabase = await supabaseSunucu();

  const [liste, plan, teklifler, personel] = await Promise.all([
    supabase
      .from("tahsilat_listesi")
      .select("id, tahsilat_no, tarih, musteri_id, ad_soyad, teklif_id, teklif_no, paket, tur, yontem, tutar, referans, aciklama, durum, ret_gerekcesi, olusturan_id, kaydeden, onaylayan, onay_tarihi, teslim_alan, created_at, para_birimi, tl_karsiligi")
      .order("tahsilat_no", { ascending: false })
      .limit(1000),
    supabase.from("odeme_plani").select("id, teklif_id, aciklama, tutar, vade, durum").order("vade"),
    supabase.from("teklif_listesi").select("id, teklif_no, musteri_id, ad_soyad, paket, son_fiyat, para_birimi, doviz_kuru").eq("durum", "kabul").order("teklif_no", { ascending: false }),
    supabase.from("profiller").select("id, ad_soyad").eq("aktif", true).in("rol", ["ana_yonetici", "yonetici", "satis_yoneticisi"]).order("ad_soyad"),
  ]);
  if (liste.error) return <HataDurum baslik="Tahsilatlar yüklenemedi" aciklama="Bağlantınızı kontrol edip yeniden deneyin." />;

  return (
    <Tahsilatlar
      sekme={p.sekme === "plan" ? "plan" : "tahsilat"}
      satirlar={(liste.data ?? []) as TahsilatSatiri[]}
      kalemler={(plan.data ?? []) as PlanKalemi[]}
      teklifler={(teklifler.data ?? []) as KabulTeklif[]}
      personel={(personel.data ?? []) as { id: string; ad_soyad: string }[]}
      benimId={profil.id}
      benimAdim={profil.ad_soyad}
      yonetici={yoneticiMi(profil)}
      bugun={gunKodu(suAn())}
    />
  );
}
