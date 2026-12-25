"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { QrCode, Search, UserPlus } from "lucide-react";
import { Kpi, SayfaBasligi, BosDurum } from "@/components/ui";
import { Cekmece, Pencere, useBilgi } from "@/components/pencere";
import { BrosurQrKodu } from "@/components/qr/BrosurQrKodu";
import { DavetBaglantisi, YeniOrtakCekmecesi } from "@/app/(panel)/is-ortaklari/Formlar";
import { PARTNER_ASAMA, PARTNER_ISLETME_TURU, partnerIsletmeTuru, ortakNo, partnerAdayNo, sayi, tarih, tarihSaat, telefonBicim } from "@/lib/etiketler";
import {
  partnerAdayAsama,
  partnerAdayAta,
  partnerAdayGecmisi,
  partnerAdayNot,
  partnerAdaySahiplen,
  type PartnerGecmisi,
} from "@/lib/eylemler/partnerAday";
import { cevir } from "@/lib/i18n";
import { turkiyeMi, ulkeAdi } from "@/lib/ulkeler";

export type PartnerAdayi = {
  id: string;
  aday_no: number;
  isletme_turu: string;
  isletme_adi: string;
  ad_soyad: string;
  telefon: string;
  ulke: string;
  sehir: string | null;
  basvuru_notu: string | null;
  kaynak: string | null;
  asama: string;
  olumsuz_nedeni: string | null;
  sorumlu_id: string | null;
  sorumlu_adi: string | null;
  sahiplenme_tarihi: string | null;
  is_ortagi_id: string | null;
  ortak_no: number | null;
  created_at: string;
};

const ACIK_ASAMALAR = ["yeni", "iletisim", "gorusme", "onay"];
const SECILEBILIR_ASAMALAR = ["yeni", "iletisim", "gorusme", "onay", "olumsuz"];

const SEKMELER = [
  ["havuz", "Havuzda"],
  ["takip", "Takipte"],
  ["onay", "Onay bekliyor"],
  ["sonuc", "Sonuçlanan"],
  ["tumu", "Tümü"],
] as const;
type Sekme = (typeof SEKMELER)[number][0];

const konum = (a: Pick<PartnerAdayi, "ulke" | "sehir">) => [a.sehir, turkiyeMi(a.ulke) ? null : ulkeAdi(a.ulke)].filter(Boolean).join(", ") || "—";

