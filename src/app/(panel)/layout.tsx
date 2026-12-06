import { cookies } from "next/headers";
import { oturumProfili, PERSONEL_ROLLERI } from "@/lib/oturum";
import { rolMenuBasligi, rolMenusu } from "@/lib/menu";
import { ROL_ADI, suAn } from "@/lib/etiketler";
import { supabaseSunucu } from "@/lib/supabase/sunucu";
import { MobilAltMenu, YanMenu } from "@/components/YanMenu";
import { UstBar } from "@/components/UstBar";
import { MobilKopru } from "@/components/MobilKopru";
import type { BildirimOzeti } from "@/components/ustbar/Bildirimler";
import { cevir } from "@/lib/i18n";

export default async function PanelYerlesimi({ children }: { children: React.ReactNode }) {
  const profil = await oturumProfili();
  const supabase = await supabaseSunucu();
  const personel = PERSONEL_ROLLERI.includes(profil.rol);
  // Görev hatırlatmaları (zamanı gelen, yaklaşan, geciken) bildirimlerden önce işlenir.
  if (personel) await supabase.rpc("gorev_hatirlatmalari_isle");

  const [{ data: okunmamis }, { data: bildirimler }, gorevler, havuz, cerezler] = await Promise.all([
    supabase.rpc("okunmamis_bildirim_sayisi"),
    supabase
      .from("bildirimler")
      .select("id, baslik, icerik, baglanti, okundu, created_at")
      .order("created_at", { ascending: false })
      .limit(5),
    personel
      ? supabase
          .from("gorevler")
          .select("id", { count: "exact", head: true })
          .eq("sorumlu_id", profil.id)
          .in("durum", ["yapilacak", "devam_ediyor"])
          .is("ust_gorev_id", null)
      : Promise.resolve({ count: 0 }),
    personel ? supabase.rpc("lead_havuzu") : Promise.resolve({ data: [] }),
    cookies(),
  ]);

  const menu = rolMenusu(profil.rol).map(({ yol, ad, ikon, kisaAd }) => ({ yol, ad, ikon, kisaAd }));
  const rozetler = {
    "/gorevler": gorevler.count ?? 0,
    "/musteri-adaylari": (havuz.data as unknown[] | null)?.length ?? 0,
  };
  const baslik = rolMenuBasligi(profil.rol === "berber" ? "İş Ortağı" : ROL_ADI[profil.rol]);

  return (
    <div className="flex min-h-dvh">
      <YanMenu ogeler={menu} rozetler={rozetler} baslik={baslik} ilkDar={cerezler.get("yan_menu_dar")?.value === "1"} />
      <div className="flex min-w-0 flex-1 flex-col">
        <UstBar
          profil={profil}
          okunmamis={okunmamis ?? 0}
          bildirimler={(bildirimler ?? []) as BildirimOzeti[]}
          simdi={suAn()}
        />
        <main className="flex w-full min-w-0 max-w-[1400px] flex-col gap-5 px-4 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-6 sm:px-8 sm:pt-7 lg:pb-12">
          {cevir(children)}
        </main>
      </div>
      <MobilAltMenu ogeler={menu} rozetler={rozetler} baslik={baslik} />
      <MobilKopru kullaniciId={profil.id} personel={personel} />
    </div>
  );
}
