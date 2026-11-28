"use client";

import { useActionState } from "react";
import { KartSayfa, birincilDugme, girdiSinifi } from "@/components/KartSayfa";
import { sifirlamaIste, type SifirlamaDurumu } from "./eylemler";

export default function SifremiUnuttum() {
  const [durum, gonder, bekliyor] = useActionState<SifirlamaDurumu, FormData>(sifirlamaIste, {});
  return (
    <KartSayfa baslik="Şifremi Unuttum" aciklama="Hesabınıza kayıtlı e-posta adresini girin.">
      {durum.gonderildi ? (
        <p className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          Bu e-posta adresi sistemde kayıtlıysa şifre yenileme bağlantısı gönderildi. Bağlantı gelmezse sistem
          yöneticinize başvurun.
        </p>
      ) : (
        <form action={gonder} className="space-y-4">
          <input name="eposta" type="email" required autoComplete="email" placeholder="E-posta" className={girdiSinifi} />
          {durum.hata && <p className="text-sm text-red-700">{durum.hata}</p>}
          <button type="submit" disabled={bekliyor} className={birincilDugme}>
            {bekliyor ? "Gönderiliyor…" : "Yenileme Bağlantısı Gönder"}
          </button>
        </form>
      )}
    </KartSayfa>
  );
}
