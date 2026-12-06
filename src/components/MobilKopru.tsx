"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabaseTarayici } from "@/lib/supabase/tarayici";

/**
 * Mobil uygulama köprüsü. Yalnızca Fynda CRM Android/iOS uygulamasının içinde çalışır;
 * tarayıcıda hiçbir şey yapmaz.
 *
 * - Sistem içi bildirimleri telefonun bildirim alanında gösterir (yerel bildirim,
 *   dış servis yok). Uygulama açıkken ya da arka plandayken dakikada bir kontrol eder.
 * - Bildirime dokunulunca ilgili sayfayı açar.
 * - Uygulamaya geri dönüldüğünde sayfa verisini tazeler.
 */

interface CapacitorEklentisi {
  [ad: string]: (...args: unknown[]) => Promise<unknown>;
}
interface CapacitorKuresel {
  isNativePlatform?: () => boolean;
  Plugins?: Record<string, CapacitorEklentisi | undefined>;
}

const ARALIK_MS = 60_000;

function capacitor(): CapacitorKuresel | null {
  const c = (globalThis as { Capacitor?: CapacitorKuresel }).Capacitor;
  return c?.isNativePlatform?.() ? c : null;
}

export function MobilKopru({ kullaniciId, personel }: { kullaniciId: string; personel: boolean }) {
  const router = useRouter();

  useEffect(() => {
    const cap = capacitor();
    const bildirim = cap?.Plugins?.LocalNotifications;
    const uygulama = cap?.Plugins?.App;
    if (!cap || !bildirim) return;

    const anahtar = `mobil_son_bildirim_${kullaniciId}`;
    const supabase = supabaseTarayici();
    let kapandi = false;
    let calisiyor = false;
    const dinleyiciler: { remove: () => Promise<void> }[] = [];

    async function kontrolEt() {
      if (calisiyor || kapandi) return;
      calisiyor = true;
      try {
        // Görev hatırlatmaları normalde sayfa açılışında üretilir; uygulama açık dururken de üretilsin.
        if (personel) await supabase.rpc("gorev_hatirlatmalari_isle");
        const kayitli = localStorage.getItem(anahtar);
        const son = kayitli ? Number(kayitli) : null;
        let sorgu = supabase
          .from("bildirimler")
          .select("id, baslik, icerik, baglanti")
          .eq("kullanici_id", kullaniciId)
          .eq("okundu", false)
          .order("id", { ascending: false })
          .limit(10);
        if (son !== null) sorgu = sorgu.gt("id", son);
        const { data, error } = await sorgu;
        if (error || !data || kapandi) return;
        const enYeni = data[0]?.id as number | undefined;
        // İlk açılışta eski bildirimler telefona tekrar düşmesin; yalnızca bundan sonrakiler.
        if (son !== null && data.length) {
          await bildirim!.schedule({
            notifications: data
              .slice()
              .reverse()
              .map((b) => ({
                id: Number(b.id) % 2_147_483_647,
                title: b.baslik,
                body: b.icerik ?? "",
                smallIcon: "ic_stat_bildirim",
                iconColor: "#C9A86A",
                extra: { baglanti: b.baglanti ?? "/bildirimler" },
              })),
          });
        }
        if (enYeni !== undefined) localStorage.setItem(anahtar, String(enYeni));
        else if (son === null) localStorage.setItem(anahtar, "0");
      } catch {
        // Bağlantı kesik olabilir; bir sonraki turda tekrar denenir.
      } finally {
        calisiyor = false;
      }
    }

    (async () => {
      try {
        const izin = (await bildirim.checkPermissions()) as { display?: string };
        if (izin.display !== "granted" && izin.display !== "denied") await bildirim.requestPermissions();
        dinleyiciler.push(
          (await bildirim.addListener("localNotificationActionPerformed", (olay: unknown) => {
            const yol = (olay as { notification?: { extra?: { baglanti?: string } } }).notification?.extra?.baglanti;
            router.push(yol && yol.startsWith("/") ? yol : "/bildirimler");
          })) as { remove: () => Promise<void> },
        );
        if (uygulama) {
          dinleyiciler.push(
            (await uygulama.addListener("resume", () => {
              router.refresh();
              void kontrolEt();
            })) as { remove: () => Promise<void> },
          );
        }
      } catch {
        // İzin verilmezse uygulama bildirimsiz çalışmaya devam eder.
      }
      void kontrolEt();
    })();

    const zamanlayici = setInterval(kontrolEt, ARALIK_MS);
    return () => {
      kapandi = true;
      clearInterval(zamanlayici);
      dinleyiciler.forEach((d) => void d.remove());
    };
  }, [kullaniciId, personel, router]);

  return null;
}
