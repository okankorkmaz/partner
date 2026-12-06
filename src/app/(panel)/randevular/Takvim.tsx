"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, ChevronLeft, ChevronRight, List, Plus, Stethoscope } from "lucide-react";
import { gunKodu, saat } from "@/lib/etiketler";
import { useBilgi } from "@/components/pencere";
import { cakisanlar as cakismaHesapla, type RandevuSatiri, type Secenekler } from "./ortak";
import { DoktorPenceresi, RandevuDetayi, RandevuFormu } from "./Formlar";
import { cevir } from "@/lib/i18n";

const AY_UZUN = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
const GUN_KISA = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
const GUN_UZUN = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];
const BASLA = 8;
const SATIR = 56;
const SAAT_ETIKETLERI = Array.from({ length: 11 }, (_, i) => `${String(BASLA + i).padStart(2, "0")}:00`);

const STIL: Record<string, { bg: string; c: string; bl: string; nokta: string; kisa: string }> = {
  "Ön Görüşme": { bg: "#E6EEFC", c: "#163C8C", bl: "#1E4FB8", nokta: "#1E4FB8", kisa: "ön görüşme" },
  "Doktor Muayenesi": { bg: "#F6EEDF", c: "#5A4218", bl: "#B8955A", nokta: "#B8955A", kisa: "muayene" },
  "Saç Ekimi İşlemi": { bg: "#0F1E3D", c: "#FFFFFF", bl: "#C9A86A", nokta: "#0F1E3D", kisa: "saç ekimi" },
};
const stil = (tur: string) => STIL[tur] ?? STIL["Ön Görüşme"];

