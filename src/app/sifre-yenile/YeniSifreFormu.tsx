"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Check, Minus } from "lucide-react";
import { BasariSimgesi } from "@/components/kimlik/KimlikKart";
import { SIFRE_KURALLARI } from "@/lib/sifre";
import { yeniSifreKaydet, type YeniSifreDurumu } from "../sifremi-unuttum/eylemler";
import { cevir } from "@/lib/i18n";

export function YeniSifreFormu({ token, eposta }: { token: string; eposta: string }) {
  const [durum, gonder, bekliyor] = useActionState<YeniSifreDurumu, FormData>(yeniSifreKaydet, {});
  const [p1, setP1] = useState("");
  const [p2, setP2] = useState("");
  const [denendi, setDenendi] = useState(false);
  const uyusmuyor = (denendi || p2.length > 0) && p1 !== p2;

  if (durum.tamam) {
    return (
      <div role="status" className="text-center">
        <BasariSimgesi />
        <h1 className="h-baslik m-0 mb-2 text-[22px] font-extrabold">{cevir("Şifreniz güncellendi")}</h1>
        <p className="m-0 mb-6 text-sm text-soluk">{cevir("Diğer cihazlardaki oturumlarınız kapatıldı.")}</p>
        <Link className="btn btn-p btn-tam" href="/giris">
          {cevir("Giriş Yap")}
        </Link>
      </div>
    );
  }

  return (
    <>
      <h1 className="h-baslik m-0 mb-2 text-2xl font-extrabold">{cevir("Yeni şifre belirleyin")}</h1>
      <p className="m-0 mb-6 text-sm text-soluk">
        {cevir("Hesap: ")}<strong className="text-metin">{cevir(eposta)}</strong>
      </p>
      {durum.hata && (
        <p role="alert" className="mb-4 rounded-[10px] border border-[#F2C4BF] bg-[#FBE7E5] px-3.5 py-3 text-[13px] text-[#7A1C14]">
          {cevir(durum.hata)}
        </p>
      )}
      <form
        action={gonder}
        onSubmit={(e) => {
          setDenendi(true);
          if (!SIFRE_KURALLARI.every((k) => k.gecerli(p1)) || p1 !== p2) e.preventDefault();
        }}
        noValidate
        className="flex flex-col gap-[18px]"
      >
        <input type="hidden" name="token" value={token} />
        <div>
          <label className="lbl" htmlFor="p1">
            {cevir("Yeni şifre ")}<span className="req">*</span>
          </label>
          <input className="inp" id="p1" name="sifre" type="password" autoComplete="new-password" value={p1} onChange={(e) => setP1(e.target.value)} />
          <ul className="m-0 mt-3 grid list-none grid-cols-2 gap-2 p-0 text-xs">
            {SIFRE_KURALLARI.map((k) => {
              const ok = k.gecerli(p1);
              return (
                <li key={k.ad} className="flex items-center gap-1.5 font-medium" style={{ color: ok ? "#166A45" : denendi ? "#B42318" : "#5B6478" }}>
                  {ok ? <Check className="h-3.5 w-3.5" strokeWidth={2.6} /> : <Minus className="h-3.5 w-3.5" strokeWidth={2.6} />}
                  {cevir(k.ad)}
                </li>
              );
            })}
          </ul>
        </div>
        <div>
          <label className="lbl" htmlFor="p2">
            {cevir("Yeni şifre (tekrar) ")}<span className="req">*</span>
          </label>
          <input className="inp" id="p2" name="tekrar" type="password" autoComplete="new-password" value={p2} onChange={(e) => setP2(e.target.value)} aria-invalid={uyusmuyor || undefined} />
          {uyusmuyor && <p className="errm">{cevir("Şifreler eşleşmiyor.")}</p>}
        </div>
        <button className="btn btn-p btn-tam" type="submit" disabled={bekliyor}>
          {cevir(bekliyor ? "Kaydediliyor…" : "Şifreyi Kaydet")}
        </button>
      </form>
    </>
  );
}
