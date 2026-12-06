import { redirect } from "next/navigation";
import { oturumProfili, yoneticiMi } from "@/lib/oturum";
import { supabaseSunucu } from "@/lib/supabase/sunucu";
import { gunKodu, suAn } from "@/lib/etiketler";
import { HataDurum } from "@/components/ui";
import { OrtakListesi, type OrtakSatiri } from "./OrtakListesi";
import { cevir } from "@/lib/i18n";

export const generateMetadata = () => ({ title: cevir("Partnerler / İş Ortakları") });

export default async function IsOrtaklari({ searchParams }: { searchParams: Promise<{ yeni?: string }> }) {
  const p = await searchParams;
  const profil = await oturumProfili();
  if (!yoneticiMi(profil)) redirect("/");
  const supabase = await supabaseSunucu();

  const ayBasi = gunKodu(suAn()).slice(0, 8) + "01";
  const ayBasiIso = new Date(`${ayBasi}T00:00:00+03:00`).toISOString();

  const [liste, yonlendirme, satis, odemeler] = await Promise.all([
    supabase
      .from("is_ortagi_listesi")
      .select(
        "id, ortak_no, ad_soyad, isletme_adi, ad, telefon, ulke, sehir, ilce, durum, durum_grubu, sube_sayisi, yonlendirme, satis, bekleyen_komisyon, acik_itiraz, komisyon_modeli, komisyon_tutari, komisyon_yuzdesi, komisyon_aciklamasi",
      )
      .order("ad"),
    supabase.from("musteriler").select("id", { count: "exact", head: true }).not("is_ortagi_id", "is", null).gte("created_at", ayBasiIso),
    supabase.from("komisyon_listesi").select("id", { count: "exact", head: true }).neq("durum", "iptal").gte("satis_tarihi", ayBasiIso),
    supabase.from("komisyon_odemeleri").select("is_ortagi_id, tutar").eq("durum", "odendi").gte("tarih", ayBasi),
  ]);

  if (liste.error) return <HataDurum baslik="İş ortakları yüklenemedi" aciklama="Bağlantınızı kontrol edip yeniden deneyin." />;

  const satirlar = (liste.data ?? []) as OrtakSatiri[];
  const od = (odemeler.data ?? []) as { is_ortagi_id: string; tutar: number }[];
  const ozet = {
    yonlendirme: yonlendirme.count ?? 0,
    satis: satis.count ?? 0,
    bekleyen: satirlar.reduce((t, r) => t + Number(r.bekleyen_komisyon || 0), 0),
    itiraz: satirlar.reduce((t, r) => t + Number(r.acik_itiraz || 0), 0),
    odenen: od.reduce((t, r) => t + Number(r.tutar), 0),
    odenenOrtak: new Set(od.map((r) => r.is_ortagi_id)).size,
  };

  return <OrtakListesi satirlar={satirlar} ozet={ozet} bugun={gunKodu(suAn())} acikBaslar={p.yeni === "1"} />;
}
