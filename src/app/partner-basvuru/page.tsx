import type { Metadata } from "next";
import { LogoIsaret } from "@/components/Logo";
import { DilSecici } from "@/components/DilSecici";
import { markaAdi } from "@/lib/marka";
import { klinikKodundan } from "@/lib/klinikBilgisi";
import { notFound } from "next/navigation";
import { cevir } from "@/lib/i18n";
import { PartnerKayitFormu } from "./PartnerKayitFormu";

export const generateMetadata = (): Metadata => ({
  title: cevir("Partnerimiz Olun"),
  robots: { index: false, follow: false },
});

/**
 * Broşürdeki genel QR kodla açılan, giriş gerektirmeyen iş ortağı üyelik formu.
 * (Adres, daha önce basılmış broşürler çalışmaya devam etsin diye /partner-basvuru olarak kaldı.)
 * ?kaynak=<etiket> hangi broşürden / bölgeden gelindiğini kaydeder.
 * ?klinik=<kod> üyeliğin hangi klinikte açılacağını belirler (yoksa 1 numaralı klinik).
 */
export default async function PartnerBasvuruSayfasi({ searchParams }: { searchParams: Promise<{ kaynak?: string; klinik?: string }> }) {
  const { kaynak, klinik: klinikKodu } = await searchParams;
  const etiket = (kaynak ?? "").toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 40);
  const klinik = klinikKodu ? await klinikKodundan(klinikKodu.toLowerCase()) : null;
  if (klinikKodu && !klinik) notFound();
  const marka = await markaAdi(klinik?.id);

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
        <PartnerKayitFormu kaynak={etiket} marka={marka} klinik={klinik?.kod ?? null} />
      </main>
      <p className="m-0 max-w-[480px] text-center text-xs text-soluk">
        {cevir("Bilgileriniz yalnızca iş ortaklığı hesabınız ve sizinle iletişim için kullanılır, üçüncü kişilerle paylaşılmaz.")}
      </p>
    </div>
  );
}
