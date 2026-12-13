import { redirect } from "next/navigation";
import { oturumProfili, PERSONEL_ROLLERI, yoneticiMi } from "@/lib/oturum";
import { supabaseSunucu } from "@/lib/supabase/sunucu";
import { HataDurum } from "@/components/ui";
import { suAn } from "@/lib/etiketler";
import { AdayHavuzu, type Aday, type HavuzOzeti, type Sahiplenilen } from "./AdayHavuzu";
import { cevir } from "@/lib/i18n";

export const generateMetadata = () => ({ title: cevir("Hasta Adayları") });

export default async function MusteriAdaylari({ searchParams }: { searchParams: Promise<{ sekme?: string }> }) {
  const { sekme } = await searchParams;
  const profil = await oturumProfili();
  if (!PERSONEL_ROLLERI.includes(profil.rol)) redirect("/");
  const yonetici = yoneticiMi(profil);
  const supabase = await supabaseSunucu();

  // Süresi dolan sahiplenmeler (24 saat içinde ilk iletişim yok) havuza döner.
  await supabase.rpc("suresi_dolan_sahiplenmeleri_geri_al");

  const an = suAn();
  const yediGun = new Date(an - 7 * 86400_000).toISOString();
  let benimkiler = supabase
    .from("musteri_listesi")
    .select("id, musteri_no, ad_soyad, telefon, is_ortagi_adi, sorumlu_adi, sahiplenme_tarihi, ilk_iletisim_tarihi, iletisim_son_tarih, asama_adi, asama_sira")
    .eq("durum", "aktif")
    .not("sahiplenme_tarihi", "is", null)
    .order("sahiplenme_tarihi", { ascending: false })
    .limit(200);
  benimkiler = yonetici ? benimkiler.gte("sahiplenme_tarihi", yediGun) : benimkiler.eq("sorumlu_id", profil.id).gte("sahiplenme_tarihi", new Date(an - 30 * 86400_000).toISOString());

  const [havuz, ozet, sahiplenilen, satiscilar] = await Promise.all([
    supabase.rpc("lead_havuzu"),
    supabase.rpc("aday_havuzu_ozeti"),
    benimkiler,
    yonetici
      ? supabase.from("profiller").select("id, ad_soyad").in("rol", ["yonetici", "satis_yoneticisi"]).eq("aktif", true).order("ad_soyad")
      : Promise.resolve({ data: [] }),
  ]);

  if (havuz.error) return <HataDurum baslik="Aday havuzu yüklenemedi" />;

  return (
    <AdayHavuzu
      havuz={(havuz.data ?? []) as Aday[]}
      ozet={ozet.data as HavuzOzeti}
      sahiplenilen={(sahiplenilen.data ?? []) as Sahiplenilen[]}
      yonetici={yonetici}
      satiscilar={(satiscilar.data ?? []) as { id: string; ad_soyad: string }[]}
      ilkSekme={sekme === "benim" ? "benim" : "havuz"}
      simdi={an}
    />
  );
}
