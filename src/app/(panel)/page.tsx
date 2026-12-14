import Link from "next/link";
import { Plus } from "lucide-react";
import { suAn } from "@/lib/etiketler";
import { hitapliAd, oturumProfili, satisciMi, yoneticiMi } from "@/lib/oturum";
import { supabaseSunucu } from "@/lib/supabase/sunucu";
import { DONEM_ADI, donemHesapla } from "@/lib/donem";
import { HataDurum, SayfaBasligi } from "@/components/ui";
import { MenuIkonu } from "@/components/Ikon";
import { PersonelPaneli, SistemHazir } from "@/components/ana-sayfa/PersonelPaneli";
import { BerberPaneli } from "@/components/ana-sayfa/BerberPaneli";
import { IsOrtagiPaneli, type IsOrtagiPaneliVeri } from "@/components/ana-sayfa/IsOrtagiPaneli";
import { MusteriPaneli } from "@/components/ana-sayfa/MusteriPaneli";
import { DonemSecici } from "@/components/ana-sayfa/DonemSecici";
import type { AnaSayfaOzeti, OrtakYonlendirmeleri, PersonelOzeti } from "@/components/ana-sayfa/tipler";
import { cevir } from "@/lib/i18n";

export default async function AnaSayfa({ searchParams }: { searchParams: Promise<{ donem?: string }> }) {
  const { donem: d } = await searchParams;
  const donem = typeof d === "string" && Object.hasOwn(DONEM_ADI, d) ? d : "bu-ay";
  const simdi = suAn();
  const { baslangic, metin } = donemHesapla(donem, simdi);
  const supabase = await supabaseSunucu();
  // Profil ve özet sırayla değil aynı anda istenir (her sunucu turu beklemeyi uzatır).
  const [profil, { data, error }, yonlendirme] = await Promise.all([
    oturumProfili(),
    supabase.rpc("ana_sayfa_ozeti", { p_baslangic: baslangic }),
    // Yalnızca yöneticiler görür; diğer rollerde yetki hatası döner ve yok sayılır.
    supabase.rpc("ortak_yonlendirmeleri", { p_baslangic: baslangic }),
  ]);
  if (profil.rol === "berber") {
    const panel = await supabase.rpc("is_ortagi_paneli");
    if (!panel.error && panel.data) return <IsOrtagiPaneli veri={panel.data as IsOrtagiPaneliVeri} />;
  }
  const ozet = data as AnaSayfaOzeti | null;
  const personel = ozet && ozet.rol !== "berber" && ozet.rol !== "musteri";
  const kapsam = yoneticiMi(profil) ? "İşletmenin" : satisciMi(profil) ? "Hastalarınızın" : "Hesabınızın";

  const bos =
    personel &&
    yoneticiMi(profil) &&
    (ozet as PersonelOzeti).kartlar.toplam_musteri === 0 &&
    (ozet as PersonelOzeti).kartlar.havuz === 0 &&
    (ozet as PersonelOzeti).kartlar.aktif_is_ortagi === 0;

  return (
    <>
      <SayfaBasligi
        baslik="Ana Sayfa"
        aciklama={
          personel ? (
            <>
              {cevir("Hoş geldiniz {0}. {1} {2} dönemi özeti.", hitapliAd(profil), kapsam, metin)}
            </>
          ) : (
            <>{cevir("Hoş geldiniz {0}.", hitapliAd(profil))}</>
          )
        }
      >
        {personel && (
          <>
            <DonemSecici deger={donem} />
            <Link className="btn btn-s" href="/raporlar">
              <MenuIkonu ad="raporlar" boyut={18} />
              {cevir("Raporlar")}
            </Link>
            <Link className="btn btn-p" href="/musteriler?yeni=1">
              <Plus />
              {cevir("Yeni Hasta")}
            </Link>
          </>
        )}
      </SayfaBasligi>

      {error || !ozet ? (
        <HataDurum baslik="Özet bilgiler yüklenemedi" />
      ) : ozet.rol === "berber" ? (
        <BerberPaneli ozet={ozet} />
      ) : ozet.rol === "musteri" ? (
        <MusteriPaneli ozet={ozet} />
      ) : bos ? (
        <SistemHazir />
      ) : (
        <PersonelPaneli ozet={ozet} simdi={simdi} donemAdi={DONEM_ADI[donem]} yonlendirmeler={yonlendirme.error ? null : (yonlendirme.data as OrtakYonlendirmeleri)} />
      )}
    </>
  );
}
