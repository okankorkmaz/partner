import { notFound } from "next/navigation";
import { Hammer } from "lucide-react";
import { oturumProfili } from "@/lib/oturum";
import { sayfaBul } from "@/lib/menu";
import { MenuIkonu } from "@/components/Ikon";

/**
 * Henüz geliştirilmemiş modüller için geçici sayfa. Her modül kendi
 * klasöründe yazıldığında bu sayfanın yerini alır. Rol yetkisi yoksa 404.
 */
export default async function ModulSayfasi({ params }: { params: Promise<{ modul: string }> }) {
  const { modul } = await params;
  const profil = await oturumProfili();
  const sayfa = sayfaBul("/" + modul);
  if (!sayfa || sayfa.yol === "/" || !sayfa.roller.includes(profil.rol)) notFound();

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-extrabold text-lacivert-900 sm:text-3xl">{sayfa.ad}</h1>
      <div className="mt-6 rounded-2xl border border-cizgi bg-white p-8 text-center shadow-kart">
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-altin-100 text-altin-600">
          <MenuIkonu ad={sayfa.ikon} className="h-8 w-8" />
        </span>
        <p className="mt-5 text-lg font-semibold text-metin">Bu modül hazırlanıyor</p>
        <p className="mx-auto mt-2 max-w-md text-soluk">{sayfa.aciklama}</p>
        <p className="mt-6 inline-flex items-center gap-2 rounded-full bg-zemin px-4 py-2 text-sm text-soluk">
          <Hammer className="h-4 w-4" /> Sonraki geliştirme aşamasında eklenecek
        </p>
      </div>
    </div>
  );
}
