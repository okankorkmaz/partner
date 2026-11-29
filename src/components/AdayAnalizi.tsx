"use client";

import { useEffect, useMemo, useState } from "react";
import { ImagePlus, X } from "lucide-react";
import {
  DIL_SECENEKLERI,
  DOKULME_SURESI_SECENEKLERI,
  FOTO_ACILARI,
  FOTO_AZAMI_BAYT,
  FOTO_KOVASI,
  FOTO_TURLERI,
  ISLEM_ZAMANI,
  NORWOOD_DERECELERI,
  TEKNIK_ADI,
  ULKE_ONERILERI,
} from "@/lib/etiketler";
import type { AdayAnalizi } from "@/lib/eylemler/musteri";
import { supabaseTarayici } from "@/lib/supabase/tarayici";
import { cevir } from "@/lib/i18n";

export const BOS_ANALIZ: AdayAnalizi = {
  sac_dokulme_derecesi: "",
  dokulme_suresi_yil: "",
  islem_zamani: "",
  tercih_edilen_teknik: "",
  ulke: "",
  dil: "",
};

/** Seçilen fotoğraflar: açı → dosya. */
export type FotoSecimi = Partial<Record<string, File>>;

/** Dosya türü ve boyutunu kontrol eder; uygunsuzsa hata metni döner. */
export function fotoKontrol(f: File): string | null {
  if (!FOTO_TURLERI.includes(f.type)) return "Yalnızca JPG, PNG veya WEBP yükleyin.";
  if (f.size > FOTO_AZAMI_BAYT) return "Fotoğraf en fazla 8 MB olabilir.";
  return null;
}

/** Seçilen fotoğrafları "<musteri_id>/<aci>" yoluna yükler (aynı açıdaki eskisinin yerine geçer). */
export async function fotograflariYukle(musteriId: string, secim: FotoSecimi): Promise<string | null> {
  const supabase = supabaseTarayici();
  for (const [aci, dosya] of Object.entries(secim)) {
    if (!dosya) continue;
    const { error } = await supabase.storage
      .from(FOTO_KOVASI)
      .upload(`${musteriId}/${aci}`, dosya, { upsert: true, contentType: dosya.type, cacheControl: "60" });
    if (error) return "Fotoğraflar yüklenemedi. Daha sonra müşteri sayfasından yeniden deneyin.";
  }
  return null;
}

export async function fotografSil(musteriId: string, aci: string): Promise<string | null> {
  const { error } = await supabaseTarayici().storage.from(FOTO_KOVASI).remove([`${musteriId}/${aci}`]);
  return error ? "Fotoğraf silinemedi." : null;
}

