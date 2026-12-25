"use client";

import { useActionState } from "react";
import Link from "next/link";
import { LockKeyhole } from "lucide-react";
import { BasariSimgesi } from "@/components/kimlik/KimlikKart";
import { sifreTalebiGonder, type TalepDurumu } from "./eylemler";
import { cevir } from "@/lib/i18n";

export function SifremiUnuttumFormu() {
  const [durum, gonder, bekliyor] = useActionState<TalepDurumu, FormData>(sifreTalebiGonder, {});

  if (durum.gonderildi) {
    return (
      <div role="status" className="flex flex-col items-center text-center">
        <BasariSimgesi />
        <h1 className="h-baslik m-0 mb-2 text-[22px] font-extrabold">{cevir("Talebiniz iletildi")}</h1>
        <p className="m-0 mb-6 text-sm leading-relaxed text-soluk">
          <strong className="text-metin">{cevir(durum.eposta)}</strong>{cevir(" için kayıtlı bir hesap varsa şifre yenileme talebi yöneticinize iletildi. Size iletilen bağlantı 24 saat geçerlidir ve bir kez kullanılabilir.")}
        </p>
        <Link href="/giris" className="text-sm font-semibold">
          {cevir("Giriş ekranına dön")}
        </Link>
      </div>
    );
  }

  return (
    <>
      <span className="mb-[18px] grid h-12 w-12 place-items-center rounded-[14px] bg-altin-100 text-altin-metin">
        <LockKeyhole className="h-[22px] w-[22px]" />
      </span>
      <h1 className="h-baslik m-0 mb-2 text-2xl font-extrabold">{cevir("Şifremi Unuttum")}</h1>
      <p className="m-0 mb-6 text-sm leading-relaxed text-soluk">
        {cevir("Kayıtlı e-posta adresinizi veya kullanıcı adınızı girin. Talebiniz yöneticinize iletilir; yöneticiniz kimliğinizi doğruladıktan sonra size kişisel yenileme bağlantısı paylaşır.")}
      </p>
      <form action={gonder} noValidate className="flex flex-col gap-[18px]">
        <div>
          <label className="lbl" htmlFor="em">
            {cevir("Telefon, e-posta veya kullanıcı adı ")}<span className="req">*</span>
          </label>
          <input
            className="inp"
            id="em"
            name="eposta"
            type="text"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={254}
            placeholder={cevir("ad.soyad@sirket.com veya kullanıcı adı")}
            defaultValue={durum.eposta}
            aria-invalid={durum.hata || undefined}
          />
          {durum.hata && <p className="errm">{cevir("E-posta adresinizi veya kullanıcı adınızı girin.")}</p>}
        </div>
        <button className="btn btn-p btn-tam" type="submit" disabled={bekliyor}>
          {cevir(bekliyor ? "Gönderiliyor…" : "Talep Gönder")}
        </button>
        <Link className="btn btn-s btn-tam" href="/giris">
          {cevir("Giriş ekranına dön")}
        </Link>
      </form>
    </>
  );
}
