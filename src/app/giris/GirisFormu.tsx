"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Eye, EyeOff } from "lucide-react";
import { girisYap, type GirisDurumu } from "./eylemler";
import { cevir } from "@/lib/i18n";

export function GirisFormu({ ilkHata, mobil = false }: { ilkHata?: string; mobil?: boolean }) {
  const [durum, gonder, bekliyor] = useActionState<GirisDurumu, FormData>(girisYap, { hata: ilkHata });
  const [goster, setGoster] = useState(false);
  const on = mobil ? "m-" : "";

  return (
    <>
      {durum.hata && (
        <div
          role="alert"
          className="mb-5 flex gap-2.5 rounded-[10px] border border-[#F2C4BF] bg-[#FBE7E5] px-3.5 py-3 text-[13px] leading-normal text-[#7A1C14]"
        >
          <strong>!</strong>
          <span>{cevir(durum.hata)}</span>
        </div>
      )}
      <form action={gonder} noValidate className="flex flex-col gap-[18px]">
        <div>
          <label className="lbl" htmlFor={`${on}em`}>
            {cevir("Telefon, e-posta veya kullanıcı adı ")}<span className="req">*</span>
          </label>
          <input
            className="inp"
            id={`${on}em`}
            name="eposta"
            type="text"
            autoCapitalize="none"
            autoComplete="username"
            placeholder={cevir("ad.soyad@sirket.com")}
            defaultValue={durum.eposta}
            aria-invalid={durum.alan?.eposta || undefined}
          />
          {durum.alan?.eposta && !durum.hata && <p className="errm">{cevir("Geçerli bir e-posta adresi veya kullanıcı adı girin.")}</p>}
        </div>
        <div>
          <div className="flex items-baseline justify-between">
            <label className="lbl" htmlFor={`${on}pw`}>
              {cevir("Şifre ")}<span className="req">*</span>
            </label>
            <Link href="/sifremi-unuttum" className="text-[13px] font-semibold">
              {cevir("Şifremi unuttum")}
            </Link>
          </div>
          <div className="relative">
            <input
              className="inp pr-[52px]"
              id={`${on}pw`}
              name="sifre"
              type={goster ? "text" : "password"}
              autoComplete="current-password"
              placeholder={cevir("Şifreniz")}
              aria-invalid={durum.alan?.sifre || undefined}
            />
            <button
              type="button"
              onClick={() => setGoster((g) => !g)}
              aria-label={cevir(goster ? "Şifreyi gizle" : "Şifreyi göster")}
              className="absolute right-1.5 top-[3px] grid h-[34px] w-9 place-items-center rounded-lg text-soluk"
            >
              {goster ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
            </button>
          </div>
          {durum.alan?.sifre && !durum.hata && <p className="errm">{cevir("Şifre zorunludur.")}</p>}
        </div>
        <label className="flex min-h-11 items-center gap-2.5 text-sm text-lacivert-600 sm:min-h-0">
          <input type="checkbox" name="hatirla" defaultChecked={mobil} className="h-[18px] w-[18px] accent-lacivert-900" />
          {cevir(mobil ? "Oturumumu açık tut" : "Bu cihazda oturumumu açık tut")}
        </label>
        <button className={`btn btn-p btn-tam ${mobil ? "h-[52px] text-base" : ""}`} type="submit" aria-busy={bekliyor}>
          {bekliyor && <span className="donen h-[18px] w-[18px] rounded-full border-2 border-white/35 border-t-white" />}
          {cevir(bekliyor ? "Giriş yapılıyor…" : "Giriş Yap")}
        </button>
      </form>
    </>
  );
}
