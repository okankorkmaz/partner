import { CalendarDays } from "lucide-react";
import { suAn } from "@/lib/etiketler";
import { oturumProfili } from "@/lib/oturum";
import { supabaseSunucu } from "@/lib/supabase/sunucu";
import { PersonelPaneli } from "@/components/ana-sayfa/PersonelPaneli";
import { BerberPaneli } from "@/components/ana-sayfa/BerberPaneli";
import { MusteriPaneli } from "@/components/ana-sayfa/MusteriPaneli";
import type { AnaSayfaOzeti } from "@/components/ana-sayfa/tipler";

const ALT_BASLIK = {
  ana_yonetici: "İşletmenizin genel durumu aşağıda özetlenmiştir.",
  yonetici: "İşletmenizin genel durumu aşağıda özetlenmiştir.",
  satis_yoneticisi: "Müşterileriniz ve satış süreçleriniz aşağıda özetlenmiştir.",
  berber: "Yönlendirmeleriniz ve komisyonlarınız aşağıda özetlenmiştir.",
  musteri: "Süreciniz, randevularınız ve ödeme planınız aşağıdadır.",
} as const;

export default async function AnaSayfa() {
  const profil = await oturumProfili();
  const supabase = await supabaseSunucu();
  const { data, error } = await supabase.rpc("ana_sayfa_ozeti");
  const ozet = data as AnaSayfaOzeti | null;
  const simdi = suAn();

  const bugun = new Intl.DateTimeFormat("tr-TR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    weekday: "long",
    timeZone: "Europe/Istanbul",
  }).formatToParts(new Date(simdi));
  const parca = (t: string) => bugun.find((p) => p.type === t)?.value ?? "";
  const tarihMetni = `${parca("day")} ${parca("month")} ${parca("year")}, ${parca("weekday")}`;
  const ad = profil.ad_soyad.split(" ")[0] || profil.ad_soyad;

  return (
    <div className="mx-auto max-w-[1600px]">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-lacivert-900 sm:text-3xl">Hoş Geldiniz, {ad}!</h1>
          <p className="mt-1 text-[15px] text-metin/80">{ALT_BASLIK[profil.rol]}</p>
        </div>
        <p className="flex items-center gap-2 text-[15px] text-metin">
          <CalendarDays className="h-5 w-5 text-lacivert-700" aria-hidden="true" />
          {tarihMetni}
        </p>
      </div>

      {error || !ozet ? (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-red-700">
          Özet bilgiler yüklenemedi. Lütfen sayfayı yenileyin; sorun sürerse sistem yöneticinize başvurun.
        </p>
      ) : ozet.rol === "berber" ? (
        <BerberPaneli ozet={ozet} />
      ) : ozet.rol === "musteri" ? (
        <MusteriPaneli ozet={ozet} />
      ) : (
        <PersonelPaneli ozet={ozet} simdi={simdi} />
      )}
    </div>
  );
}
