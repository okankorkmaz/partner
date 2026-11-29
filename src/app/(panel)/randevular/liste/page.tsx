import { redirect } from "next/navigation";
import { oturumProfili, PERSONEL_ROLLERI } from "@/lib/oturum";
import { supabaseSunucu } from "@/lib/supabase/sunucu";
import { gunKodu, suAn } from "@/lib/etiketler";
import { HataDurum } from "@/components/ui";
import { RANDEVU_ALANLARI, secenekleriGetir, type RandevuSatiri } from "../ortak";
import { RandevuListesi } from "./RandevuListesi";
import { cevir } from "@/lib/i18n";

export const generateMetadata = () => ({ title: cevir("Randevu Listesi") });

const tarihMi = (s?: string) => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s);

export default async function RandevuListeSayfasi({ searchParams }: { searchParams: Promise<{ bas?: string; son?: string }> }) {
  const sp = await searchParams;
  const profil = await oturumProfili();
  if (!PERSONEL_ROLLERI.includes(profil.rol)) redirect("/");
  const supabase = await supabaseSunucu();
  const simdi = suAn();
  const bugun = gunKodu(simdi);
  const ayBasi = bugun.slice(0, 8) + "01";
  const ikiAySonra = new Date(Date.parse(`${ayBasi}T12:00:00Z`) + 62 * 86400000).toISOString().slice(0, 8) + "01";
  const varsayilanSon = new Date(Date.parse(`${ikiAySonra}T12:00:00Z`) - 86400000).toISOString().slice(0, 10);
  const bas = tarihMi(sp.bas) ? sp.bas! : ayBasi;
  const son = tarihMi(sp.son) ? sp.son! : varsayilanSon;
  const sonrakiGun = new Date(Date.parse(`${son}T12:00:00Z`) + 86400000).toISOString().slice(0, 10);

  const [liste, secenekler] = await Promise.all([
    supabase
      .from("randevu_listesi")
      .select(RANDEVU_ALANLARI)
      .gte("baslangic", `${bas}T00:00:00+03:00`)
      .lt("baslangic", `${sonrakiGun}T00:00:00+03:00`)
      .order("baslangic")
      .limit(2000),
    secenekleriGetir(supabase, profil.id, profil.rol === "satis_yoneticisi"),
  ]);
  if (liste.error) return <HataDurum baslik="Randevular yüklenemedi" aciklama="Bağlantınızı kontrol edip yeniden deneyin." />;

  return (
    <RandevuListesi
      key={`${bas}-${son}`}
      satirlar={(liste.data ?? []) as unknown as RandevuSatiri[]}
      secenekler={secenekler}
      bas={bas}
      son={son}
      simdi={new Date(simdi).toISOString()}
      bugun={bugun}
    />
  );
}
