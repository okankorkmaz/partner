"use client";

import { useActionState } from "react";
import Link from "next/link";
import { KartSayfa, birincilDugme, girdiSinifi } from "@/components/KartSayfa";
import { sifreGuncelle, type SifirlamaDurumu } from "../sifremi-unuttum/eylemler";

export default function SifreYenile() {
  const [durum, gonder, bekliyor] = useActionState<SifirlamaDurumu, FormData>(sifreGuncelle, {});
  return (
    <KartSayfa baslik="Yeni Şifre Belirle" aciklama="Hesabınız için yeni bir şifre belirleyin.">
      {durum.gonderildi ? (
        <div className="space-y-4">
          <p className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
            Şifreniz güncellendi.
          </p>
          <Link href="/" className={birincilDugme}>
            Panele Git
          </Link>
        </div>
      ) : (
        <form action={gonder} className="space-y-4">
          <input name="sifre" type="password" required autoComplete="new-password" placeholder="Yeni şifre (en az 8 karakter)" className={girdiSinifi} />
          <input name="tekrar" type="password" required autoComplete="new-password" placeholder="Yeni şifre (tekrar)" className={girdiSinifi} />
          {durum.hata && <p className="text-sm text-red-700">{durum.hata}</p>}
          <button type="submit" disabled={bekliyor} className={birincilDugme}>
            {bekliyor ? "Kaydediliyor…" : "Şifreyi Kaydet"}
          </button>
        </form>
      )}
    </KartSayfa>
  );
}
