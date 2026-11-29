import { redirect } from "next/navigation";
import { oturumProfili, PERSONEL_ROLLERI, yoneticiMi } from "@/lib/oturum";
import { supabaseSunucu } from "@/lib/supabase/sunucu";
import { gunKodu, suAn } from "@/lib/etiketler";
import { HataDurum } from "@/components/ui";
import { RANDEVU_ALANLARI, secenekleriGetir, type RandevuSatiri } from "./ortak";
import { Takvim } from "./Takvim";
import { cevir } from "@/lib/i18n";

export const generateMetadata = () => ({ title: cevir("Randevular") });

const gunEkle = (gun: string, n: number) => new Date(Date.parse(`${gun}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
/** Pazartesi = 0 */
const haftaGunu = (gun: string) => (new Date(`${gun}T12:00:00Z`).getUTCDay() + 6) % 7;

export default async function Randevular({ searchParams }: { searchParams: Promise<{ g?: string; t?: string; p?: string; yeni?: string; r?: string }> }) {
  const sp = await searchParams;
  const profil = await oturumProfili();
  if (!PERSONEL_ROLLERI.includes(profil.rol)) redirect("/");
  const supabase = await supabaseSunucu();
  const simdi = suAn();
  const bugun = gunKodu(simdi);
  const gorunum = sp.g === "gun" || sp.g === "ay" ? sp.g : "hafta";
  const gun = sp.t && /^\d{4}-\d{2}-\d{2}$/.test(sp.t) ? sp.t : bugun;

  let bas: string, son: string;
  if (gorunum === "gun") {
    bas = gun;
    son = gunEkle(gun, 1);
  } else if (gorunum === "hafta") {
    bas = gunEkle(gun, -haftaGunu(gun));
    son = gunEkle(bas, 7);
  } else {
    const ayBasi = gun.slice(0, 8) + "01";
    bas = gunEkle(ayBasi, -haftaGunu(ayBasi));
    const sonrakiAy = gunEkle(ayBasi, 32).slice(0, 8) + "01";
    son = gunEkle(sonrakiAy, (7 - haftaGunu(sonrakiAy)) % 7);
  }

  let q = supabase
    .from("randevu_listesi")
    .select(RANDEVU_ALANLARI)
    .neq("durum", "iptal")
    .gte("baslangic", `${bas}T00:00:00+03:00`)
    .lt("baslangic", `${son}T00:00:00+03:00`)
    .order("baslangic");
  if (sp.p?.startsWith("d:")) q = q.eq("doktor_id", sp.p.slice(2));
  else if (sp.p?.startsWith("u:")) q = q.is("doktor_id", null).eq("sorumlu_id", sp.p.slice(2));

  const [liste, secenekler] = await Promise.all([q, secenekleriGetir(supabase, profil.id, profil.rol === "satis_yoneticisi")]);
  if (liste.error) return <HataDurum baslik="Randevular yüklenemedi" aciklama="Bağlantınızı kontrol edip yeniden deneyin." />;

  return (
    <Takvim
      key={`${gorunum}-${gun}-${sp.p ?? ""}`}
      gorunum={gorunum}
      gun={gun}
      bas={bas}
      son={son}
      bugun={bugun}
      simdi={simdi}
      personel={sp.p ?? ""}
      satirlar={(liste.data ?? []) as unknown as RandevuSatiri[]}
      secenekler={secenekler}
      yonetici={yoneticiMi(profil)}
      acikBaslar={sp.yeni === "1"}
    />
  );
}
