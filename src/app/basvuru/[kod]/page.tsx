import type { Metadata } from "next";
import { LogoIsaret } from "@/components/Logo";
import { SureDolduSimgesi } from "@/components/kimlik/KimlikKart";
import { supabaseSunucu } from "@/lib/supabase/sunucu";
import { BasvuruAkisi } from "./BasvuruAkisi";
import { KATEGORILER, kategoriGecerli, type Kategori } from "@/lib/estetik";
import { DilSecici } from "@/components/DilSecici";
import { markaAdi } from "@/lib/marka";
import { cevir } from "@/lib/i18n";

export const generateMetadata = (): Metadata => ({
  title: cevir("Ücretsiz Ön Değerlendirme Başvurusu"),
  robots: { index: false, follow: false },
});

/** QR kodla açılan, giriş gerektirmeyen başvuru formu. */
export default async function BasvuruSayfasi({ params, searchParams }: { params: Promise<{ kod: string }>; searchParams: Promise<{ k?: string }> }) {
  const { kod } = await params;
  const { k } = await searchParams;
  const supabase = await supabaseSunucu();
  const { data } = await supabase.rpc("qr_ortak_bilgisi", { p_kod: kod });
  // klinik: kodun ait olduğu kliniğin marka adı (çok klinikli yapı, migration 029)
  const ortak = data as { ad: string; gecerli: boolean; kategoriler?: string[]; ai?: boolean; klinik?: string } | null;
  // Saç ekimi her zaman açıktır; diğer kategoriler Ayarlar'dan kapatılabilir (eski kurulumda yalnızca saç).
  const acik = new Set<string>(["sac", ...(ortak?.kategoriler ?? [])]);
  const kategoriler = KATEGORILER.filter((x) => acik.has(x));
  const baslangic: Kategori | null = kategoriGecerli(k) && acik.has(k) ? k : null;
  const marka = ortak?.klinik || (await markaAdi());

  return (
    <div className="flex min-h-dvh flex-col items-center gap-6 bg-zemin px-4 py-8 text-metin sm:justify-center sm:py-12">
      <div className="flex w-full max-w-[480px] flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <LogoIsaret boyut={40} ters />
          <span className="h-baslik text-xl font-extrabold">{cevir(marka)}</span>
        </div>
        <DilSecici />
      </div>
      <main className="card w-full max-w-[480px] p-6 sm:p-8">
        {ortak?.gecerli ? (
          <BasvuruAkisi kod={kod} ortak={ortak.ad} kategoriler={kategoriler} ai={!!ortak.ai} baslangic={baslangic} />
        ) : (
          <div className="text-center">
            <SureDolduSimgesi />
            <h1 className="h-baslik m-0 mb-2 text-xl font-extrabold">{cevir("Bağlantı geçerli değil")}</h1>
            <p className="m-0 text-sm leading-relaxed text-soluk">
              {cevir("Bu QR kod artık kullanılmıyor. Lütfen sizi yönlendiren işletmeden güncel QR kodu isteyin.")}
            </p>
          </div>
        )}
      </main>
      <p className="m-0 max-w-[480px] text-center text-xs text-soluk">{cevir("Bilgileriniz yalnızca sizinle iletişime geçmek için kullanılır ve üçüncü kişilerle paylaşılmaz.")}</p>
    </div>
  );
}
