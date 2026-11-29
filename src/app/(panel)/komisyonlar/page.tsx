import { redirect } from "next/navigation";
import { oturumProfili, yoneticiMi } from "@/lib/oturum";
import { supabaseSunucu } from "@/lib/supabase/sunucu";
import { gunKodu, suAn } from "@/lib/etiketler";
import { HataDurum } from "@/components/ui";
import { KomisyonYonetimi, type Anlasma, type HakEdis, type Odeme, type Ortak } from "./KomisyonYonetimi";
import { cevir } from "@/lib/i18n";

export const generateMetadata = () => ({ title: cevir("Komisyonlar") });

export default async function Komisyonlar({ searchParams }: { searchParams: Promise<{ sekme?: string }> }) {
  const p = await searchParams;
  const profil = await oturumProfili();
  if (!yoneticiMi(profil)) redirect("/");
  const supabase = await supabaseSunucu();

  const [ortaklar, hakedis, anlasmalar, odemeler] = await Promise.all([
    supabase.from("is_ortagi_listesi").select("id, ad, durum_grubu, anlasma_no, komisyon_modeli, komisyon_tutari, komisyon_yuzdesi, komisyon_aciklamasi").order("ad"),
    supabase
      .from("komisyon_listesi")
      .select("id, is_ortagi_id, musteri_id, ad_soyad, surec_no, anlasma_no, tutar, durum, odeme_no, odeme_tarihi, hak_edis_tarihi, itiraz_acik, itiraz_nedeni, itiraz_aciklama, itiraz_tarihi, itiraz_sonucu, satis_tarihi, created_at")
      .order("created_at", { ascending: false })
      .limit(2000),
    supabase.from("komisyon_anlasmalari").select("id, anlasma_no, is_ortagi_id, model, tutar, yuzde, aciklama, hak_edis_kosulu, baslangic, bitis").order("anlasma_no", { ascending: false }),
    supabase
      .from("komisyon_odemeleri")
      .select("id, odeme_no, is_ortagi_id, tarih, yontem, aciklama, tutar, durum, kaydeden_id, ret_gerekcesi")
      .order("tarih", { ascending: false })
      .limit(500),
  ]);
  if (hakedis.error || ortaklar.error) return <HataDurum baslik="Komisyonlar yüklenemedi" aciklama="Bağlantınızı kontrol edip yeniden deneyin." />;

  const sekme = ["genel", "anlasma", "hakedis", "itiraz", "odeme"].includes(p.sekme ?? "") ? (p.sekme as string) : "genel";
  return (
    <KomisyonYonetimi
      baslangicSekme={sekme}
      ortaklar={(ortaklar.data ?? []) as Ortak[]}
      hakEdisler={(hakedis.data ?? []) as HakEdis[]}
      anlasmalar={(anlasmalar.data ?? []) as Anlasma[]}
      odemeler={(odemeler.data ?? []) as Odeme[]}
      benimId={profil.id}
      anaYonetici={profil.rol === "ana_yonetici"}
      bugun={gunKodu(suAn())}
    />
  );
}
