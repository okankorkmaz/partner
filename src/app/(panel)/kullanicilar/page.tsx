import { redirect } from "next/navigation";
import { oturumProfili, yoneticiMi } from "@/lib/oturum";
import { supabaseSunucu } from "@/lib/supabase/sunucu";
import { HataDurum } from "@/components/ui";
import { suAn } from "@/lib/etiketler";
import { KullaniciYonetimi, type Davet, type Kullanici, type SifreTalebi } from "./KullaniciYonetimi";
import { cevir } from "@/lib/i18n";

export const generateMetadata = () => ({ title: cevir("Kullanıcılar ve Yetkiler") });

export default async function Kullanicilar() {
  const profil = await oturumProfili();
  if (!yoneticiMi(profil)) redirect("/");
  const supabase = await supabaseSunucu();

  const [kullanicilar, davetler, talepler, ortaklar] = await Promise.all([
    supabase.rpc("kullanici_listesi"),
    supabase
      .from("davetler")
      .select("id, token, e_posta, ad_soyad, rol, hitap, son_gecerlilik, created_at, davet_eden:profiller!davetler_davet_eden_id_fkey(ad_soyad)")
      .is("kullanildi_tarihi", null)
      .eq("iptal", false)
      .order("created_at", { ascending: false }),
    supabase.from("sifre_talepleri").select("id, kullanici_id, e_posta, durum, token, token_son, created_at").in("durum", ["bekliyor", "baglanti_hazir"]).order("created_at", { ascending: false }),
    supabase.from("is_ortaklari").select("id, ad_soyad, isletme_adi").is("kullanici_id", null).neq("durum", "sonlandirildi").order("ad_soyad"),
  ]);
  if (kullanicilar.error) return <HataDurum baslik="Kullanıcılar yüklenemedi" aciklama="Bağlantınızı kontrol edip yeniden deneyin." />;

  return (
    <KullaniciYonetimi
      kullanicilar={(kullanicilar.data ?? []) as Kullanici[]}
      davetler={((davetler.data ?? []) as unknown as (Omit<Davet, "davet_eden"> & { davet_eden: { ad_soyad: string } | null })[]).map((d) => ({ ...d, davet_eden: d.davet_eden?.ad_soyad ?? null }))}
      talepler={(talepler.data ?? []) as SifreTalebi[]}
      ortaklar={((ortaklar.data ?? []) as { id: string; ad_soyad: string; isletme_adi: string | null }[]).map((o) => ({ id: o.id, ad: o.isletme_adi || o.ad_soyad }))}
      benimId={profil.id}
      anaYonetici={profil.rol === "ana_yonetici"}
      simdi={suAn()}
    />
  );
}
