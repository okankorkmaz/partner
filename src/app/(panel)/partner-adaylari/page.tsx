import { redirect } from "next/navigation";
import { oturumProfili, PERSONEL_ROLLERI, yoneticiMi } from "@/lib/oturum";
import { supabaseSunucu } from "@/lib/supabase/sunucu";
import { gunKodu, suAn } from "@/lib/etiketler";
import { HataDurum } from "@/components/ui";
import { cevir } from "@/lib/i18n";
import { PartnerAdaylari, type PartnerAdayi } from "./PartnerAdaylari";

export const generateMetadata = () => ({ title: cevir("Partner Adayları") });

/** Broşür QR formundan gelen partner (iş ortağı) başvuruları. */
export default async function PartnerAdaylariSayfasi({ searchParams }: { searchParams: Promise<{ aday?: string }> }) {
  const { aday } = await searchParams;
  const profil = await oturumProfili();
  if (!PERSONEL_ROLLERI.includes(profil.rol)) redirect("/");
  const yonetici = yoneticiMi(profil);
  const supabase = await supabaseSunucu();

  const [liste, personel, klinik] = await Promise.all([
    supabase
      .from("ortak_adayi_listesi")
      .select("id, aday_no, isletme_turu, isletme_adi, ad_soyad, telefon, ulke, sehir, basvuru_notu, kaynak, asama, olumsuz_nedeni, sorumlu_id, sorumlu_adi, sahiplenme_tarihi, is_ortagi_id, ortak_no, created_at")
      .order("created_at", { ascending: false })
      .limit(1000),
    yonetici
      ? supabase.from("profiller").select("id, ad_soyad").in("rol", PERSONEL_ROLLERI).eq("aktif", true).order("ad_soyad")
      : Promise.resolve({ data: [] }),
    supabase.from("klinikler").select("kod").eq("id", profil.klinik_id!).maybeSingle(),
  ]);

  if (liste.error) {
    return <HataDurum baslik="Partner adayları yüklenemedi" aciklama="Veritabanı güncellemesi henüz uygulanmamış olabilir. Bağlantınızı kontrol edip yeniden deneyin." />;
  }

  return (
    <PartnerAdaylari
      adaylar={(liste.data ?? []) as PartnerAdayi[]}
      personel={(personel.data ?? []) as { id: string; ad_soyad: string }[]}
      yonetici={yonetici}
      benimId={profil.id}
      bugun={gunKodu(suAn())}
      acikAday={aday ?? null}
      klinikKodu={(klinik.data?.kod as string | undefined) ?? null}
    />
  );
}
