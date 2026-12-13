"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Plus } from "lucide-react";
import {
  adayAnaliziKaydet,
  fotograflarDegisti,
  musteriKaydet,
  telefonKontrol,
  type TelefonKontrol,
} from "@/lib/eylemler/musteri";
import {
  AdayAnaliziAlanlari,
  BOS_ANALIZ,
  FotografAlanlari,
  fotograflariYukle,
  type FotoSecimi,
} from "@/components/AdayAnalizi";
import { KAYNAK_SECENEKLERI, musteriNo } from "@/lib/etiketler";
import { cepTelefonuGecerli } from "@/lib/sifre";
import { Cekmece, useBilgi } from "@/components/pencere";
import type { Rol } from "@/lib/etiketler";
import { cevir } from "@/lib/i18n";

function useYeniBaglantisi() {
  const sp = useSearchParams();
  const yol = usePathname();
  const u = new URLSearchParams(sp.toString());
  u.set("yeni", "1");
  return `${yol}?${u.toString()}`;
}

export function YeniMusteriDugmesi({ kucuk }: { kucuk?: boolean }) {
  const href = useYeniBaglantisi();
  return (
    <Link
      className={`btn btn-p ${kucuk ? "btn-sm" : ""}`}
      href={href}
      scroll={false}
    >
      <Plus />
      {cevir("Yeni Hasta")}
    </Link>
  );
}

const BOS = {
  ad: "",
  tel: "",
  eposta: "",
  kaynak: "",
  ortak: "",
  sorumlu: "",
  not: "",
};

export function YeniMusteriPaneli(p: {
  acikBaslar?: boolean;
  rol: Rol;
  benimId: string;
  satiscilar: { id: string; ad_soyad: string }[];
  ortaklar: { id: string; ad: string }[];
}) {
  const sp = useSearchParams();
  const yol = usePathname();
  const router = useRouter();
  const bilgi = useBilgi();
  const acik = sp.get("yeni") === "1";
  const kapat = () => {
    const u = new URLSearchParams(sp.toString());
    u.delete("yeni");
    const q = u.toString();
    router.replace(q ? `${yol}?${q}` : yol, { scroll: false });
  };
  return (
    <>
      {acik && <YeniMusteriFormu {...p} kapat={kapat} bildir={bilgi.goster} />}
      {bilgi.bilesen}
    </>
  );
}