/** Norwood, dökülme süresi, işlem zamanı, teknik, ülke ve dil alanları. */
export function AdayAnaliziAlanlari({
  deger,
  degistir,
  onek,
}: {
  deger: AdayAnalizi;
  degistir: (d: AdayAnalizi) => void;
  onek: string;
}) {
  const set =
    (k: keyof AdayAnalizi) =>
    (ev: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      degistir({ ...deger, [k]: ev.target.value });
  return (
    <>
      <fieldset className="m-0 border-0 p-0">
        <legend className="lbl">{cevir("Saç dökülme derecesi (Norwood)")}</legend>
        <div className="flex flex-wrap gap-1.5" role="group">
          {NORWOOD_DERECELERI.map((d) => {
            const secili = deger.sac_dokulme_derecesi === d;
            return (
              <button
                key={d}
                type="button"
                aria-pressed={secili}
                onClick={() => degistir({ ...deger, sac_dokulme_derecesi: secili ? "" : d })}
                className={`h-10 min-w-10 rounded-[10px] border px-3 text-sm font-semibold ${
                  secili ? "border-lacivert-900 bg-lacivert-900 text-white" : "border-girdi bg-white text-metin hover:bg-zemin"
                }`}
              >
                {cevir(d)}
              </button>
            );
          })}
        </div>
        <p className="hint">{cevir("1 hafif çekilme, 7 ileri düzey açıklık.")}</p>
      </fieldset>
      <div className="grid gap-[18px] sm:grid-cols-2">
        <div>
          <label className="lbl" htmlFor={`${onek}-sure`}>
            {cevir("Dökülme süresi")}
          </label>
          <select className="inp" id={`${onek}-sure`} value={deger.dokulme_suresi_yil} onChange={set("dokulme_suresi_yil")}>
            <option value="">{cevir("Seçin")}</option>
            {DOKULME_SURESI_SECENEKLERI.map(([k, ad]) => (
              <option key={k} value={k}>
                {cevir(ad)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="lbl" htmlFor={`${onek}-zaman`}>
            {cevir("İşlem zamanı tercihi")}
          </label>
          <select className="inp" id={`${onek}-zaman`} value={deger.islem_zamani} onChange={set("islem_zamani")}>
            <option value="">{cevir("Seçin")}</option>
            {Object.entries(ISLEM_ZAMANI).map(([k, ad]) => (
              <option key={k} value={k}>
                {cevir(ad)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="lbl" htmlFor={`${onek}-teknik`}>
            {cevir("Tercih edilen teknik")}
          </label>
          <select className="inp" id={`${onek}-teknik`} value={deger.tercih_edilen_teknik} onChange={set("tercih_edilen_teknik")}>
            <option value="">{cevir("Seçin")}</option>
            {Object.entries(TEKNIK_ADI).map(([k, ad]) => (
              <option key={k} value={k}>
                {cevir(ad)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="lbl" htmlFor={`${onek}-dil`}>
            {cevir("İletişim dili")}
          </label>
          <select className="inp" id={`${onek}-dil`} value={deger.dil} onChange={set("dil")}>
            <option value="">{cevir("Seçin")}</option>
            {DIL_SECENEKLERI.map((d) => (
              <option key={d} value={d}>
                {cevir(d)}
              </option>
            ))}
            {deger.dil && !DIL_SECENEKLERI.includes(deger.dil) && <option value={deger.dil}>{cevir(deger.dil)}</option>}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className="lbl" htmlFor={`${onek}-ulke`}>
            {cevir("Ülke")}
          </label>
          <input
            className="inp"
            id={`${onek}-ulke`}
            list={`${onek}-ulkeler`}
            placeholder={cevir("Örn. Almanya")}
            value={deger.ulke}
            onChange={set("ulke")}
            autoComplete="off"
          />
          <datalist id={`${onek}-ulkeler`}>
            {ULKE_ONERILERI.map((u) => (
              <option key={u} value={u} />
            ))}
          </datalist>
        </div>
      </div>
    </>
  );
}

/** 4 açılı fotoğraf seçimi. Mevcut fotoğraflar (imzalı bağlantı) önizleme olarak gösterilir. */
export function FotografAlanlari({
  secim,
  degistir,
  mevcut = {},
  sil,
  onek,
}: {
  secim: FotoSecimi;
  degistir: (s: FotoSecimi) => void;
  mevcut?: Record<string, string>;
  sil?: (aci: string) => void;
  onek: string;
}) {
  const [hata, setHata] = useState("");
  const onizleme = useMemo(() => {
    const u: Record<string, string> = {};
    for (const [aci, f] of Object.entries(secim)) if (f) u[aci] = URL.createObjectURL(f);
    return u;
  }, [secim]);
  useEffect(() => () => Object.values(onizleme).forEach((x) => URL.revokeObjectURL(x)), [onizleme]);

  return (
    <fieldset className="m-0 border-0 p-0">
      <legend className="lbl">{cevir("Fotoğraflar")}</legend>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {FOTO_ACILARI.map(([aci, ad]) => {
          const src = onizleme[aci] ?? mevcut[aci];
          return (
            <div key={aci} className="flex flex-col gap-1">
              <label
                htmlFor={`${onek}-foto-${aci}`}
                className="relative flex aspect-square cursor-pointer items-center justify-center overflow-hidden rounded-[10px] border border-dashed border-girdi bg-zemin text-silik hover:border-lacivert-700"
              >
                {src ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={src} alt={cevir(`${ad} fotoğrafı`)} className="h-full w-full object-cover" />
                ) : (
                  <ImagePlus className="h-6 w-6" aria-hidden />
                )}
                <input
                  id={`${onek}-foto-${aci}`}
                  type="file"
                  accept={FOTO_TURLERI.join(",")}
                  className="sr-only"
                  onChange={(ev) => {
                    const f = ev.target.files?.[0];
                    ev.target.value = "";
                    if (!f) return;
                    const h = fotoKontrol(f);
                    setHata(h ?? "");
                    if (!h) degistir({ ...secim, [aci]: f });
                  }}
                />
              </label>
              <div className="flex items-center justify-between gap-1 text-xs text-soluk">
                <span>{cevir(ad)}</span>
                {(secim[aci] || (mevcut[aci] && sil)) && (
                  <button
                    type="button"
                    className="btn btn-t btn-sm btn-ikon h-6 w-6 min-w-0 p-0"
                    aria-label={cevir(`${ad} fotoğrafını kaldır`)}
                    onClick={() => {
                      if (secim[aci]) {
                        const s = { ...secim };
                        delete s[aci];
                        degistir(s);
                      } else sil?.(aci);
                    }}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {hata ? <p className="errm">{cevir(hata)}</p> : <p className="hint">{cevir("Ön, arka, sol ve sağ açılardan. JPG, PNG veya WEBP, en fazla 8 MB.")}</p>}
    </fieldset>
  );
}
