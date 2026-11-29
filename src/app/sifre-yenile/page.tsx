import Link from "next/link";
import { KimlikKart, SureDolduSimgesi } from "@/components/kimlik/KimlikKart";
import { supabaseSunucu } from "@/lib/supabase/sunucu";
import { YeniSifreFormu } from "./YeniSifreFormu";
import { cevir } from "@/lib/i18n";

export const generateMetadata = () => ({ title: cevir("Yeni Şifre Belirleme") });

export default async function SifreYenile({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t } = await searchParams;
  let bilgi: { gecerli: boolean; e_posta: string } | null = null;
  if (t) {
    const supabase = await supabaseSunucu();
    const { data } = await supabase.rpc("sifre_baglantisi_bilgisi", { p_token: t });
    bilgi = data;
  }

  return (
    <KimlikKart>
      {bilgi?.gecerli && t ? (
        <YeniSifreFormu token={t} eposta={bilgi.e_posta} />
      ) : (
        <div role="alert" className="text-center">
          <SureDolduSimgesi />
          <h1 className="h-baslik m-0 mb-2 text-[22px] font-extrabold">
            {cevir(t ? "Bağlantının süresi doldu" : "Yenileme bağlantısı gerekli")}
          </h1>
          <p className="m-0 mb-6 text-sm leading-relaxed text-soluk">
            {cevir(t
              ? "Şifre yenileme bağlantıları 24 saat geçerlidir ve bir kez kullanılabilir. Yeni bir talep oluşturun."
              : "Yöneticinizin sizinle paylaştığı kişisel şifre yenileme bağlantısını açın veya yeni bir talep oluşturun.")}
          </p>
          <Link className="btn btn-p btn-tam" href="/sifremi-unuttum">
            {cevir("Yeni Talep Oluştur")}
          </Link>
        </div>
      )}
    </KimlikKart>
  );
}