function YeniMusteriFormu({
  rol,
  benimId,
  satiscilar,
  ortaklar,
  kapat,
  bildir,
}: {
  rol: Rol;
  benimId: string;
  satiscilar: { id: string; ad_soyad: string }[];
  ortaklar: { id: string; ad: string }[];
  kapat: () => void;
  bildir: (m: string) => void;
}) {
  const [f, setF] = useState(BOS);
  const [analiz, setAnaliz] = useState(BOS_ANALIZ);
  const [fotolar, setFotolar] = useState<FotoSecimi>({});
  const [denendi, setDenendi] = useState(false);
  const [hata, setHata] = useState("");
  const [kontrol, setKontrol] = useState<{
    rakam: string;
    sonuc: TelefonKontrol;
  } | null>(null);
  const [bekliyor, baslat] = useTransition();

  // Canlı mükerrer telefon kontrolü
  const rakam = f.tel.replace(/\D/g, "");
  useEffect(() => {
    if (rakam.length < 10) return;
    let iptal = false;
    const z = setTimeout(async () => {
      const s = await telefonKontrol(rakam);
      if (!iptal) setKontrol({ rakam, sonuc: s?.var ? s : null });
    }, 300);
    return () => {
      iptal = true;
      clearTimeout(z);
    };
  }, [rakam]);
  const mukerrer =
    kontrol && kontrol.rakam === rakam && rakam.length >= 10
      ? kontrol.sonuc
      : null;

  const telOk = cepTelefonuGecerli(f.tel);
  const e = {
    ad: denendi && !f.ad.trim(),
    tel: denendi && !telOk,
    kaynak: denendi && !f.kaynak,
    ortak: denendi && f.kaynak === "berber" && !f.ortak,
  };
  const set =
    (k: keyof typeof BOS) =>
    (
      ev: React.ChangeEvent<
        HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
      >,
    ) =>
      setF({ ...f, [k]: ev.target.value });
  const satisci = rol === "satis_yoneticisi" || rol === "yonetici";

  const kaydet = (ev: React.FormEvent) => {
    ev.preventDefault();
    if (mukerrer) return;
    setDenendi(true);
    setHata("");
    if (
      !f.ad.trim() ||
      !telOk ||
      !f.kaynak ||
      (f.kaynak === "berber" && !f.ortak)
    )
      return;
    baslat(async () => {
      const s = await musteriKaydet({
        ad_soyad: f.ad,
        telefon: f.tel,
        e_posta: f.eposta,
        kaynak: f.kaynak,
        is_ortagi_id: f.kaynak === "berber" ? f.ortak : undefined,
        sorumlu_id: f.sorumlu === "ben" ? benimId : f.sorumlu,
        not: f.not,
      });
      if ("hata" in s) {
        setHata(s.hata);
        return;
      }
      const id = s.veri!.id;
      const uyarilar: string[] = [];
      if (Object.values(analiz).some((v) => v)) {
        const a = await adayAnaliziKaydet(id, analiz);
        if ("hata" in a) uyarilar.push("Saç analizi bilgileri kaydedilemedi.");
      }
      if (Object.keys(fotolar).length) {
        const h = await fotograflariYukle(id, fotolar);
        if (h) uyarilar.push(h);
        await fotograflarDegisti(id);
      }
      kapat();
      bildir(
        [`Hasta kaydedildi · ${musteriNo(s.veri?.musteri_no)}`, ...uyarilar].join(" "),
      );
    });
  };

  return (
    <Cekmece
      acik
      kapat={kapat}
      baslik="Yeni Hasta"
      aciklama="Kayıt sonrası ilk kaynak ve iş ortağı değiştirilemez."
      genislik={560}
      form={
        {
          onSubmit: kaydet,
          "aria-label": "Yeni Hasta",
        } as React.FormHTMLAttributes<HTMLFormElement>
      }
      altKisim={
        <>
          <button className="btn btn-s" type="button" onClick={kapat}>
            {cevir("Vazgeç")}
          </button>
          <button
            className="btn btn-p"
            type="submit"
            disabled={!!mukerrer || bekliyor}
          >
            {cevir(bekliyor ? "Kaydediliyor…" : "Hastayı Kaydet")}
          </button>
        </>
      }
    >
      <div>
        <label className="lbl" htmlFor="n-ad">
          {cevir("Ad Soyad ")}<span className="req">*</span>
        </label>
        <input
          className="inp"
          id="n-ad"
          value={f.ad}
          onChange={set("ad")}
          aria-invalid={e.ad}
          autoFocus
          autoComplete="off"
        />
        {e.ad && <p className="errm">{cevir("Ad soyad zorunludur.")}</p>}
      </div>
      <div>
        <label className="lbl" htmlFor="n-tel">
          {cevir("Telefon ")}<span className="req">*</span>
        </label>
        <input
          className="inp"
          id="n-tel"
          inputMode="tel"
          placeholder={cevir("05XX XXX XX XX")}
          value={f.tel}
          onChange={set("tel")}
          aria-invalid={e.tel || !!mukerrer}
          autoComplete="off"
        />
        {e.tel && !mukerrer && (
          <p className="errm">{cevir("Telefonu 05XX XXX XX XX biçiminde girin.")}</p>
        )}
        {mukerrer && (
          <div
            role="alert"
            className="mt-2 rounded-[10px] border border-[#F5D2AE] bg-[#FDEEDF] px-3 py-2.5 text-[13px] leading-normal text-[#6E3507]"
          >
            <strong>{cevir("Bu telefonla kayıtlı hasta var:")}</strong> {cevir(mukerrer.ad)} (
            {cevir(musteriNo(mukerrer.musteri_no))}).{" "}
            {cevir(mukerrer.erisim
              ? "Yeni kayıt açmak yerine mevcut hastaya yeni satış süreci ekleyin."
              : "Kayıt başka bir satış yöneticisinde. Sorumlusu ve yöneticiler bilgilendirilir.")}
            {mukerrer.erisim && (
              <div className="mt-1.5">
                <Link
                  href={`/musteriler/${mukerrer.id}`}
                  className="font-semibold"
                >
                  {cevir("Mevcut kaydı aç →")}
                </Link>
              </div>
            )}
          </div>
        )}
      </div>
      <div>
        <label className="lbl" htmlFor="n-em">
          {cevir("E-posta")}
        </label>
        <input
          className="inp"
          id="n-em"
          type="email"
          placeholder={cevir("İsteğe bağlı")}
          value={f.eposta}
          onChange={set("eposta")}
        />
      </div>
      <div>
        <label className="lbl" htmlFor="n-src">
          {cevir("İlk başvuru kaynağı ")}<span className="req">*</span>
        </label>
        <select
          className="inp"
          id="n-src"
          value={f.kaynak}
          onChange={set("kaynak")}
          aria-invalid={e.kaynak}
        >
          <option value="">{cevir("Seçin")}</option>
          {KAYNAK_SECENEKLERI.map(([k, ad]) => (
            <option key={k} value={k}>
              {cevir(ad)}
            </option>
          ))}
        </select>
        {e.kaynak && <p className="errm">{cevir("Kaynak seçin.")}</p>}
      </div>
      {f.kaynak === "berber" && (
        <div>
          <label className="lbl" htmlFor="n-io">
            {cevir("Yönlendiren iş ortağı ")}<span className="req">*</span>
          </label>
          <select
            className="inp"
            id="n-io"
            value={f.ortak}
            onChange={set("ortak")}
            aria-invalid={e.ortak}
          >
            <option value="">{cevir("Seçin")}</option>
            {ortaklar.map((o) => (
              <option key={o.id} value={o.id}>
                {cevir(o.ad)}
              </option>
            ))}
          </select>
          {e.ortak && (
            <p className="errm">
              {cevir("İş ortağı seçin. Komisyon bu ilişkiye göre hesaplanır.")}
            </p>
          )}
          {ortaklar.length === 0 && (
            <p className="hint">{cevir("Henüz aktif iş ortağı yok.")}</p>
          )}
        </div>
      )}
      <div className="border-t border-cizgi pt-[18px]">
        <h3 className="m-0 text-sm font-semibold">{cevir("Saç analizi")}</h3>
        <p className="hint mt-0.5">{cevir("İsteğe bağlı. Sonradan hasta sayfasından da girilebilir.")}</p>
      </div>
      <AdayAnaliziAlanlari deger={analiz} degistir={setAnaliz} onek="n" />
      <FotografAlanlari secim={fotolar} degistir={setFotolar} onek="n" />
      <div className="border-t border-cizgi pt-[18px]">
        <label className="lbl" htmlFor="n-sy">
          {cevir("Sorumlu satış yöneticisi")}
        </label>
        <select
          className="inp"
          id="n-sy"
          value={f.sorumlu}
          onChange={set("sorumlu")}
        >
          <option value="">{cevir("Atanmasın (ortak havuza düşer)")}</option>
          {satisci ? (
            <option value="ben">{cevir("Bana ata")}</option>
          ) : (
            satiscilar.map((s) => (
              <option key={s.id} value={s.id}>
                {cevir(s.ad_soyad)}
              </option>
            ))
          )}
        </select>
      </div>
      <div>
        <label className="lbl" htmlFor="n-not">
          {cevir("İlk not")}
        </label>
        <textarea
          className="inp"
          id="n-not"
          placeholder={cevir("Başvuru özeti")}
          value={f.not}
          onChange={set("not")}
        />
      </div>
      {hata && (
        <p className="errm" role="alert">
          {cevir(hata)}
        </p>
      )}
    </Cekmece>
  );
}
