import { oturumProfili } from "@/lib/oturum";
import { rolMenusu } from "@/lib/menu";
import { supabaseSunucu } from "@/lib/supabase/sunucu";
import { YanMenu } from "@/components/YanMenu";
import { UstBar } from "@/components/UstBar";

export default async function PanelYerlesimi({ children }: { children: React.ReactNode }) {
  const profil = await oturumProfili();
  const supabase = await supabaseSunucu();

  const [{ data: okunmamis }, gorevler] = await Promise.all([
    supabase.rpc("okunmamis_bildirim_sayisi"),
    ["ana_yonetici", "yonetici", "satis_yoneticisi"].includes(profil.rol)
      ? supabase
          .from("gorevler")
          .select("id", { count: "exact", head: true })
          .eq("sorumlu_id", profil.id)
          .in("durum", ["yapilacak", "devam_ediyor"])
          .is("ust_gorev_id", null)
      : Promise.resolve({ count: 0 }),
  ]);

  const menu = rolMenusu(profil.rol).map(({ yol, ad, ikon }) => ({ yol, ad, ikon }));

  return (
    <div className="min-h-dvh">
      <YanMenu ogeler={menu} rozetler={{ "/gorevler": gorevler.count ?? 0, "/bildirimler": okunmamis ?? 0 }} />
      <div className="lg:pl-[272px]">
        <UstBar profil={profil} okunmamis={okunmamis ?? 0} />
        <main className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
