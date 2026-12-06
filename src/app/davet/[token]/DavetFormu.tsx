"use client";

import { useActionState } from "react";
import Link from "next/link";
import { BasariSimgesi } from "@/components/kimlik/KimlikKart";
import { davetiKabulEt, type DavetDurumu } from "../eylemler";
import { cevir } from "@/lib/i18n";
import { SIFRE_KURAL_METNI } from "@/lib/sifre";

export function DavetFormu({
  token,
  eposta,
  sonTarih,
  rolAdi,
  adSoyad,
  telefon,
}: {
  token: string;
  eposta: string;
  sonTarih: string;
  rolAdi: string;
  adSoyad?: string | null;
  telefon?: string | null;
}) {
  const parcalar = (adSoyad ?? "").trim().split(/\s+/).filter(Boolean);
  const ilkSoyad = parcalar.length > 1 ? parcalar.pop()! : "";
  const ilkAd = parcalar.join(" ");
  const [d, gonder, bekliyor] = useActionState<DavetDurumu, FormData>(davetiKabulEt, {});
  const a = d.alan ?? {};

  if (d.tamam) {
    return (
      <div role="status" className="p-10 text-center">
        <BasariSimgesi />
        <h1 className="h-baslik m-0 mb-2 text-[22px] font-extrabold">{cevir("Hoş geldiniz, {0}", d.ad)}</h1>
        <p className="m-0 mb-6 text-sm text-soluk">{cevir("Hesabınız {0} rolüyle oluşturuldu.", rolAdi)}</p>
        <Link className="btn btn-p btn-tam mx-auto max-w-[280px]" href="/giris">
          {cevir("Giriş Yap")}
        </Link>
      </div>
    );
  }

  return (
    <form action={gonder} noValidate className="flex flex-col gap-[18px] p-6 sm:p-8">
      <input type="hidden" name="token" value={token} />
      <div>
        <h1 className="h-baslik m-0 mb-1.5 text-2xl font-extrabold">{cevir("Hesabınızı oluşturun")}</h1>
        <p className="m-0 text-sm text-soluk">{cevir("Bilgilerinizi tamamlayın. Davet {0} tarihine kadar geçerlidir.", sonTarih)}</p>
      </div>
      {d.hata && (
        <p role="alert" className="m-0 rounded-[10px] border border-[#F2C4BF] bg-[#FBE7E5] px-3.5 py-3 text-[13px] text-[#7A1C14]">
          {cevir(d.hata)}
        </p>
      )}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-[18px]">
        <div>
          <label className="lbl" htmlFor="ad">{cevir("Ad ")}<span className="req">*</span></label>
          <input className="inp" id="ad" name="ad" defaultValue={d.deger?.ad ?? ilkAd} autoComplete="given-name" aria-invalid={a.ad || undefined} />
          {a.ad && <p className="errm">{cevir("Ad zorunludur.")}</p>}
        </div>
        <div>
          <label className="lbl" htmlFor="soyad">{cevir("Soyad ")}<span className="req">*</span></label>
          <input className="inp" id="soyad" name="soyad" defaultValue={d.deger?.soyad ?? ilkSoyad} autoComplete="family-name" aria-invalid={a.soyad || undefined} />
          {a.soyad && <p className="errm">{cevir("Soyad zorunludur.")}</p>}
        </div>
        <div>
          <label className="lbl" htmlFor="em">{cevir("E-posta")}</label>
          <input className="inp" id="em" value={eposta} disabled readOnly />
          <p className="hint">{cevir("Davet adresi değiştirilemez.")}</p>
        </div>
        <div>
          <label className="lbl" htmlFor="tel">{cevir("Cep telefonu ")}<span className="req">*</span></label>
          <input className="inp" id="tel" name="tel" defaultValue={d.deger?.tel ?? telefon ?? ""} inputMode="tel" placeholder={cevir("05XX XXX XX XX")} autoComplete="tel" aria-invalid={a.tel || undefined} />
          {a.tel && <p className="errm">{cevir("Telefonu 05XX XXX XX XX biçiminde girin.")}</p>}
        </div>
        <div>
          <label className="lbl" htmlFor="pw">{cevir("Şifre ")}<span className="req">*</span></label>
          <input className="inp" id="pw" name="sifre" type="password" autoComplete="new-password" aria-invalid={a.sifre || undefined} />
          <p className="hint" style={a.sifre ? { color: "#B42318" } : undefined}>{cevir(SIFRE_KURAL_METNI)}</p>
        </div>
        <div>
          <label className="lbl" htmlFor="pw2">{cevir("Şifre (tekrar) ")}<span className="req">*</span></label>
          <input className="inp" id="pw2" name="tekrar" type="password" autoComplete="new-password" aria-invalid={a.tekrar || undefined} />
          {a.tekrar && <p className="errm">{cevir("Şifreler eşleşmiyor.")}</p>}
        </div>
      </div>
      <div>
        <label className="flex items-start gap-2.5 text-[13px] leading-normal text-lacivert-600">
          <input type="checkbox" name="kvkk" className="mt-px h-[18px] w-[18px] flex-none accent-lacivert-900" />
          <span>
            <strong>{cevir("Kişisel Verilerin Korunması Aydınlatma Metni")}</strong>{cevir("'ni okudum ve ")}<strong>{cevir("Kullanım Koşulları")}</strong>{cevir("'nı kabul ediyorum. ")}<span className="req">*</span>
          </span>
        </label>
        {a.kvkk && <p className="errm">{cevir("Devam etmek için onay vermeniz gerekir.")}</p>}
      </div>
      <button className="btn btn-p btn-tam" type="submit" disabled={bekliyor}>
        {cevir(bekliyor ? "Hesap oluşturuluyor…" : "Hesabı Oluştur")}
      </button>
    </form>
  );
}
