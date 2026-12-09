import { redirect } from "next/navigation";
import { oturumProfili, yoneticiMi } from "@/lib/oturum";
import { supabaseSunucu } from "@/lib/supabase/sunucu";
import { HataDurum } from "@/components/ui";
import { suAn } from "@/lib/etiketler";
import type { EstetikAyari, GenelAyar, SirketAyari } from "@/lib/eylemler/ayar";
import { AyarEkrani, type Bolum, type DenetimSatiri, type Etiket, type OzelAlan } from "./AyarEkrani";
import { cevir } from "@/lib/i18n";

export const generateMetadata = () => ({ title: cevir("Ayarlar") });

const BOLUMLER: Bolum[] = ["sirket", "genel", "kategori", "etiket", "alan", "denetim"];

export default async function AyarSayfasi({ searchParams }: { searchParams: Promise<{ bolum?: string }> }) {
  const p = await searchParams;
  const profil = await oturumProfili();
  if (!yoneticiMi(profil)) redirect("/");
  const anaYonetici = profil.rol === "ana_yonetici";
  let bolum = (BOLUMLER.find((b) => b === p.bolum) ?? "sirket") as Bolum;
  if (bolum === "denetim" && !anaYonetici) bolum = "sirket";
  const supabase = await supabaseSunucu();

  const [ayarlar, etiketler, alanlar, denetim] = await Promise.all([
    supabase.from("ayarlar").select("anahtar, deger"),
    bolum === "etiket"
      ? supabase.from("etiketler").select("id, ad, renk, kullanim, created_at, olusturan:profiller(ad_soyad), musteri_etiketleri(count)").order("ad")
      : Promise.resolve({ data: [], error: null }),
    bolum === "alan" ? supabase.from("musteri_ozel_alanlari").select("id, ad, tur, secenekler, zorunlu, ortak_gorur, aktif, sira").order("sira").order("id") : Promise.resolve({ data: [], error: null }),
    bolum === "denetim"
      ? supabase.from("denetim_kayitlari").select("id, islem, tablo, kayit_id, onceki, yeni, created_at, kullanici:profiller(ad_soyad)").order("created_at", { ascending: false }).limit(500)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (ayarlar.error) return <HataDurum baslik="Ayarlar yüklenemedi" aciklama="Bağlantınızı kontrol edip yeniden deneyin." />;

  const harita = Object.fromEntries(((ayarlar.data ?? []) as { anahtar: string; deger: unknown }[]).map((a) => [a.anahtar, a.deger]));

  return (
    <AyarEkrani
      bolum={bolum}
      anaYonetici={anaYonetici}
      simdi={suAn()}
      sirket={(harita.sirket ?? {}) as Partial<SirketAyari>}
      genel={(harita.genel ?? {}) as Partial<GenelAyar>}
      estetik={(harita.estetik ?? {}) as Partial<EstetikAyari>}
      aiAnahtari={!!process.env.BFL_API_KEY}
      etiketler={((etiketler.data ?? []) as unknown as (Omit<Etiket, "olusturan" | "kayit"> & { olusturan: { ad_soyad: string } | null; musteri_etiketleri: { count: number }[] })[]).map((e) => ({
        ...e,
        olusturan: e.olusturan?.ad_soyad ?? "Sistem",
        kayit: e.musteri_etiketleri?.[0]?.count ?? 0,
      }))}
      alanlar={(alanlar.data ?? []) as OzelAlan[]}
      denetim={((denetim.data ?? []) as unknown as (Omit<DenetimSatiri, "kullanici"> & { kullanici: { ad_soyad: string } | null })[]).map((d) => ({ ...d, kullanici: d.kullanici?.ad_soyad ?? "Sistem" }))}
    />
  );
}
