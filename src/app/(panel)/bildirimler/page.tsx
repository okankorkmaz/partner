import Link from "next/link";
import { Bell } from "lucide-react";
import { oturumProfili } from "@/lib/oturum";
import { supabaseSunucu } from "@/lib/supabase/sunucu";
import { tarihSaat } from "@/lib/etiketler";
import { BosDurum, SayfaBasligi } from "@/components/ui";
import { tumunuOkunduSay } from "@/components/ustbar/eylemler";
import { cevir } from "@/lib/i18n";

export const generateMetadata = () => ({ title: cevir("Bildirim Merkezi") });

export default async function Bildirimler() {
  const profil = await oturumProfili();
  const supabase = await supabaseSunucu();
  const { data } = await supabase
    .from("bildirimler")
    .select("id, baslik, icerik, baglanti, okundu, created_at")
    .eq("kullanici_id", profil.id)
    .order("created_at", { ascending: false })
    .limit(100);
  const liste = (data ?? []) as { id: number; baslik: string; icerik: string | null; baglanti: string | null; okundu: boolean; created_at: string }[];
  const okunmamis = liste.filter((b) => !b.okundu).length;

  return (
    <>
      <SayfaBasligi baslik="Bildirim Merkezi" aciklama={okunmamis ? `${okunmamis} okunmamış bildirim` : "Tüm bildirimler okundu."} konum={[{ ad: "Ana Sayfa", yol: "/" }, { ad: "Bildirimler" }]}>
        {okunmamis > 0 && (
          <form action={tumunuOkunduSay}>
            <button className="btn btn-s" type="submit">
              {cevir("Tümünü okundu say")}
            </button>
          </form>
        )}
      </SayfaBasligi>
      <section className="card overflow-hidden">
        {liste.length === 0 ? (
          <BosDurum baslik="Bildirim yok" aciklama="Yeni aday, atama ve şifre talepleri burada görünür." ikon={<Bell className="h-[26px] w-[26px]" />} />
        ) : (
          <ul className="m-0 list-none p-0">
            {liste.map((b) => {
              const ic = (
                <>
                  <span className={`mt-1.5 h-2 w-2 flex-none rounded-full ${b.okundu ? "bg-transparent" : "bg-altin-500"}`} />
                  <span className="min-w-0 flex-1">
                    <span className={`block text-sm ${b.okundu ? "font-medium" : "font-bold"} text-metin`}>{cevir(b.baslik)}</span>
                    {b.icerik && <span className="mt-0.5 block text-[13px] text-soluk">{cevir(b.icerik)}</span>}
                  </span>
                  <span className="flex-none text-xs text-silik">{cevir(tarihSaat(b.created_at))}</span>
                </>
              );
              return (
                <li key={b.id} className="border-b border-cizgi-acik last:border-0">
                  {b.baglanti ? (
                    <Link href={b.baglanti} className="flex gap-3 px-5 py-4 no-underline hover:bg-[#FAFBFC]">
                      {ic}
                    </Link>
                  ) : (
                    <div className="flex gap-3 px-5 py-4">{ic}</div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