export function PartnerAdaylari({
  adaylar,
  personel,
  yonetici,
  benimId,
  bugun,
  acikAday,
  klinikKodu,
}: {
  adaylar: PartnerAdayi[];
  personel: { id: string; ad_soyad: string }[];
  yonetici: boolean;
  benimId: string;
  bugun: string;
  acikAday: string | null;
  /** Broşür QR bağlantısına eklenen klinik kodu (1 numaralı klinik için eklenmez). */
  klinikKodu: string | null;
}) {
  const router = useRouter();
  const bilgi = useBilgi();
  const [sekme, setSekme] = useState<Sekme>("havuz");
  const [q, setQ] = useState("");
  const [tur, setTur] = useState("");
  const [qrAcik, setQrAcik] = useState(false);
  const [seciliId, setSeciliId] = useState<string | null>(acikAday);
  const [donusturulecek, setDonusturulecek] = useState<PartnerAdayi | null>(null);
  const [davet, setDavet] = useState<string | null>(null);
  const [bekliyor, baslat] = useTransition();
  const secili = adaylar.find((a) => a.id === seciliId) ?? null;

  const grup = (a: PartnerAdayi): Sekme =>
    !ACIK_ASAMALAR.includes(a.asama) ? "sonuc" : a.asama === "onay" ? "onay" : a.sorumlu_id ? "takip" : "havuz";
  const sayilar = useMemo(() => {
    const s: Record<Sekme, number> = { havuz: 0, takip: 0, onay: 0, sonuc: 0, tumu: adaylar.length };
    for (const a of adaylar) s[grup(a)]++;
    return s;
  }, [adaylar]);
  const ayBasi = bugun.slice(0, 8) + "01";
  const buAyDonusen = adaylar.filter((a) => a.asama === "donustu" && a.created_at.slice(0, 10) >= ayBasi).length;
  const buAyBasvuru = adaylar.filter((a) => a.created_at.slice(0, 10) >= ayBasi).length;

  const norm = (x: string) => x.toLocaleLowerCase("tr-TR").replace(/\s/g, "");
  const qd = q.replace(/\D/g, "");
  const gorunen = adaylar.filter(
    (a) =>
      (sekme === "tumu" || grup(a) === sekme) &&
      (!tur || a.isletme_turu === tur) &&
      (!q ||
        norm(`${a.isletme_adi}${a.ad_soyad}${a.sehir ?? ""}${a.kaynak ?? ""}${partnerAdayNo(a.aday_no)}`).includes(norm(q)) ||
        (qd.length >= 3 && a.telefon.replace(/\D/g, "").includes(qd))),
  );

  const sahiplen = (a: PartnerAdayi) =>
    baslat(async () => {
      const r = await partnerAdaySahiplen(a.id);
      if ("hata" in r) return bilgi.goster(r.hata);
      router.refresh();
      bilgi.goster(`${a.isletme_adi} size atandı.`);
    });

  const sahiplenebilir = (a: PartnerAdayi) => !a.sorumlu_id && ACIK_ASAMALAR.includes(a.asama);

  return (
    <>
      <SayfaBasligi
        baslik="Partner Adayları"
        aciklama="Broşürdeki QR kodla gelen berber, güzellik merkezi ve influencer / YouTuber'lar. Kendi üyeliğini açanlar “Sonuçlanan” sekmesinde iş ortağı olarak görünür."
        konum={[{ ad: "Ana Sayfa", yol: "/" }, { ad: "Partner Adayları" }]}
      >
        <button className="btn btn-p" type="button" onClick={() => setQrAcik(true)}>
          <QrCode />
          {cevir("Broşür QR Kodu")}
        </button>
      </SayfaBasligi>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-3.5">
        <Kpi baslik="Havuzda bekleyen" deger={sayi(sayilar.havuz)} alt="Henüz sahiplenilmedi" />
        <Kpi baslik="Takipte" deger={sayi(sayilar.takip)} alt={`${sayilar.onay} onay bekliyor`} altSinif={sayilar.onay ? "font-semibold text-[#9A4A0B]" : undefined} />
        <Kpi baslik="Bu ay başvuru" deger={sayi(buAyBasvuru)} alt={`${buAyDonusen} iş ortağı oldu`} altSinif="font-semibold text-[#166A45]" />
      </div>

      <div role="tablist" aria-label={cevir("Aday durumu")} className="flex flex-wrap border-b border-cizgi">
        {SEKMELER.map(([k, ad]) => (
          <button key={k} type="button" role="tab" className="tab" aria-selected={sekme === k} onClick={() => setSekme(k)}>
            {cevir(ad)} <span className="font-medium text-soluk">({sayilar[k]})</span>
          </button>
        ))}
      </div>

      <section className="card overflow-visible">
        <div className="flex flex-wrap items-center gap-2.5 border-b border-cizgi px-4 py-3.5">
          <div className="relative max-w-[360px] flex-[1_1_260px]">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-soluk" aria-hidden="true" />
            <input className="inp pl-9" aria-label={cevir("Partner adaylarında ara")} placeholder={cevir("İşletme, yetkili, şehir, kaynak veya telefon")} value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <label htmlFor="pa-tur" className="sr-only-tr">
            {cevir("İşletme türü")}
          </label>
          <select id="pa-tur" className="inp w-auto min-w-[190px]" value={tur} onChange={(e) => setTur(e.target.value)}>
            <option value="">{cevir("Tüm işletme türleri")}</option>
            {Object.entries(PARTNER_ISLETME_TURU).map(([k, a]) => (
              <option key={k} value={k}>
                {cevir(a)}
              </option>
            ))}
          </select>
        </div>

        {gorunen.length === 0 ? (
          <BosDurum
            baslik={adaylar.length === 0 ? "Henüz partner başvurusu yok" : "Bu görünümde aday yok"}
            aciklama={adaylar.length === 0 ? "Broşür QR kodunu indirip dağıttığınızda üye olan işletmeler burada görünür." : "Başka bir sekme veya arama deneyin."}
          />
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="tb">
                <thead>
                  <tr>
                    <th>{cevir("İşletme")}</th>
                    <th>{cevir("Yetkili")}</th>
                    <th>{cevir("Konum")}</th>
                    <th>{cevir("Kaynak")}</th>
                    <th>{cevir("Aşama")}</th>
                    <th>{cevir("Sorumlu")}</th>
                    <th>{cevir("Başvuru")}</th>
                    <th>
                      <span className="sr-only-tr">{cevir("İşlemler")}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {gorunen.map((a) => (
                    <tr key={a.id} className="cursor-pointer" onClick={() => setSeciliId(a.id)}>
                      <td>
                        <button type="button" className="text-left text-metin" onClick={() => setSeciliId(a.id)}>
                          <span className="block font-semibold">{cevir(a.isletme_adi)}</span>
                          <span className="block text-xs text-soluk">
                            {cevir(partnerIsletmeTuru(a.isletme_turu))} · {cevir(partnerAdayNo(a.aday_no))}
                          </span>
                        </button>
                      </td>
                      <td>
                        <span className="block">{cevir(a.ad_soyad)}</span>
                        <span className="block text-xs tabular-nums text-soluk">{cevir(telefonBicim(a.telefon))}</span>
                      </td>
                      <td>{cevir(konum(a))}</td>
                      <td className="text-xs">{cevir(a.kaynak ?? "—")}</td>
                      <td>
                        <span className={`tag ${PARTNER_ASAMA[a.asama]?.[1] ?? "t-gray"}`}>{cevir(PARTNER_ASAMA[a.asama]?.[0] ?? a.asama)}</span>
                      </td>
                      <td>{cevir(a.sorumlu_adi ?? "—")}</td>
                      <td className="whitespace-nowrap text-xs text-soluk">{cevir(tarih(a.created_at))}</td>
                      <td className="w-28 text-right" onClick={(e) => e.stopPropagation()}>
                        {sahiplenebilir(a) && (
                          <button className="btn btn-s btn-sm" type="button" disabled={bekliyor} onClick={() => sahiplen(a)}>
                            <UserPlus />
                            {cevir("Sahiplen")}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="m-0 flex list-none flex-col gap-2.5 p-3 md:hidden">
              {gorunen.map((a) => (
                <li key={a.id}>
                  <button type="button" onClick={() => setSeciliId(a.id)} className="block w-full rounded-[14px] border border-cizgi bg-white p-3.5 text-left text-metin">
                    <span className="flex items-start justify-between gap-2">
                      <span>
                        <span className="block text-[15px] font-bold">{cevir(a.isletme_adi)}</span>
                        <span className="block text-[13px] text-soluk">
                          {cevir(partnerIsletmeTuru(a.isletme_turu))} · {cevir(konum(a))}
                        </span>
                      </span>
                      <span className={`tag ${PARTNER_ASAMA[a.asama]?.[1] ?? "t-gray"}`}>{cevir(PARTNER_ASAMA[a.asama]?.[0] ?? a.asama)}</span>
                    </span>
                    <span className="mt-2.5 flex justify-between gap-2 text-xs text-soluk">
                      <span>{cevir(a.sorumlu_adi ?? "Havuzda")}</span>
                      <span>{cevir(tarih(a.created_at))}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="px-4 py-3 text-[13px] text-soluk">{cevir("{0} aday gösteriliyor", gorunen.length)}</div>
          </>
        )}
      </section>

      <Pencere
        acik={qrAcik}
        kapat={() => setQrAcik(false)}
        genislik={640}
        baslik="Broşür QR kodu"
        altKisim={
          <button className="btn btn-s" type="button" onClick={() => setQrAcik(false)}>
            {cevir("Kapat")}
          </button>
        }
      >
        <BrosurQrKodu klinikKodu={klinikKodu} />
      </Pencere>

      {secili && (
        <AdayDetayi
          key={secili.id}
          a={secili}
          yonetici={yonetici}
          benimId={benimId}
          personel={personel}
          kapat={() => {
            setSeciliId(null);
            if (acikAday) router.replace("/partner-adaylari", { scroll: false });
          }}
          sahiplen={() => sahiplen(secili)}
          donustur={() => setDonusturulecek(secili)}
          bilgi={bilgi.goster}
        />
      )}

      {donusturulecek && (
        <YeniOrtakCekmecesi
          key={`donustur-${donusturulecek.id}`}
          acik
          kapat={() => setDonusturulecek(null)}
          bugun={bugun}
          adayId={donusturulecek.id}
          onDegerler={{
            isletme: donusturulecek.isletme_adi,
            yetkili: donusturulecek.ad_soyad,
            telefon: donusturulecek.telefon,
            ulke: donusturulecek.ulke,
            sehir: donusturulecek.sehir ?? "",
          }}
          bitti={(m, baglanti) => {
            setSeciliId(null);
            bilgi.goster(m);
            if (baglanti) setDavet(baglanti);
          }}
        />
      )}
      <DavetBaglantisi baglanti={davet} kapat={() => setDavet(null)} />
      {bilgi.bilesen}
    </>
  );
}

/** Aday ayrıntısı: bilgiler, aşama, atama, notlar ve geçmiş. */
function AdayDetayi({
  a,
  yonetici,
  benimId,
  personel,
  kapat,
  sahiplen,
  donustur,
  bilgi,
}: {
  a: PartnerAdayi;
  yonetici: boolean;
  benimId: string;
  personel: { id: string; ad_soyad: string }[];
  kapat: () => void;
  sahiplen: () => void;
  donustur: () => void;
  bilgi: (m: string) => void;
}) {
  const router = useRouter();
  const [gecmis, setGecmis] = useState<PartnerGecmisi[] | null>(null);
  const [asama, setAsama] = useState(a.asama);
  const [neden, setNeden] = useState("");
  const [not, setNot] = useState("");
  const [hata, setHata] = useState("");
  const [bekliyor, baslat] = useTransition();
  const acik = ACIK_ASAMALAR.includes(a.asama);
  const yetkili = yonetici || a.sorumlu_id === benimId;
  const donustu = a.asama === "donustu";

  useEffect(() => {
    let iptal = false;
    void partnerAdayGecmisi(a.id).then((g) => !iptal && setGecmis(g));
    return () => {
      iptal = true;
    };
  }, [a.id, a.asama, a.sorumlu_id]);

  const tazele = (mesaj: string) => {
    router.refresh();
    void partnerAdayGecmisi(a.id).then(setGecmis);
    bilgi(mesaj);
  };

  const asamaKaydet = () =>
    baslat(async () => {
      setHata("");
      const r = await partnerAdayAsama(a.id, asama, neden);
      if ("hata" in r) return setHata(r.hata);
      setNeden("");
      tazele(`Aşama "${PARTNER_ASAMA[asama][0]}" olarak güncellendi.`);
    });

  const notEkle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!not.trim()) return;
    baslat(async () => {
      setHata("");
      const r = await partnerAdayNot(a.id, not);
      if ("hata" in r) return setHata(r.hata);
      setNot("");
      tazele("Not eklendi.");
    });
  };

  const ata = (kullanici: string) =>
    baslat(async () => {
      setHata("");
      const r = await partnerAdayAta(a.id, kullanici || null);
      if ("hata" in r) return setHata(r.hata);
      tazele(kullanici ? "Aday atandı." : "Aday havuza geri bırakıldı.");
    });

  const satir = (etiket: string, deger: React.ReactNode) => (
    <div className="flex justify-between gap-4 border-b border-cizgi-acik py-2 text-sm last:border-0">
      <dt className="text-soluk">{cevir(etiket)}</dt>
      <dd className="m-0 text-right font-medium">{cevir(deger)}</dd>
    </div>
  );

  return (
    <Cekmece
      acik
      kapat={kapat}
      genislik={520}
      baslik={a.isletme_adi}
      aciklama={`${partnerIsletmeTuru(a.isletme_turu)} · ${partnerAdayNo(a.aday_no)}`}
      altKisim={
        <>
          {!a.sorumlu_id && acik && (
            <button className="btn btn-s" type="button" disabled={bekliyor} onClick={sahiplen}>
              <UserPlus />
              {cevir("Sahiplen")}
            </button>
          )}
          {yonetici && !donustu && a.asama !== "olumsuz" && (
            <button className="btn btn-p" type="button" onClick={donustur}>
              {cevir("İş Ortağına Dönüştür")}
            </button>
          )}
          {donustu && a.is_ortagi_id && (
            <Link className="btn btn-p" href={`/is-ortaklari/${a.is_ortagi_id}`}>
              {cevir("İş ortağı kaydına git")}
            </Link>
          )}
        </>
      }
    >
      <span className={`tag self-start ${PARTNER_ASAMA[a.asama]?.[1] ?? "t-gray"}`}>{cevir(PARTNER_ASAMA[a.asama]?.[0] ?? a.asama)}</span>
      <dl className="m-0">
        {satir("Yetkili", a.ad_soyad)}
        {satir(
          "Telefon",
          <a className="tabular-nums text-lacivert-900" href={`tel:${a.telefon.replace(/[^\d+]/g, "")}`}>
            {telefonBicim(a.telefon)}
          </a>,
        )}
        {satir("Konum", konum(a))}
        {satir("Kaynak", a.kaynak ?? "Genel QR")}
        {satir("Başvuru tarihi", tarihSaat(a.created_at))}
        {satir("Sorumlu", a.sorumlu_adi ?? "Havuzda")}
        {donustu && a.ortak_no ? satir("İş ortağı no", ortakNo(a.ortak_no)) : null}
        {a.asama === "olumsuz" && a.olumsuz_nedeni ? satir("Olumsuz nedeni", a.olumsuz_nedeni) : null}
      </dl>
      {a.basvuru_notu && (
        <div className="rounded-lg bg-zemin p-3 text-sm">
          <p className="m-0 mb-1 text-xs font-semibold text-soluk">{cevir("Başvurudaki not")}</p>
          <p className="m-0 whitespace-pre-wrap">{cevir(a.basvuru_notu)}</p>
        </div>
      )}

      {yonetici && !donustu && (
        <div>
          <label className="lbl" htmlFor="pa-ata">
            {cevir("Sorumlu")}
          </label>
          <select id="pa-ata" className="inp" value={a.sorumlu_id ?? ""} disabled={bekliyor} onChange={(e) => ata(e.target.value)}>
            <option value="">{cevir("Havuzda (sorumlu yok)")}</option>
            {personel.map((p) => (
              <option key={p.id} value={p.id}>
                {cevir(p.ad_soyad)}
              </option>
            ))}
          </select>
        </div>
      )}

      {yetkili && !donustu && (
        <fieldset className="m-0 flex flex-col gap-2.5 border-0 p-0">
          <legend className="bolum">{cevir("AŞAMA")}</legend>
          <div className="flex gap-2">
            <label htmlFor="pa-asama" className="sr-only-tr">
              {cevir("Aşama")}
            </label>
            <select id="pa-asama" className="inp" value={asama} onChange={(e) => setAsama(e.target.value)}>
              {SECILEBILIR_ASAMALAR.map((k) => (
                <option key={k} value={k}>
                  {cevir(PARTNER_ASAMA[k][0])}
                </option>
              ))}
            </select>
            <button className="btn btn-s" type="button" disabled={bekliyor || asama === a.asama} onClick={asamaKaydet}>
              {cevir("Kaydet")}
            </button>
          </div>
          {asama === "olumsuz" && asama !== a.asama && (
            <input className="inp" placeholder={cevir("Olumsuz nedeni (zorunlu)")} aria-label={cevir("Olumsuz nedeni")} value={neden} onChange={(e) => setNeden(e.target.value)} />
          )}
          {asama === "onay" && asama !== a.asama && !yonetici && (
            <p className="hint m-0">{cevir("Yöneticilere bildirim gider; komisyon anlaşmasıyla iş ortağı kaydını yönetici açar.")}</p>
          )}
        </fieldset>
      )}

      {yetkili && (
        <form onSubmit={notEkle} className="flex flex-col gap-2">
          <label className="lbl m-0" htmlFor="pa-not">
            {cevir("Görüşme notu")}
          </label>
          <textarea id="pa-not" className="inp" maxLength={2000} placeholder={cevir("Örn. Salı öğleden sonra ziyaret edildi, komisyon oranını sordu.")} value={not} onChange={(e) => setNot(e.target.value)} />
          <button className="btn btn-s self-end" type="submit" disabled={bekliyor || !not.trim()}>
            {cevir("Not Ekle")}
          </button>
        </form>
      )}
      {!yetkili && acik && <p className="hint m-0">{cevir("Not eklemek ve aşamayı değiştirmek için adayı sahiplenin.")}</p>}
      {hata && (
        <p role="alert" className="errm m-0">
          {cevir(hata)}
        </p>
      )}

      <section>
        <h3 className="bolum m-0 mb-2">{cevir("GEÇMİŞ")}</h3>
        {gecmis === null ? (
          <p className="m-0 text-sm text-soluk">{cevir("Yükleniyor…")}</p>
        ) : gecmis.length === 0 ? (
          <p className="m-0 text-sm text-soluk">{cevir("Henüz kayıt yok.")}</p>
        ) : (
          <ol className="m-0 flex list-none flex-col gap-3 p-0">
            {gecmis.map((g) => (
              <li key={g.id} className={`rounded-lg p-3 text-sm ${g.tur === "not" ? "border border-cizgi bg-white" : "bg-zemin"}`}>
                <p className="m-0 whitespace-pre-wrap">{cevir(g.metin)}</p>
                <p className="m-0 mt-1 text-xs text-soluk">
                  {cevir(g.kullanici ?? "Sistem")} · {cevir(tarihSaat(g.created_at))}
                </p>
              </li>
            ))}
          </ol>
        )}
      </section>
    </Cekmece>
  );
}
