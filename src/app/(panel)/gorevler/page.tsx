import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { oturumProfili, PERSONEL_ROLLERI, yoneticiMi } from "@/lib/oturum";
import { supabaseSunucu } from "@/lib/supabase/sunucu";
import { suAn } from "@/lib/etiketler";
import { HataDurum } from "@/components/ui";
import { GOREV_ALANLARI, type GorevSatiri, type Gorunum, type Kisi } from "./ortak";
import { GorevEkrani } from "./GorevEkrani";
import { cevir } from "@/lib/i18n";

export const generateMetadata = () => ({ title: cevir("Görevler") });

export default async function Gorevler({ searchParams }: { searchParams: Promise<{ g?: string; arsiv?: string; yeni?: string }> }) {
  const sp = await searchParams;
  const profil = await oturumProfili();
  if (!PERSONEL_ROLLERI.includes(profil.rol)) redirect("/");
  const supabase = await supabaseSunucu();
  const simdi = suAn();
  const arsiv = sp.arsiv === "1";
  const cerez = (await cookies()).get("gorev_gorunum")?.value;
  const gorunum: Gorunum = cerez === "pano" || cerez === "takvim" ? cerez : "liste";
  const doksanGun = new Date(simdi - 90 * 86400000).toISOString();

  let q = supabase.from("gorev_listesi").select(GOREV_ALANLARI).eq("arsiv", arsiv);
  if (!arsiv) q = q.or(`durum.in.(yapilacak,devam_ediyor,beklemede),updated_at.gte.${doksanGun}`);
  let mq = supabase.from("musteri_listesi").select("id, ad_soyad, musteri_no").eq("durum", "aktif").order("ad_soyad").limit(1000);
  if (profil.rol === "satis_yoneticisi") mq = mq.eq("sorumlu_id", profil.id);

  const [liste, personel, musteriler] = await Promise.all([
    q.order("son_tarih", { ascending: true, nullsFirst: false }).order("created_at", { ascending: false }).limit(2000),
    supabase.from("profiller").select("id, ad_soyad").eq("aktif", true).in("rol", PERSONEL_ROLLERI).order("ad_soyad"),
    mq,
  ]);
  if (liste.error) return <HataDurum baslik="Görevler yüklenemedi" aciklama="Bağlantınızı kontrol edip yeniden deneyin." />;

  const gorevler = (liste.data ?? []) as unknown as GorevSatiri[];
  // Bildirimden gelinen görev listede yoksa (arşivde veya eski) ayrıca getirilir.
  if (sp.g && /^[0-9a-f-]{36}$/i.test(sp.g) && !gorevler.some((g) => g.id === sp.g)) {
    const { data } = await supabase.from("gorev_listesi").select(GOREV_ALANLARI).or(`id.eq.${sp.g},ust_gorev_id.eq.${sp.g}`);
    for (const g of (data ?? []) as unknown as GorevSatiri[]) if (!gorevler.some((x) => x.id === g.id)) gorevler.push(g);
  }

  return (
    <GorevEkrani
      gorevler={gorevler}
      personel={((personel.data ?? []) as { id: string; ad_soyad: string }[]).map((p) => ({ id: p.id, ad: p.ad_soyad })) as Kisi[]}
      musteriler={((musteriler.data ?? []) as { id: string; ad_soyad: string }[]).map((m) => ({ id: m.id, ad: m.ad_soyad })) as Kisi[]}
      ben={profil.id}
      yonetici={yoneticiMi(profil)}
      ilkGorunum={gorunum}
      simdi={simdi}
      arsiv={arsiv}
      acikGorev={sp.g ?? null}
      yeniAc={sp.yeni === "1"}
    />
  );
}
