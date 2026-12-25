"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { ArrowLeft, ArrowRight, Camera, Sparkles, TriangleAlert, X } from "lucide-react";
import { BasariSimgesi } from "@/components/kimlik/KimlikKart";
import { basvuruGonder } from "@/lib/eylemler/basvuru";
import { aiGorselOlustur } from "@/lib/eylemler/aiGorsel";
import { FOTO_KOVASI, FOTO_TURLERI } from "@/lib/etiketler";
import {
  AI_GORSEL_YOLU,
  AI_KAYNAK_FOTO,
  AI_KATEGORILERI,
  AI_UYARISI,
  DETAY_ETIKETI,
  KATEGORI_AFIS,
  KATEGORI_FOTOLARI,
  SECENEKLER,
  type Kategori,
  GOGUS_GRUBU,
  GOGUS_SECIMLERI,
} from "@/lib/estetik";
import { supabaseTarayici } from "@/lib/supabase/tarayici";
import { aktifDil, cevir, resmiMetinTurkce } from "@/lib/i18n";
import { Secenek, kucult, saatDilimi } from "./BasvuruFormu";

const ZAMANLAR: [string, string][] = [
  ["hemen", "En kısa sürede"],
  ["uc_ay", "3 ay içinde"],
  ["on_iki_ay", "12 ay içinde"],
  ["bilgi", "Sadece bilgi almak istiyorum"],
];

type AdimAdi = "islem" | "profil" | "secim" | "tedavi" | "sayi" | "olcu" | "saglik" | "foto" | "ai" | "zaman" | "iletisim";
const ADIM_BASLIGI: Record<AdimAdi, string> = {
  islem: "İşlem",
  profil: "Burun profili",
  secim: "Amacınız ve beklentiniz",
  tedavi: "Tedavi",
  sayi: "Diş sayısı",
  olcu: "Boy ve kilo",
  saglik: "Sağlık durumu",
  foto: "Fotoğraflar",
  ai: "Temsili görsel",
  zaman: "Zamanlama",
  iletisim: "İletişim",
};

function adimlar(k: Kategori, ai: boolean): AdimAdi[] {
  switch (k) {
    case "burun":
      return ["islem", "profil", "foto", ...(ai ? (["ai"] as AdimAdi[]) : []), "zaman", "iletisim"];
    case "gogus":
      return ["secim", "foto", "zaman", "iletisim"];
    case "dis":
      return ["tedavi", "sayi", "foto", "zaman", "iletisim"];
    default:
      return ["olcu", "islem", "saglik", "zaman", "iletisim"];
  }
}

/** Dosyayı data URL'ye çevirir (AI isteği için küçültülmüş JPEG). */
function dataUrl(b: Blob): Promise<string> {
  return new Promise((coz, ret) => {
    const r = new FileReader();
    r.onload = () => coz(String(r.result));
    r.onerror = () => ret(r.error);
    r.readAsDataURL(b);
  });
}

/** AI görselinin altına görünür "AI · temsili" bandı ekler (AB AI Yasası md. 50 şeffaflık). */
async function damgala(kaynak: string, metin: string): Promise<{ url: string; blob: Blob }> {
  const img = new Image();
  img.src = kaynak;
  await img.decode();
  const c = document.createElement("canvas");
  const bant = Math.max(28, Math.round(img.naturalHeight * 0.06));
  c.width = img.naturalWidth;
  c.height = img.naturalHeight + bant;
  const x = c.getContext("2d")!;
  x.drawImage(img, 0, 0);
  x.fillStyle = "#0F1E3D";
  x.fillRect(0, img.naturalHeight, c.width, bant);
  x.fillStyle = "#FFFFFF";
  x.font = `600 ${Math.round(bant * 0.42)}px system-ui, sans-serif`;
  x.textBaseline = "middle";
  x.fillText(metin, Math.round(bant * 0.4), img.naturalHeight + bant / 2, c.width - bant * 0.8);
  const blob = await new Promise<Blob>((coz) => c.toBlob((b) => coz(b!), "image/jpeg", 0.88));
  return { url: URL.createObjectURL(blob), blob };
}

