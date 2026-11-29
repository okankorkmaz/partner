import { oturumProfili, yoneticiMi } from "@/lib/oturum";
import { supabaseSunucu } from "@/lib/supabase/sunucu";
import { ROL_ADI, suAn } from "@/lib/etiketler";
import { HataDurum } from "@/components/ui";
import { rolMenusu } from "@/lib/menu";
import { Destek, type Talep } from "./Destek";
import { cevir } from "@/lib/i18n";

export const generateMetadata = () => ({ title: cevir("Destek ve Hata Bildirimi") });

export default async function DestekSayfasi() {
  const profil = await oturumProfili();
  const yonetici = yoneticiMi(profil);
  const supabase = await supabaseSunucu();
  const { data, error } = await supabase
    .from("destek_talepleri")
    .select("id, talep_no, kullanici_id, tur, modul, etki, baslik, aciklama, adimlar, sayfa, tarayici, durum, yanit, created_at, updated_at, kullanici:profiller!destek_talepleri_kullanici_id_fkey(ad_soyad)")
    .order("created_at", { ascending: false })
    .limit(300);
  if (error) return <HataDurum baslik="Destek talepleri yüklenemedi" aciklama="Bağlantınızı kontrol edip yeniden deneyin." />;
  const talepler = ((data ?? []) as unknown as (Omit<Talep, "kullanici"> & { kullanici: { ad_soyad: string } | null })[]).map((t) => ({ ...t, kullanici: t.kullanici?.ad_soyad ?? "—" }));

  return (
    <Destek
      talepler={talepler}
      benimId={profil.id}
      kim={`${profil.ad_soyad} · ${profil.rol === "berber" ? "İş Ortağı" : ROL_ADI[profil.rol]}`}
      yonetici={yonetici}
      moduller={[...rolMenusu(profil.rol).filter((m) => m.yol !== "/").map((m) => m.ad), "Diğer"]}
      simdi={suAn()}
    />
  );
}
