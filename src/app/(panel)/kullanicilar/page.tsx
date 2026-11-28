import { redirect } from "next/navigation";
import { oturumProfili, yoneticiMi } from "@/lib/oturum";
import { supabaseSunucu } from "@/lib/supabase/sunucu";
import { SayfaBasligi } from "@/components/ui";
import { suAn } from "@/lib/etiketler";
import { KullaniciYonetimi, type Davet, type Kullanici, type SifreTalebi } from "./KullaniciYonetimi";

export const metadata = { title: "Kullanıcılar" };

export default async function Kullanicilar() {
  const profil = await oturumProfili();
  if (!yoneticiMi(profil)) redirect("/");
  const supabase = await supabaseSunucu();

  const [kullanicilar, davetler, talepler, ortaklar] = await Promise.all([
    supabase.from("profiller").select("id, ad_soyad, e_posta, kullanici_adi, telefon, rol, aktif, created_at").neq("rol", "musteri").order("created_at"),
    supabase
      .from("davetler")
      .select("id, token, e_posta, rol, hitap, son_gecerlilik, created_at")
      .is("kullanildi_tarihi", null)
      .eq("iptal", false)
      .order("created_at", { ascending: false }),
    supabase.from("sifre_talepleri").select("id, e_posta, durum, token, token_son, created_at").in("durum", ["bekliyor", "baglanti_hazir"]).order("created_at", { ascending: false }),
    supabase.from("is_ortaklari").select("id, ad_soyad, isletme_adi").is("kullanici_id", null).neq("durum", "sonlandirildi").order("ad_soyad"),
  ]);

  return (
    <>
      <SayfaBasligi
        baslik="Kullanıcılar"
        aciklama="Hesaplar yalnızca davetle açılır. Davet bağlantısı 7 gün, şifre yenileme bağlantısı 24 saat geçerlidir."
        konum={[{ ad: "Ana Sayfa", yol: "/" }, { ad: "Kullanıcılar" }]}
      />
      <KullaniciYonetimi
        kullanicilar={(kullanicilar.data ?? []) as Kullanici[]}
        davetler={(davetler.data ?? []) as Davet[]}
        talepler={(talepler.data ?? []) as SifreTalebi[]}
        ortaklar={((ortaklar.data ?? []) as { id: string; ad_soyad: string; isletme_adi: string | null }[]).map((o) => ({ id: o.id, ad: o.isletme_adi || o.ad_soyad }))}
        benimId={profil.id}
        anaYonetici={profil.rol === "ana_yonetici"}
        simdi={suAn()}
      />
    </>
  );
}
