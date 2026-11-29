import { notFound } from "next/navigation";
import { Hammer } from "lucide-react";
import { oturumProfili } from "@/lib/oturum";
import { sayfaBul } from "@/lib/menu";
import { MenuIkonu } from "@/components/Ikon";
import { SayfaBasligi } from "@/components/ui";
import { cevir } from "@/lib/i18n";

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
    <>
      <SayfaBasligi baslik={sayfa.ad} konum={[{ ad: "Ana Sayfa", yol: "/" }, { ad: sayfa.ad }]} />
      <section className="card flex flex-col items-center gap-2 px-6 py-16 text-center">
        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-altin-100 text-altin-metin">
          <MenuIkonu ad={sayfa.ikon} className="h-7 w-7" />
        </span>
        <p className="h-baslik m-0 mt-1.5 text-[17px] font-bold">{cevir("Bu modül hazırlanıyor")}</p>
        {sayfa.aciklama && <p className="m-0 max-w-[440px] text-sm text-soluk">{cevir(sayfa.aciklama)}</p>}
        <p className="m-0 mt-3 inline-flex items-center gap-2 rounded-full bg-zemin px-4 py-2 text-[13px] text-soluk">
          <Hammer className="h-4 w-4" />{cevir(" Sonraki geliştirme aşamasında eklenecek")}
        </p>
      </section>
    </>
  );
}
