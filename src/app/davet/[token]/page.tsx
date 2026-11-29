import Link from "next/link";
import { KimlikKart } from "@/components/kimlik/KimlikKart";
import { supabaseSunucu } from "@/lib/supabase/sunucu";
import { ROL_ADI, tarih, type Rol } from "@/lib/etiketler";
import { DavetFormu } from "./DavetFormu";
import { cevir } from "@/lib/i18n";

export const generateMetadata = () => ({ title: cevir("Davet Kabul") });

interface DavetBilgisi {
  gecerli: boolean;
  e_posta: string;
  rol: Rol;
  davet_eden: string | null;
  ad_soyad: string | null;
  telefon: string | null;
  son_gecerlilik: string;
}

function basHarfler(ad: string) {
  return ad
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toLocaleUpperCase("tr-TR"))
    .join("");
}

export default async function DavetSayfasi({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const supabase = await supabaseSunucu();
  const { data } = await supabase.rpc("davet_bilgisi", { p_token: token });
  const davet = data as DavetBilgisi | null;

  return (
    <KimlikKart genis>
      {!davet?.gecerli ? (
        <div role="alert" className="p-10 text-center">
          <h1 className="h-baslik m-0 mb-2 text-[22px] font-extrabold">{cevir("Bu davetin süresi dolmuş")}</h1>
          <p className="m-0 mb-5 text-sm leading-relaxed text-soluk">
            {cevir("Davet bağlantıları 7 gün geçerlidir ve bir kez kullanılabilir. Sizi davet eden yöneticiden yeni bağlantı isteyin.")}
          </p>
          <Link href="/giris" className="text-sm font-semibold">
            {cevir("Giriş ekranına dön")}
          </Link>
        </div>
      ) : (
        <>
          <div className="flex items-center gap-4 bg-lacivert-900 px-8 py-6 text-white">
            <span className="grid h-12 w-12 flex-none place-items-center rounded-full bg-altin-500 text-base font-bold text-lacivert-900">
              {cevir(basHarfler(davet.davet_eden ?? "Yönetici"))}
            </span>
            <div>
              <p className="m-0 text-[13px] text-yan-metin">{cevir("{0} sizi davet etti", davet.davet_eden ?? "Yöneticiniz")}</p>
              <p className="m-0 mt-0.5 text-[17px] font-bold">
                {cevir("Rol: ")}<span className="text-altin-500">{cevir(davet.rol === "berber" ? "İş Ortağı" : ROL_ADI[davet.rol])}</span>
              </p>
            </div>
          </div>
          <DavetFormu
            token={token}
            eposta={davet.e_posta}
            sonTarih={tarih(davet.son_gecerlilik)}
            rolAdi={davet.rol === "berber" ? "İş Ortağı" : ROL_ADI[davet.rol]}
            adSoyad={davet.ad_soyad}
            telefon={davet.telefon}
          />
        </>
      )}
    </KimlikKart>
  );
}
