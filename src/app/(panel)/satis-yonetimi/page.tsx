import { redirect } from "next/navigation";
import { oturumProfili, PERSONEL_ROLLERI, yoneticiMi } from "@/lib/oturum";
import { supabaseSunucu } from "@/lib/supabase/sunucu";
import { HataDurum } from "@/components/ui";
import { suAn } from "@/lib/etiketler";
import { SatisPanosu, type GecmisSatiri, type SurecKarti } from "./SatisPanosu";
import { cevir } from "@/lib/i18n";

export const generateMetadata = () => ({ title: cevir("Satış Aşamaları") });

export default async function SatisYonetimi() {
  const profil = await oturumProfili();
  if (!PERSONEL_ROLLERI.includes(profil.rol)) redirect("/");
  const supabase = await supabaseSunucu();

  const an = suAn();
  const otuzGun = new Date(an - 30 * 86400_000).toISOString();
  const simdi = new Date(an);
  const ayBasi = new Date(Date.UTC(simdi.getUTCFullYear(), simdi.getUTCMonth(), 1) - 3 * 3600_000).toISOString();

  const [surecler, asamalar, gecmis, kayiplar, satiscilar] = await Promise.all([
    supabase
      .from("satis_panosu")
      .select("id, surec_no, musteri_id, musteri_no, ad_soyad, hizmet, asama_id, sira, grup, asama_adi, acik, sorumlu_id, sorumlu_adi, kaynak, is_ortagi_adi, teklif_tutari, teklif_para_birimi, teklif_tl_karsiligi, asama_tarihi")
      .or(`acik.eq.true,and(grup.eq.kapanis,asama_tarihi.gte.${otuzGun})`)
      .order("asama_tarihi", { ascending: false })
      .limit(1000),
    supabase.from("satis_asamalari").select("id, ad, sira, grup").eq("aktif", true).order("sira"),
    supabase
      .from("asama_gecmisi_listesi")
      .select("id, created_at, ad_soyad, surec_no, onceki_asama, yeni_asama, yeni_grup, yeni_sira, aciklama, degistiren_adi")
      .not("onceki_asama", "is", null)
      .order("created_at", { ascending: false })
      .limit(50),
    supabase.from("asama_gecmisi_listesi").select("yeni_asama").eq("yeni_grup", "kayip").gte("created_at", ayBasi),
    yoneticiMi(profil)
      ? supabase.from("profiller").select("id, ad_soyad").in("rol", ["yonetici", "satis_yoneticisi"]).eq("aktif", true).order("ad_soyad")
      : Promise.resolve({ data: [] }),
  ]);

  if (surecler.error || asamalar.error) return <HataDurum baslik="Satış panosu yüklenemedi" />;

  const kayipSayisi: Record<string, number> = {};
  for (const k of (kayiplar.data ?? []) as { yeni_asama: string }[]) kayipSayisi[k.yeni_asama] = (kayipSayisi[k.yeni_asama] ?? 0) + 1;

  return (
    <SatisPanosu
      kartlar={(surecler.data ?? []) as SurecKarti[]}
      asamalar={(asamalar.data ?? []) as { id: number; ad: string; sira: number; grup: string }[]}
      gecmis={(gecmis.data ?? []) as GecmisSatiri[]}
      kayipSayisi={kayipSayisi}
      satiscilar={(satiscilar.data ?? []) as { id: string; ad_soyad: string }[]}
      yonetici={yoneticiMi(profil)}
      simdi={an}
    />
  );
}
