"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Eye, EyeOff, GraduationCap, LockKeyhole, LogIn, Mail } from "lucide-react";
import { demoGirisi, girisYap, type GirisDurumu } from "./eylemler";

export function GirisFormu({ demoAcik, ilkHata }: { demoAcik: boolean; ilkHata?: string }) {
  const [durum, gonder, bekliyor] = useActionState<GirisDurumu, FormData>(girisYap, { hata: ilkHata });
  const [demoDurum, demoGonder, demoBekliyor] = useActionState<GirisDurumu>(demoGirisi, {});
  const [sifreGoster, setSifreGoster] = useState(false);
  const hata = durum.hata ?? demoDurum.hata;

  return (
    <div className="space-y-5">
      <form action={gonder} className="space-y-4" noValidate>
        <label className="relative block">
          <span className="sr-only">Kullanıcı Adı veya E-posta</span>
          <Mail className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-lacivert-900" />
          <input
            name="kimlik"
            autoComplete="username"
            required
            placeholder="Kullanıcı Adı veya E-posta"
            className="h-14 w-full rounded-xl border border-cizgi bg-white pl-12 pr-4 text-[15px] outline-none transition placeholder:text-soluk focus:border-lacivert-700 focus:ring-2 focus:ring-lacivert-700/15"
          />
        </label>
        <label className="relative block">
          <span className="sr-only">Şifre</span>
          <LockKeyhole className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-lacivert-900" />
          <input
            name="sifre"
            type={sifreGoster ? "text" : "password"}
            autoComplete="current-password"
            required
            placeholder="Şifre"
            className="h-14 w-full rounded-xl border border-cizgi bg-white pl-12 pr-12 text-[15px] outline-none transition placeholder:text-soluk focus:border-lacivert-700 focus:ring-2 focus:ring-lacivert-700/15"
          />
          <button
            type="button"
            onClick={() => setSifreGoster((g) => !g)}
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-soluk hover:text-lacivert-900"
            aria-label={sifreGoster ? "Şifreyi gizle" : "Şifreyi göster"}
          >
            {sifreGoster ? <Eye className="h-5 w-5" /> : <EyeOff className="h-5 w-5" />}
          </button>
        </label>

        <div className="flex items-center justify-between text-sm">
          <label className="flex cursor-pointer items-center gap-2 text-metin">
            <input type="checkbox" name="hatirla" defaultChecked className="h-4 w-4 rounded border-cizgi accent-lacivert-900" />
            Beni hatırla
          </label>
          <Link href="/sifremi-unuttum" className="font-medium text-lacivert-600 hover:underline">
            Şifremi Unuttum?
          </Link>
        </div>

        {hata && (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {hata}
          </p>
        )}

        <button
          type="submit"
          disabled={bekliyor}
          className="flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-lacivert-900 text-base font-semibold text-white transition hover:bg-lacivert-800 disabled:opacity-60"
        >
          <LogIn className="h-5 w-5" />
          {bekliyor ? "Giriş yapılıyor…" : "Giriş Yap"}
        </button>
      </form>

      {demoAcik && (
        <>
          <div className="flex items-center gap-3 text-sm text-soluk">
            <span className="h-px flex-1 bg-cizgi" />
            veya
            <span className="h-px flex-1 bg-cizgi" />
          </div>
          <form action={demoGonder}>
            <button
              type="submit"
              disabled={demoBekliyor}
              className="flex h-14 w-full items-center justify-center gap-2 rounded-xl border border-lacivert-900 bg-white text-base font-semibold text-lacivert-900 transition hover:bg-lacivert-900/5 disabled:opacity-60"
            >
              <GraduationCap className="h-5 w-5" />
              {demoBekliyor ? "Açılıyor…" : "Demo Girişi"}
            </button>
          </form>
        </>
      )}
    </div>
  );
}