const gunEkle = (gun: string, n: number) => new Date(Date.parse(`${gun}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const haftaGunu = (gun: string) => (new Date(`${gun}T12:00:00Z`).getUTCDay() + 6) % 7;
/** İstanbul saatine göre ondalık saat (10:30 → 10.5) */
const saatOndalik = (iso: string) => {
  const [h, m] = saat(iso).split(":").map(Number);
  return h + m / 60;
};
const gunAy = (g: string) => `${Number(g.slice(8))} ${cevir(AY_UZUN[Number(g.slice(5, 7)) - 1])}`;

type Gorunum = "gun" | "hafta" | "ay";

export function Takvim({
  gorunum,
  gun,
  bas,
  son,
  bugun,
  simdi,
  personel,
  satirlar,
  secenekler,
  yonetici,
  acikBaslar,
}: {
  gorunum: Gorunum;
  gun: string;
  bas: string;
  son: string;
  bugun: string;
  simdi: number;
  personel: string;
  satirlar: RandevuSatiri[];
  secenekler: Secenekler;
  yonetici: boolean;
  acikBaslar: boolean;
}) {
  const router = useRouter();
  const bilgi = useBilgi();
  const [secili, setSecili] = useState<string | null>(null);
  const [form, setForm] = useState<{ kayit: RandevuSatiri | null } | null>(acikBaslar ? { kayit: null } : null);
  const [doktorlar, setDoktorlar] = useState(false);
  const cakisma = useMemo(() => cakismaHesapla(satirlar), [satirlar]);

  const adres = (p: { g?: Gorunum; t?: string; p?: string }) => {
    const u = new URLSearchParams();
    const g = p.g ?? gorunum;
    if (g !== "hafta") u.set("g", g);
    const t = p.t ?? gun;
    if (t !== bugun) u.set("t", t);
    const pp = p.p ?? personel;
    if (pp) u.set("p", pp);
    const s = u.toString();
    return s ? `/randevular?${s}` : "/randevular";
  };
  const adim = gorunum === "gun" ? 1 : gorunum === "hafta" ? 7 : 0;
  const onceki = adim ? gunEkle(gun, -adim) : gunEkle(gun.slice(0, 8) + "01", -1).slice(0, 8) + "01";
  const sonraki = adim ? gunEkle(gun, adim) : gunEkle(gun.slice(0, 8) + "01", 32).slice(0, 8) + "01";

  const haftaSonu = gunEkle(bas, 6);
  const aralik =
    gorunum === "gun"
      ? `${gunAy(gun)} ${gun.slice(0, 4)}, ${cevir(GUN_UZUN[haftaGunu(gun)])}`
      : gorunum === "ay"
        ? `${cevir(AY_UZUN[Number(gun.slice(5, 7)) - 1])} ${gun.slice(0, 4)}`
        : bas.slice(5, 7) === haftaSonu.slice(5, 7)
          ? `${Number(bas.slice(8))}–${Number(haftaSonu.slice(8))} ${cevir(AY_UZUN[Number(bas.slice(5, 7)) - 1])} ${bas.slice(0, 4)}`
          : `${gunAy(bas)} – ${gunAy(haftaSonu)} ${haftaSonu.slice(0, 4)}`;

  const personelListesi = [
    ...secenekler.doktorlar.filter((d) => d.aktif).map((d) => ({ k: `d:${d.id}`, ad: d.ad, ust: "Doktor" })),
    ...secenekler.gorevliler.map((g) => ({ k: `u:${g.id}`, ad: g.ad, ust: "Satış" })),
  ];
  const anahtar = (r: RandevuSatiri) => (r.doktor_id ? `d:${r.doktor_id}` : `u:${r.sorumlu_id}`);

  type Sutun = { k: string; ust: string; alt: string; bugun: boolean; liste: RandevuSatiri[] };
  let sutunlar: Sutun[] = [];
  if (gorunum === "hafta") {
    sutunlar = Array.from({ length: 7 }, (_, i) => {
      const g = gunEkle(bas, i);
      return { k: g, ust: GUN_KISA[i], alt: String(Number(g.slice(8))), bugun: g === bugun, liste: satirlar.filter((r) => gunKodu(r.baslangic) === g) };
    });
  } else if (gorunum === "gun") {
    const gorunenler = personelListesi.filter((p) => !personel || p.k === personel);
    const ekstra = [...new Set(satirlar.map(anahtar))].filter((k) => !gorunenler.some((p) => p.k === k));
    sutunlar = [
      ...gorunenler.map((p) => ({ k: p.k, ust: p.ust, alt: p.ad, bugun: gun === bugun, liste: satirlar.filter((r) => anahtar(r) === p.k) })),
      ...ekstra.map((k) => {
        const r = satirlar.find((x) => anahtar(x) === k)!;
        return { k, ust: r.doktor_id ? "Doktor" : "Satış", alt: r.gorevli_adi ?? "—", bugun: gun === bugun, liste: satirlar.filter((x) => anahtar(x) === k) };
      }),
    ];
  }

  const yerlestir = (liste: RandevuSatiri[]) =>
    liste.map((x) => {
      const ayni = liste.filter((y) => y !== x && y.baslangic < x.bitis && x.baslangic < y.bitis);
      const serit = ayni.filter((y) => y.baslangic < x.baslangic || (y.baslangic === x.baslangic && y.id < x.id)).length;
      const seritler = ayni.length + 1;
      const s = Math.max(saatOndalik(x.baslangic), BASLA);
      const sure = Math.max((Date.parse(x.bitis) - Date.parse(x.baslangic)) / 3600000, 0.25);
      return { x, top: (s - BASLA) * SATIR + 2, h: Math.max(Math.min(sure, BASLA + 11 - s) * SATIR - 4, 34), left: (serit * 100) / seritler, w: 100 / seritler };
    });

  const simdiSaat = saatOndalik(new Date(simdi).toISOString());
  const simdiTop = simdiSaat >= BASLA && simdiSaat <= BASLA + 11 ? (simdiSaat - BASLA) * SATIR : null;

  const ilkCakisma = satirlar.find((r) => cakisma.has(r.id));
  const cakismaSayisi = [...cakisma.keys()].length ? Math.ceil([...cakisma.values()].reduce((t, v) => t + v.length, 0) / 2) : 0;
  const secilenKayit = satirlar.find((r) => r.id === secili) ?? null;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="h-baslik m-0 mb-1.5 text-2xl font-extrabold leading-tight sm:text-[28px]">{cevir("Randevular")}</h1>
          <p className="m-0 text-sm text-soluk">{cevir("Ön görüşme, doktor muayenesi ve saç ekimi işlemi takvimi.")}</p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          {yonetici && (
            <button className="btn btn-s" type="button" onClick={() => setDoktorlar(true)}>
              <Stethoscope />
              {cevir("Doktorlar")}
            </button>
          )}
          <Link className="btn btn-s" href="/randevular/liste">
            <List />
            {cevir("Liste Görünümü")}
          </Link>
          <button className="btn btn-p" type="button" onClick={() => setForm({ kayit: null })}>
            <Plus />
            {cevir("Yeni Randevu")}
          </button>
        </div>
      </div>

      {ilkCakisma && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-[#F2C4BF] bg-[#FBE7E5] px-4 py-3 text-sm text-[#7A1C14]">
          <AlertTriangle className="h-[18px] w-[18px]" />
          <span className="flex-1">
            <strong>{cevir("{0} çakışma:", cakismaSayisi)}</strong> {cevir(ilkCakisma.gorevli_adi ?? ilkCakisma.yer)}, {cevir(gunAy(gunKodu(ilkCakisma.baslangic)))} {cevir(saat(ilkCakisma.baslangic))}{cevir(" civarında aynı doktor veya oda için birden fazla randevu var.")}
          </span>
          <button className="btn btn-s btn-sm" type="button" onClick={() => setSecili(ilkCakisma.id)}>
            {cevir("İncele")}
          </button>
        </div>
      )}

      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-cizgi px-4 py-3.5">
          <div className="flex gap-1">
            <Link className="btn btn-s btn-sm btn-ikon" href={adres({ t: onceki })} aria-label="Önceki">
              <ChevronLeft />
            </Link>
            <Link className="btn btn-s btn-sm" href={adres({ t: bugun })}>
              {cevir("Bugün")}
            </Link>
            <Link className="btn btn-s btn-sm btn-ikon" href={adres({ t: sonraki })} aria-label="Sonraki">
              <ChevronRight />
            </Link>
          </div>
          <h2 className="h-baslik m-0 text-lg font-bold">{cevir(aralik)}</h2>
          <span className="flex-1" />
          <label htmlFor="tk-p" className="sr-only-tr">
            {cevir("Doktor veya görevli")}
          </label>
          <select id="tk-p" className="inp w-auto min-w-[200px]" value={personel} onChange={(e) => router.push(adres({ p: e.target.value }))}>
            <option value="">{cevir("Tüm doktor ve görevliler")}</option>
            {personelListesi.map((p) => (
              <option key={p.k} value={p.k}>
                {cevir(p.ad)}
              </option>
            ))}
          </select>
          <div role="group" aria-label={cevir("Takvim görünümü")} className="flex max-w-full overflow-x-auto rounded-[10px] border border-girdi bg-white">
            {(
              [
                ["gun", "Gün"],
                ["hafta", "Hafta"],
                ["ay", "Ay"],
              ] as const
            ).map(([k, a]) => (
              <Link
                key={k}
                href={adres({ g: k })}
                aria-pressed={gorunum === k}
                className={`flex h-9 items-center px-3.5 text-[13px] font-semibold no-underline ${gorunum === k ? "bg-lacivert-900 text-white hover:text-white" : "bg-white text-lacivert-600"}`}
              >
                {cevir(a)}
              </Link>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap gap-[18px] border-b border-[#EEF0F4] px-4 py-2.5 text-xs text-ikincil">
          {Object.entries(STIL).map(([ad, s]) => (
            <span key={ad} className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-[3px]" style={{ background: s.bg, borderLeft: `3px solid ${s.bl}` }} />
              {cevir(ad)}
            </span>
          ))}
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-[3px] border-2 border-hata" />
            {cevir("Çakışma")}
          </span>
        </div>

        {gorunum !== "ay" ? (
          <div className="overflow-x-auto">
            <div style={{ minWidth: gorunum === "hafta" ? 900 : Math.max(600, sutunlar.length * 170) }}>
              <div className="grid border-b border-cizgi" style={{ gridTemplateColumns: `56px repeat(${Math.max(sutunlar.length, 1)}, minmax(0,1fr))` }}>
                <span />
                {sutunlar.map((c) => {
                  const vurgu = gorunum === "hafta" && c.bugun;
                  return (
                    <div key={c.k} className="border-l border-[#EEF0F4] px-2 py-2.5 text-center" style={{ background: vurgu ? "#0F1E3D" : "#fff" }}>
                      <span className="block text-xs font-semibold text-soluk">{cevir(c.ust)}</span>
                      <span className={`block font-bold ${gorunum === "hafta" ? "text-base" : "truncate text-sm"}`} style={{ color: vurgu ? "#C9A86A" : "#0F1E3D" }}>
                        {cevir(c.alt)}
                      </span>
                    </div>
                  );
                })}
              </div>
              {sutunlar.length === 0 ? (
                <p className="m-0 px-6 py-10 text-center text-sm text-soluk">{cevir("Bu gün için listelenecek doktor veya görevli yok.")}</p>
              ) : (
                <div className="grid" style={{ gridTemplateColumns: `56px repeat(${sutunlar.length}, minmax(0,1fr))` }}>
                  <div>
                    {SAAT_ETIKETLERI.map((h) => (
                      <div key={h} className="h-14 border-t border-[#EEF0F4] pr-2 pt-1 text-right text-[11px] font-medium text-soluk">
                        {cevir(h)}
                      </div>
                    ))}
                  </div>
                  {sutunlar.map((c, i) => (
                    <div
                      key={c.k}
                      className="relative border-l border-[#EEF0F4]"
                      style={{
                        height: SATIR * 11,
                        backgroundColor: c.bugun ? "#FFFDF8" : gorunum === "hafta" && i === 6 ? "#FAFBFC" : "#fff",
                        backgroundImage: `repeating-linear-gradient(to bottom,#EEF0F4 0,#EEF0F4 1px,transparent 1px,transparent ${SATIR}px)`,
                      }}
                    >
                      {yerlestir(c.liste).map(({ x, top, h, left, w }) => {
                        const s = stil(x.tur);
                        const cf = cakisma.has(x.id);
                        return (
                          <button
                            key={x.id}
                            type="button"
                            onClick={() => setSecili(x.id)}
                            aria-label={cevir(`${x.ad_soyad}, ${x.tur}, ${saat(x.baslangic)}${cf ? ", çakışma" : ""}`)}
                            className="absolute flex cursor-pointer flex-col overflow-hidden rounded-lg px-2 py-1 text-left"
                            style={{
                              top,
                              height: h,
                              left: `calc(${left}% + 3px)`,
                              width: `calc(${w}% - 6px)`,
                              background: s.bg,
                              color: s.c,
                              border: cf ? "2px solid #B42318" : 0,
                              borderLeft: `3px solid ${cf ? "#B42318" : s.bl}`,
                              opacity: x.durum === "tamamlandi" ? 0.75 : 1,
                            }}
                          >
                            <span className="flex items-center gap-1 text-[11px] font-bold">
                              {cevir(saat(x.baslangic))}–{cevir(saat(x.bitis))}
                              {cf && <span className="text-hata">{cevir("· Çakışma")}</span>}
                            </span>
                            <span className="text-xs font-semibold leading-tight">{cevir(x.ad_soyad)}</span>
                            {gorunum === "hafta" && <span className="text-[11px] leading-tight opacity-85">{cevir(x.gorevli_adi)}</span>}
                          </button>
                        );
                      })}
                      {c.bugun && simdiTop != null && (
                        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 border-t-2 border-hata" style={{ top: simdiTop }}>
                          <span className="absolute -left-[5px] -top-1.5 h-2.5 w-2.5 rounded-full bg-hata" />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-7">
            {GUN_KISA.map((d) => (
              <div key={d} className="border-b border-cizgi p-2.5 text-center text-xs font-semibold text-soluk">
                {cevir(d)}
              </div>
            ))}
            {Array.from({ length: Math.round((Date.parse(`${son}T12:00:00Z`) - Date.parse(`${bas}T12:00:00Z`)) / 86400000) }, (_, i) => {
              const g = gunEkle(bas, i);
              const ayIci = g.slice(0, 7) === gun.slice(0, 7);
              const liste = satirlar.filter((r) => gunKodu(r.baslangic) === g);
              const sayim = Object.keys(STIL).map((t) => [t, liste.filter((r) => r.tur === t).length] as const);
              return (
                <Link
                  key={g}
                  href={adres({ g: "gun", t: g })}
                  className="flex min-h-[104px] flex-col gap-1.5 border-b border-r border-[#EEF0F4] p-2 text-left no-underline"
                  style={{ background: ayIci ? (g === bugun ? "#FFFDF8" : "#fff") : "#F8F9FB" }}
                >
                  <span
                    className="self-start text-[13px] font-bold"
                    style={g === bugun ? { background: "#0F1E3D", color: "#C9A86A", borderRadius: 999, padding: "2px 8px" } : { color: ayIci ? "#0F1E3D" : "#8A93A6" }}
                  >
                    {Number(g.slice(8))}
                  </span>
                  <span className="flex flex-col gap-[3px] text-[11px] text-lacivert-600">
                    {sayim
                      .filter(([, n]) => n)
                      .map(([t, n]) => (
                        <span key={t} className="flex items-center gap-[5px]">
                          <span className="h-[7px] w-[7px] rounded-full" style={{ background: stil(t).nokta }} />
                          {n} {cevir(stil(t).kisa)}
                        </span>
                      ))}
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {secilenKayit && (
        <RandevuDetayi
          key={secilenKayit.id}
          r={secilenKayit}
          cakisanlar={cakisma.get(secilenKayit.id) ?? []}
          kapat={() => setSecili(null)}
          duzenle={() => {
            setSecili(null);
            setForm({ kayit: secilenKayit });
          }}
          bitti={bilgi.goster}
        />
      )}
      {form && (
        <RandevuFormu
          kayit={form.kayit}
          varsayilanGun={gun < bugun ? bugun : gun}
          secenekler={secenekler}
          kapat={() => setForm(null)}
          bitti={bilgi.goster}
        />
      )}
      {doktorlar && <DoktorPenceresi doktorlar={secenekler.doktorlar} kapat={() => setDoktorlar(false)} />}
      {bilgi.bilesen}
    </>
  );
}
