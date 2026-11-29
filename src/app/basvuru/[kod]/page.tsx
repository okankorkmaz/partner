import type { Metadata } from "next";
import { LogoIsaret } from "@/components/Logo";
import { SureDolduSimgesi } from "@/components/kimlik/KimlikKart";
import { supabaseSunucu } from "@/lib/supabase/sunucu";
import { BasvuruFormu } from "./BasvuruFormu";
import { markaAdi } from "@/lib/marka";

export const metadata: Metadata = {
  title: "Ücretsiz Saç Analizi Başvurusu",
  robots: { index: false, follow: false },
};

/** QR kodla açılan, giriş gerektirmeyen başvuru formu. */
export default async function BasvuruSayfasi({ params }: { params: Promise<{ kod: string }> }) {
  const { kod } = await params;
  const supabase = await supabaseSunucu();
  const { data } = await supabase.rpc("qr_ortak_bilgisi", { p_kod: kod });
  const ortak = data as { ad: string; gecerli: boolean } | null;
  const marka = await markaAdi();

  return (
    <div className="flex min-h-dvh flex-col items-center gap-6 bg-zemin px-4 py-8 text-metin sm:justify-center sm:py-12">
      <div className="flex items-center gap-3">
        <LogoIsaret boyut={40} ters />
        <span className="h-baslik text-xl font-extrabold">{marka}</span>
      </div>
      <main className="card w-full max-w-[480px] p-6 sm:p-8">
        {ortak?.gecerli ? (
          <BasvuruFormu kod={kod} ortak={ortak.ad} />
        ) : (
          <div className="text-center">
            <SureDolduSimgesi />
            <h1 className="h-baslik m-0 mb-2 text-xl font-extrabold">Bağlantı geçerli değil</h1>
            <p className="m-0 text-sm leading-relaxed text-soluk">
              Bu QR kod artık kullanılmıyor. Lütfen sizi yönlendiren işletmeden güncel QR kodu isteyin.
            </p>
          </div>
        )}
      </main>
      <p className="m-0 max-w-[480px] text-center text-xs text-soluk">Bilgileriniz yalnızca sizinle iletişime geçmek için kullanılır ve üçüncü kişilerle paylaşılmaz.</p>
    </div>
  );
}