export function EstetikFormu({ kod, ortak, kategori, ai, geri }: { kod: string; ortak: string; kategori: Kategori; ai: boolean; geri?: () => void }) {
  const aiAcik = ai && AI_KATEGORILERI.includes(kategori);
  const liste = useMemo(() => adimlar(kategori, aiAcik), [kategori, aiAcik]);
  const [adim, setAdim] = useState(0);
  const [d, setD] = useState<Record<string, string>>({});
  const [hastaliklar, setHastaliklar] = useState<string[]>([]);
  const [cinsiyet, setCinsiyet] = useState<"" | "kadin" | "erkek">("");
  const [f, setF] = useState({ zaman: "", ad_soyad: "", telefon: "", not: "", web_sitesi: "" });
  const [fotolar, setFotolar] = useState<Partial<Record<string, File>>>({});
  const [fotoHata, setFotoHata] = useState("");
  const [onay, setOnay] = useState({ kvkk: false, saglik: false, yas: false, ai: false });
  const resmiMetinDili = resmiMetinTurkce(aktifDil()) ? "tr" : undefined;
  const [metinAcik, setMetinAcik] = useState(false);
  const [aiGorsel, setAiGorsel] = useState<{ url: string; blob: Blob } | null>(null);
  const [aiHata, setAiHata] = useState("");
  const [aiBekliyor, aiBaslat] = useTransition();
  const acilis = useRef(0);
  const [denendi, setDenendi] = useState(false);
  const [hata, setHata] = useState("");
  const [bitti, setBitti] = useState<"" | "tamam" | "fotosuz">("");
  const [bekliyor, baslat] = useTransition();
  const ad = liste[adim];
  const fotoAcilari = KATEGORI_FOTOLARI[kategori];

  useEffect(() => {
    acilis.current = Date.now();
  }, []);
  const onizleme = useMemo(() => {
    const u: Record<string, string> = {};
    for (const [a, x] of Object.entries(fotolar)) if (x) u[a] = URL.createObjectURL(x);
    return u;
  }, [fotolar]);
  useEffect(() => () => Object.values(onizleme).forEach((x) => URL.revokeObjectURL(x)), [onizleme]);
  useEffect(
    () => () => {
      if (aiGorsel) URL.revokeObjectURL(aiGorsel.url);
    },
    [aiGorsel],
  );

  const ileri = () => setAdim((a) => Math.min(a + 1, liste.length - 1));
  const sec = (alan: string, deger: string, sonraki = true) => {
    setD((o) => ({ ...o, [alan]: deger }));
    if (alan === "profil") setAiGorsel(null);
    if (sonraki) ileri();
  };

  // Obezite ölçüleri
  const boy = Number(d.boy_cm);
  const kilo = Number(d.kilo_kg);
  const olcuGecerli = boy >= 120 && boy <= 230 && kilo >= 35 && kilo <= 350;
  const vki = olcuGecerli ? Math.round((kilo / (boy / 100) ** 2) * 10) / 10 : null;

  const rakam = f.telefon.replace(/\D/g, "");
  const e = { ad: f.ad_soyad.trim().length < 3, tel: rakam.length < 10 || rakam.length > 15, kvkk: !onay.kvkk, saglik: !onay.saglik, yas: !onay.yas };

  const aiUret = () => {
    const kaynak = fotolar[AI_KAYNAK_FOTO[kategori] ?? ""];
    if (!kaynak) return setAiHata("Önce yan profil fotoğrafınızı ekleyin.");
    if (!onay.ai) return setAiHata("Devam etmek için fotoğrafınızın AI servisine gönderilmesine onay verin.");
    setAiHata("");
    aiBaslat(async () => {
      const kucuk = await kucult(kaynak, 1024);
      const r = await aiGorselOlustur({ kod, kategori, profil: d.profil ?? "", foto: await dataUrl(kucuk), riza: onay.ai });
      if ("hata" in r) return setAiHata(r.hata);
      setAiGorsel(await damgala(r.gorsel, cevir("AI ile üretilmiş temsili görsel · Sonuç garantisi değildir")));
    });
  };

  const gonder = (ev: React.FormEvent) => {
    ev.preventDefault();
    if (e.ad || e.tel || e.kvkk || e.saglik || e.yas) return setDenendi(true);
    setHata("");
    baslat(async () => {
      const detay: Record<string, unknown> = { ...d };
      if (kategori === "obezite") detay.hastaliklar = hastaliklar;
      if (kategori !== "gogus") {
        delete detay.sekil;
        delete detay.boyut;
      }
      const rizalar = ["saglik_verisi", "yurt_disi_aktarim", "yas_18", ...(aiGorsel && onay.ai ? ["ai_isleme"] : [])];
      const r = await basvuruGonder({
        kod,
        kategori,
        detay,
        rizalar,
        ai_gorsel: !!aiGorsel,
        saat_dilimi: saatDilimi(),
        ad_soyad: f.ad_soyad,
        telefon: f.telefon,
        not: f.not,
        zaman: f.zaman,
        talep: "",
        cinsiyet: kategori === "burun" ? cinsiyet : "",
        derece: "",
        sure: "",
        kvkk: onay.kvkk,
        web_sitesi: f.web_sitesi,
        acilis: acilis.current,
        fotolar: [...Object.keys(fotolar).filter((a) => fotolar[a]), ...(aiGorsel ? [AI_GORSEL_YOLU] : [])],
      });
      if ("hata" in r) return setHata(r.hata);
      let eksik = false;
      if (r.yuklemeler?.length) {
        const depo = supabaseTarayici().storage.from(FOTO_KOVASI);
        const sonuc = await Promise.all(
          r.yuklemeler.map(async (y) => {
            const veri = y.aci === AI_GORSEL_YOLU ? aiGorsel?.blob : fotolar[y.aci] ? await kucult(fotolar[y.aci]!) : null;
            if (!veri) return true;
            const { error } = await depo.uploadToSignedUrl(y.yol, y.token, veri, { contentType: veri.type || "image/jpeg", upsert: true });
            return !error;
          }),
        );
        eksik = sonuc.some((x) => !x);
      }
      setBitti(eksik ? "fotosuz" : "tamam");
    });
  };

  if (bitti) {
    return (
      <div className="py-4 text-center" role="status">
        <BasariSimgesi />
        <h1 className="h-baslik m-0 mb-2 text-2xl font-extrabold">{cevir("Teşekkürler, başvurunuz alındı")}</h1>
        <p className="m-0 text-sm leading-relaxed text-soluk">
          {cevir("Uzman ekibimiz en kısa sürede ")}<strong className="text-metin">{cevir(f.telefon.trim())}</strong>{cevir(" numarasından sizinle iletişime geçecek.")}
        </p>
        {bitti === "fotosuz" && <p className="m-0 mt-3 text-xs text-soluk">{cevir("Fotoğraflarınızın bir kısmı yüklenemedi. Görüşme sırasında ekibimiz sizden tekrar isteyebilir.")}</p>}
      </div>
    );
  }

  const baslik = (b: string, a?: string) => (
    <div className="mb-4">
      <h2 className="h-baslik m-0 text-xl font-extrabold leading-tight">{cevir(b)}</h2>
      {a && <p className="m-0 mt-1 text-sm text-soluk">{cevir(a)}</p>}
    </div>
  );
  const liste1 = (alan: string, secenekler: readonly string[], otomatik = true) => (
    <div className="flex flex-col gap-2.5">
      {secenekler.map((k) => (
        <Secenek key={k} secili={d[alan] === k} onClick={() => sec(alan, k, otomatik)} className="px-4 py-3.5 text-left">
          <span className="text-sm font-semibold">{cevir(DETAY_ETIKETI[alan][k])}</span>
        </Secenek>
      ))}
    </div>
  );
  const devam = (etiket = "Devam", kapali = false) => (
    <button className="btn btn-p mt-4 w-full justify-center" type="button" disabled={kapali} onClick={ileri}>
      {cevir(etiket)}
      <ArrowRight />
    </button>
  );
  const evetHayir = (alan: string, soru: string) => (
    <div className="mt-4">
      <p className="lbl m-0 mb-1.5">{cevir(soru)}</p>
      <div className="grid grid-cols-2 gap-2">
        {["evet", "hayir"].map((k) => (
          <Secenek key={k} secili={d[alan] === k} onClick={() => sec(alan, k, false)} className="px-7 py-2.5 text-center">
            <span className="text-sm font-semibold">{cevir(k === "evet" ? "Evet" : "Hayır")}</span>
          </Secenek>
        ))}
      </div>
    </div>
  );

  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="m-0 mb-1 text-xs font-semibold uppercase tracking-wide text-altin-metin">{cevir("{0} · {1} iş birliğiyle", cevir(KATEGORI_AFIS[kategori]), ortak)}</p>
        <div className="flex items-center justify-between gap-3 text-xs text-soluk">
          <span>{cevir("Adım {0} / {1} · {2}", adim + 1, liste.length, cevir(ADIM_BASLIGI[ad]))}</span>
          {(adim > 0 || geri) && (
            <button type="button" className="inline-flex items-center gap-1 font-semibold text-lacivert-900" onClick={() => (adim > 0 ? setAdim(adim - 1) : geri?.())}>
              <ArrowLeft className="h-3.5 w-3.5" />
              {cevir(" Geri")}
            </button>
          )}
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-cizgi-acik" role="progressbar" aria-valuemin={1} aria-valuemax={liste.length} aria-valuenow={adim + 1} aria-label={cevir("Form ilerlemesi")}>
          <div className="h-full rounded-full bg-altin-500 transition-all" style={{ width: `${((adim + 1) / liste.length) * 100}%` }} />
        </div>
      </div>

      {ad === "islem" && kategori === "burun" && (
        <section>
          {baslik("Hangi amaçla burun estetiği düşünüyorsunuz?")}
          {liste1("islem", SECENEKLER.burunIslem, false)}
          {evetHayir("nefes_sorunu", "Burnunuzdan nefes almakta zorlanıyor musunuz?")}
          {devam("Devam", !d.islem)}
        </section>
      )}
      {ad === "islem" && kategori === "obezite" && (
        <section>
          {baslik("Hangi işlemi düşünüyorsunuz?", "Emin değilseniz doktorumuz size en uygun yöntemi önerecektir.")}
          {liste1("islem", SECENEKLER.obeziteIslem, false)}
          {evetHayir("onceki_ameliyat", "Daha önce obezite ameliyatı oldunuz mu?")}
          {devam("Devam", !d.islem)}
        </section>
      )}

      {ad === "profil" && (
        <section>
          {baslik("Hangi burun profilini beğeniyorsunuz?", "Size en yakın görünen modeli seçin. Doktorunuz yüz oranlarınıza en uygun sonucu muayenede değerlendirir.")}
          <p className="m-0 mb-2 text-sm font-semibold text-lacivert-900">{cevir("Cinsiyetiniz nedir?")}</p>
          <div className="mb-4 grid grid-cols-2 gap-2.5">
            {(
              [
                ["kadin", "Kadın"],
                ["erkek", "Erkek"],
              ] as const
            ).map(([k, etiket]) => (
              <Secenek key={k} secili={cinsiyet === k} onClick={() => setCinsiyet(k)} className="px-4 py-3 text-center font-semibold">
                {cevir(etiket)}
              </Secenek>
            ))}
          </div>
          {cinsiyet && (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {SECENEKLER.burunProfil.map((p) => (
                <Secenek key={p} secili={d.profil === p} onClick={() => sec("profil", p, false)} className="flex flex-col items-stretch gap-1.5 p-2 pb-2.5">
                  <span className="block aspect-[416/356] w-full overflow-hidden rounded-lg bg-[#F3F1EE]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/burun/${cinsiyet}-${p}.webp`} alt="" loading="lazy" className="h-full w-full object-cover" />
                  </span>
                  <span className="text-center text-sm font-semibold">{cevir(DETAY_ETIKETI.profil[p])}</span>
                </Secenek>
              ))}
            </div>
          )}
          {evetHayir("onceki_ameliyat", "Daha önce burun ameliyatı oldunuz mu?")}
          {devam("Devam", !d.profil || !cinsiyet)}
        </section>
      )}

      {ad === "secim" && (
        <section>
          {baslik("Hedefinize ve istediğiniz görünüme en yakın seçeneği belirleyin", "Muayenede doktorunuzla birlikte detaylandırılacaktır. Kesikli çizgi mevcut durumu temsil eder.")}
          {Object.entries(GOGUS_GRUBU).map(([grup, grupAdi]) => (
            <div key={grup} className="mb-4">
              <p className="m-0 mb-2 text-sm font-extrabold uppercase tracking-wide text-lacivert-900">{cevir(grupAdi)}</p>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {GOGUS_SECIMLERI.filter((x) => x.grup === grup).map((x) => {
                  const secili = d.islem === x.islem && d.sekil === x.sekil && d.boyut === x.boyut;
                  return (
                    <Secenek
                      key={x.baslik}
                      secili={secili}
                      onClick={() => setD((o) => ({ ...o, islem: x.islem, sekil: x.sekil, boyut: x.boyut }))}
                      className="flex flex-col gap-2 p-3 text-left"
                    >
                      <span className="flex items-start justify-between gap-2">
                        <span className="text-sm font-bold leading-snug">{cevir(x.baslik)}</span>
                        <span className={`shrink-0 rounded-md px-2 py-0.5 text-xs font-semibold ${secili ? "bg-lacivert-900 text-white" : "bg-zemin text-lacivert-900"}`}>
                          {cevir(secili ? "Seçildi" : "Seç")}
                        </span>
                      </span>
                      <span className="grid grid-cols-[1.45fr_1fr] gap-1.5">
                        {(
                          [
                            ["Önden görünüm", "onden"],
                            ["Yandan görünüm", "yandan"],
                          ] as const
                        ).map(([etiket, yon]) => (
                          <span key={etiket} className="flex flex-col items-center gap-0.5">
                            <span className="block h-28 w-full overflow-hidden rounded-lg bg-[#FDF8EA] sm:h-32">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={`/gogus/${yon}-${x.islem}-${x.sekil}.webp`}
                                alt=""
                                loading="lazy"
                                className="h-full w-full object-contain"
                              />
                            </span>
                            <span className="text-[11px] text-soluk">{cevir(etiket)}</span>
                          </span>
                        ))}
                      </span>
                    </Secenek>
                  );
                })}
              </div>
            </div>
          ))}
          {evetHayir("onceki_ameliyat", "Daha önce göğüs ameliyatı oldunuz mu?")}
          <p className="m-0 mt-3 text-xs text-soluk">{cevir("Görseller yalnızca tercihinizi anlatmanıza yardımcı olur. Uygun implant ve teknik muayenede belirlenir.")}</p>
          {devam("Devam", !d.islem)}
        </section>
      )}

      {ad === "tedavi" && (
        <section>
          {baslik("Hangi tedaviyle ilgileniyorsunuz?")}
          {liste1("tedavi", SECENEKLER.disTedavi)}
        </section>
      )}
      {ad === "sayi" && (
        <section>
          {baslik("Kaç diş için tedavi düşünüyorsunuz?")}
          {liste1("dis_sayisi", SECENEKLER.disSayisi)}
        </section>
      )}

      {ad === "olcu" && (
        <section>
          {baslik("Boyunuz ve kilonuz", "Vücut kitle indeksiniz uygun yöntemi belirlemede ilk ölçüttür.")}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="lbl" htmlFor="e-boy">{cevir("Boy (cm)")}</label>
              <input id="e-boy" className="inp" inputMode="numeric" maxLength={3} value={d.boy_cm ?? ""} onChange={(ev) => setD({ ...d, boy_cm: ev.target.value.replace(/\D/g, "") })} />
            </div>
            <div>
              <label className="lbl" htmlFor="e-kilo">{cevir("Kilo (kg)")}</label>
              <input id="e-kilo" className="inp" inputMode="numeric" maxLength={3} value={d.kilo_kg ?? ""} onChange={(ev) => setD({ ...d, kilo_kg: ev.target.value.replace(/\D/g, "") })} />
            </div>
          </div>
          {vki !== null && <p className="m-0 mt-3 text-sm">{cevir("Vücut kitle indeksiniz: {0}", vki.toLocaleString())}</p>}
          {devam(olcuGecerli ? "Devam" : "Bu adımı atla")}
        </section>
      )}

      {ad === "saglik" && (
        <section>
          {baslik("Aşağıdakilerden size uyan var mı?", "Birden fazla seçebilirsiniz. Bu bilgi yalnızca doktor ön değerlendirmesi için kullanılır.")}
          <div className="grid grid-cols-2 gap-2">
            {SECENEKLER.hastaliklar.map((k) => {
              const secili = hastaliklar.includes(k);
              return (
                <Secenek
                  key={k}
                  secili={secili}
                  onClick={() =>
                    setHastaliklar((h) => (k === "yok" ? (secili ? [] : ["yok"]) : secili ? h.filter((x) => x !== k) : [...h.filter((x) => x !== "yok"), k]))
                  }
                  className="px-3 py-2.5 text-left"
                >
                  <span className="text-sm font-semibold">{cevir(DETAY_ETIKETI.hastaliklar[k])}</span>
                </Secenek>
              );
            })}
          </div>
          {devam(hastaliklar.length ? "Devam" : "Bu adımı atla")}
        </section>
      )}

      {ad === "foto" && (
        <section>
          {baslik(
            "Fotoğraflarınızı ekleyin",
            "İsteğe bağlıdır. Fotoğraflar doktorumuzun daha doğru ön değerlendirme yapmasını sağlar ve yalnızca klinik ekibi tarafından görülür.",
          )}
          {kategori === "gogus" && <p className="m-0 mb-3 rounded-lg bg-zemin p-2.5 text-xs text-soluk">{cevir("Fotoğraflar şifreli ve gizli depoda saklanır, iş ortağımız dahil kimseyle paylaşılmaz. Dilerseniz fotoğrafları görüşme sırasında da iletebilirsiniz.")}</p>}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {fotoAcilari.map(([aci, adi]) => (
              <div key={aci} className="flex flex-col gap-1">
                <label htmlFor={`e-foto-${aci}`} className="relative flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 overflow-hidden rounded-xl border-2 border-dashed border-girdi bg-zemin text-silik hover:border-lacivert-700">
                  {onizleme[aci] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={onizleme[aci]} alt={cevir("{0} fotoğrafı", cevir(adi))} className="h-full w-full object-cover" />
                  ) : (
                    <>
                      <Camera className="h-6 w-6" />
                      <span className="text-xs">{cevir("Ekle")}</span>
                    </>
                  )}
                  <input
                    id={`e-foto-${aci}`}
                    type="file"
                    accept={FOTO_TURLERI.join(",")}
                    className="sr-only"
                    onChange={(ev) => {
                      const x = ev.target.files?.[0];
                      ev.target.value = "";
                      if (!x) return;
                      if (!FOTO_TURLERI.includes(x.type)) return setFotoHata("Yalnızca JPG, PNG veya WEBP fotoğraf ekleyin.");
                      if (x.size > 20 * 1024 * 1024) return setFotoHata("Fotoğraf çok büyük.");
                      setFotoHata("");
                      if (aci === AI_KAYNAK_FOTO[kategori]) setAiGorsel(null);
                      setFotolar({ ...fotolar, [aci]: x });
                    }}
                  />
                  {fotolar[aci] && (
                    <button
                      type="button"
                      aria-label={cevir("{0} fotoğrafını kaldır", cevir(adi))}
                      className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full bg-white/90 text-metin shadow"
                      onClick={(ev) => {
                        ev.preventDefault();
                        const y = { ...fotolar };
                        delete y[aci];
                        if (aci === AI_KAYNAK_FOTO[kategori]) setAiGorsel(null);
                        setFotolar(y);
                      }}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </label>
                <span className="text-center text-xs text-soluk">{cevir(adi)}</span>
              </div>
            ))}
          </div>
          {fotoHata && <p role="alert" className="errm">{cevir(fotoHata)}</p>}
          {devam(Object.values(fotolar).some(Boolean) ? "Devam" : "Fotoğrafsız devam et")}
        </section>
      )}

      {ad === "ai" && (
        <section>
          {baslik("Olası görünümü önizleyin", "İsteğe bağlıdır. Yan profil fotoğrafınız ve seçtiğiniz model ile yapay zekâ temsili bir görsel hazırlar.")}
          <div className="mb-3 flex gap-2 rounded-lg border border-altin-500/60 bg-altin-500/10 p-3 text-xs leading-relaxed">
            <TriangleAlert className="mt-0.5 h-4 w-4 flex-none text-altin-metin" />
            <span>{cevir(AI_UYARISI)}</span>
          </div>
          {!fotolar[AI_KAYNAK_FOTO[kategori] ?? ""] ? (
            <p className="m-0 text-sm text-soluk">{cevir("Önizleme için önceki adımda sol profil fotoğrafınızı ekleyin.")}</p>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2">
                <figure className="m-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={onizleme[AI_KAYNAK_FOTO[kategori]!]} alt={cevir("Mevcut fotoğrafınız")} className="aspect-[3/4] w-full rounded-lg object-cover" />
                  <figcaption className="mt-1 text-center text-xs text-soluk">{cevir("Mevcut")}</figcaption>
                </figure>
                <figure className="m-0">
                  {aiGorsel ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={aiGorsel.url} alt={cevir("AI ile üretilmiş temsili görsel")} className="aspect-[3/4] w-full rounded-lg object-cover" />
                  ) : (
                    <div className="grid aspect-[3/4] w-full place-items-center rounded-lg border-2 border-dashed border-girdi bg-zemin p-2 text-center text-xs text-soluk">
                      {cevir(aiBekliyor ? "Görsel hazırlanıyor, bu 10-30 saniye sürebilir…" : "Temsili görsel burada görünecek")}
                    </div>
                  )}
                  <figcaption className="mt-1 text-center text-xs text-soluk">{cevir("Temsili (AI)")}</figcaption>
                </figure>
              </div>
              <label className="mt-3 flex items-start gap-2.5 text-xs leading-normal">
                <input type="checkbox" checked={onay.ai} onChange={(ev) => setOnay({ ...onay, ai: ev.target.checked })} className="mt-0.5 h-[18px] w-[18px] flex-none accent-lacivert-900" />
                <span lang={resmiMetinDili}>
                  {cevir(
                    "Yan profil fotoğrafımın yalnızca bu temsili görseli üretmek için Avrupa Birliği'ndeki sunucularda çalışan yapay zekâ servisine (Black Forest Labs) gönderilmesine açık rıza veriyorum. Fotoğrafım servis tarafından model eğitimi için kullanılmaz.",
                  )}
                </span>
              </label>
              {aiHata && <p role="alert" className="errm">{cevir(aiHata)}</p>}
              <button type="button" className="btn btn-s mt-3 w-full justify-center" disabled={aiBekliyor || !d.profil} onClick={aiUret}>
                <Sparkles />
                {cevir(aiBekliyor ? "Hazırlanıyor…" : aiGorsel ? "Yeniden oluştur" : "Temsili görsel oluştur")}
              </button>
            </>
          )}
          {devam(aiGorsel ? "Devam" : "Görselsiz devam et", aiBekliyor)}
        </section>
      )}

      {ad === "zaman" && (
        <section>
          {baslik("İşlemi ne zaman düşünüyorsunuz?")}
          <div className="flex flex-col gap-2.5">
            {ZAMANLAR.map(([k, adi]) => (
              <Secenek
                key={k}
                secili={f.zaman === k}
                onClick={() => {
                  setF({ ...f, zaman: k });
                  ileri();
                }}
                className="px-4 py-3.5 text-left"
              >
                <span className="text-sm font-semibold">{cevir(adi)}</span>
              </Secenek>
            ))}
          </div>
        </section>
      )}

      {ad === "iletisim" && (
        <form onSubmit={gonder} noValidate className="flex flex-col gap-4" aria-label={cevir("İletişim bilgileri")}>
          {baslik("Size nasıl ulaşalım?", "Uzman ekibimiz sizi arayarak ücretsiz ön değerlendirme yapsın.")}
          <div>
            <label className="lbl" htmlFor="e-ad">
              {cevir("Ad soyad ")}<span className="req">*</span>
            </label>
            <input id="e-ad" className="inp" autoComplete="name" aria-invalid={denendi && e.ad} value={f.ad_soyad} onChange={(ev) => setF({ ...f, ad_soyad: ev.target.value })} />
            {denendi && e.ad && <p className="errm">{cevir("Adınızı ve soyadınızı yazın.")}</p>}
          </div>
          <div>
            <label className="lbl" htmlFor="e-tel">
              {cevir("Telefon ")}<span className="req">*</span>
            </label>
            <input id="e-tel" className="inp" type="tel" inputMode="tel" autoComplete="tel" placeholder={cevir("Ülke koduyla, ör. +44 7700 900123")} aria-invalid={denendi && e.tel} value={f.telefon} onChange={(ev) => setF({ ...f, telefon: ev.target.value })} />
            {denendi && e.tel && <p className="errm">{cevir("Geçerli bir telefon numarası yazın.")}</p>}
          </div>
          <div>
            <label className="lbl" htmlFor="e-not">
              {cevir("Not ")}<span className="font-normal text-soluk">{cevir("(isteğe bağlı)")}</span>
            </label>
            <textarea id="e-not" className="inp" maxLength={1000} placeholder={cevir("Uygun arama saati, sorularınız vb.")} value={f.not} onChange={(ev) => setF({ ...f, not: ev.target.value })} />
          </div>

          <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
            <label htmlFor="e-web">{cevir("Web sitesi")}</label>
            <input id="e-web" tabIndex={-1} autoComplete="off" value={f.web_sitesi} onChange={(ev) => setF({ ...f, web_sitesi: ev.target.value })} />
          </div>

          <div className="flex flex-col gap-2.5">
            {resmiMetinDili && <p className="m-0 mb-2 text-xs text-soluk">{cevir("Başvuru formundaki resmî aydınlatma ve rıza metinleri Türkçedir. Açıklamaya ihtiyacınız varsa kliniğe danışın.")}</p>}
            <label className="flex items-start gap-2.5 text-sm leading-normal">
              <input type="checkbox" checked={onay.kvkk} onChange={(ev) => setOnay({ ...onay, kvkk: ev.target.checked })} className="mt-0.5 h-[18px] w-[18px] flex-none accent-lacivert-900" aria-invalid={denendi && e.kvkk} />
              <span>
                {cevir("Kişisel verilerimin işlenmesine ilişkin")}{" "}
                <button type="button" className="font-semibold text-lacivert-900 underline" onClick={() => setMetinAcik(!metinAcik)} aria-expanded={metinAcik}>
                  {cevir("aydınlatma metnini")}
                </button>{" "}
                {cevir("okudum. ")}<span className="req">*</span>
              </span>
            </label>
            <label className="flex items-start gap-2.5 text-sm leading-normal">
              <input type="checkbox" checked={onay.saglik} onChange={(ev) => setOnay({ ...onay, saglik: ev.target.checked })} className="mt-0.5 h-[18px] w-[18px] flex-none accent-lacivert-900" aria-invalid={denendi && e.saglik} />
              <span lang={resmiMetinDili}>
                {cevir("Fotoğraflarım ve formdaki sağlık bilgilerimin ön değerlendirme amacıyla işlenmesine ve Avrupa Birliği'ndeki (Almanya) sunucularda saklanmasına açık rıza veriyorum. ")}
                <span className="req">*</span>
              </span>
            </label>
            <label className="flex items-start gap-2.5 text-sm leading-normal">
              <input type="checkbox" checked={onay.yas} onChange={(ev) => setOnay({ ...onay, yas: ev.target.checked })} className="mt-0.5 h-[18px] w-[18px] flex-none accent-lacivert-900" aria-invalid={denendi && e.yas} />
              <span>
                {cevir("18 yaşından büyüğüm. ")}<span className="req">*</span>
              </span>
            </label>
            {denendi && (e.kvkk || e.saglik || e.yas) && <p className="errm m-0">{cevir("Devam etmek için zorunlu onayları işaretleyin.")}</p>}
            {metinAcik && (
              <div className="rounded-lg border border-cizgi bg-zemin p-3 text-xs leading-relaxed text-soluk">
                <p className="m-0 mb-1.5 font-semibold text-metin">{cevir("KVKK ve GDPR Aydınlatma Metni")}</p>
                <div lang={resmiMetinDili}>
                  <p className="m-0 mb-1.5">
                    {cevir("6698 sayılı Kişisel Verilerin Korunması Kanunu ve AB Genel Veri Koruma Tüzüğü (GDPR) kapsamında; adınız, telefon numaranız, formdaki yanıtlarınız ve paylaştığınız fotoğraflar yalnızca sizinle iletişime geçmek, ön değerlendirme yapmak ve randevu süreçlerini yürütmek amacıyla işlenir.")}
                  </p>
                  <p className="m-0 mb-1.5">
                    {cevir("Fotoğraflar ve sağlık yanıtları özel nitelikli kişisel veridir; yalnızca açık rızanıza dayanılarak işlenir, Almanya'daki şifreli ve gizli depoda saklanır ve yalnızca yetkili klinik ekibi tarafından görülür. Sizi yönlendiren iş ortağımız fotoğraflarınızı ve sağlık bilgilerinizi göremez; yalnızca adınızın kısaltmasını ve süreç durumunu görür.")}
                  </p>
                  <p className="m-0 mb-1.5">{cevir("İşlem gerçekleşmezse verileriniz saklama süresi sonunda silinir veya anonimleştirilir. Rızanızı dilediğiniz zaman geri alabilir; bilgi, düzeltme, silme ve itiraz haklarınızı kliniğimize başvurarak kullanabilirsiniz.")}</p>
                  {aiAcik && <p className="m-0">{cevir("AI temsili görsel isteğe bağlıdır; ayrıca onay vermediğiniz sürece fotoğrafınız yapay zekâ servisine gönderilmez.")}</p>}
                </div>
              </div>
            )}
          </div>

          {hata && (
            <p role="alert" className="errm m-0">
              {cevir(hata)}
            </p>
          )}
          <button className="btn btn-p w-full justify-center" type="submit" disabled={bekliyor}>
            {cevir(bekliyor ? "Gönderiliyor…" : "Başvurumu Gönder")}
          </button>
        </form>
      )}
    </div>
  );
}
