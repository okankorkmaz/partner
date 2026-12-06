"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { Check, Copy, Eye, EyeOff, KeyRound, Mail, RefreshCw, Search, UserPlus } from "lucide-react";
import {
  davetBaglantisi,
  davetIptal,
  davetOlustur,
  davetYenile,
  kullaniciDurumu,
  kullaniciOlustur,
  kullaniciRolDegistir,
  kullaniciSifreBaglantisi,
  kullaniciSifresiBelirle,
  sifreBaglantisiOlustur,
} from "@/lib/eylemler/kullanici";
import { kisaZaman, ROL_ADI, tarih, tarihSaat, telefonBicim, type Rol } from "@/lib/etiketler";
import { Cekmece, Pencere, useBilgi } from "@/components/pencere";
import { Avatar, BosDurum, SayfaBasligi } from "@/components/ui";
import { EPOSTA_DESENI, SIFRE_KURAL_METNI, rastgeleSifre, sifreHatasi } from "@/lib/sifre";
import { cevir } from "@/lib/i18n";

export type Kullanici = {
  id: string;
  ad_soyad: string;
  e_posta: string | null;
  kullanici_adi: string | null;
  telefon: string | null;
  rol: Rol;
  aktif: boolean;
  son_giris: string | null;
  created_at: string;
  is_ortagi: string | null;
};
export type Davet = {
  id: string;
  token: string;
  e_posta: string;
  ad_soyad: string | null;
  rol: Rol;
  hitap: string | null;
  son_gecerlilik: string;
  created_at: string;
  davet_eden: string | null;
};
export type SifreTalebi = { id: string; kullanici_id: string; e_posta: string; durum: string; token: string | null; token_son: string | null; created_at: string };

const rolAdi = (r: Rol) => (r === "berber" ? "İş Ortağı" : ROL_ADI[r]);
export function yetkiProfili(k: { rol: Rol; is_ortagi?: string | null }) {
  if (k.rol === "ana_yonetici") return "Ana Yönetici (tam yetki)";
  if (k.rol === "berber") return k.is_ortagi ? `İş Ortağı · ${k.is_ortagi}` : "İş Ortağı";
  return ROL_ADI[k.rol];
}
const ROL_IPUCU: Record<string, string> = {
  yonetici: "Hasta, satış, teklif, tahsilat onayı, komisyon ve ayarları yönetir.",
  satis_yoneticisi: "Aday sahiplenir, hasta ve satış süreçlerini yönetir.",
  berber: "Yalnızca kendi yönlendirmelerini ve komisyonlarını görür.",
};

function KopyalaKutusu({ metin, etiket = "Bağlantı" }: { metin: string; etiket?: string }) {
  const [kopyalandi, setKopyalandi] = useState(false);
  return (
    <div className="flex gap-2">
      <input className="inp text-[13px]" readOnly value={metin} onFocus={(e) => e.target.select()} aria-label={cevir(etiket)} />
      <button
        type="button"
        className="btn btn-p"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(metin);
            setKopyalandi(true);
            setTimeout(() => setKopyalandi(false), 2000);
          } catch {}
        }}
      >
        {kopyalandi ? <Check /> : <Copy />}
        {cevir(kopyalandi ? "Kopyalandı" : "Kopyala")}
      </button>
    </div>
  );
}

/** Yöneticinin şifre belirlediği alan: göster/gizle ve rastgele şifre üretme */
function SifreAlani({ id, deger, degis, hata }: { id: string; deger: string; degis: (s: string) => void; hata?: string | null }) {
  const [goster, setGoster] = useState(false);
  return (
    <div>
      <label className="lbl" htmlFor={id}>
        {cevir("Şifre ")}<span className="req">*</span>
      </label>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <input
            id={id}
            className="inp pr-10"
            type={goster ? "text" : "password"}
            autoComplete="new-password"
            value={deger}
            maxLength={72}
            aria-invalid={!!hata || undefined}
            onChange={(e) => degis(e.target.value)}
          />
          <button
            type="button"
            className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-soluk"
            aria-label={cevir(goster ? "Şifreyi gizle" : "Şifreyi göster")}
            onClick={() => setGoster(!goster)}
          >
            {goster ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        <button
          type="button"
          className="btn btn-s"
          onClick={() => {
            degis(rastgeleSifre());
            setGoster(true);
          }}
        >
          <RefreshCw />
          {cevir("Şifre üret")}
        </button>
      </div>
      {hata ? <p className="errm">{cevir(hata)}</p> : <p className="hint">{cevir(SIFRE_KURAL_METNI)}</p>}
    </div>
  );
}

const BOS_FORM = { ad: "", e_posta: "", rol: "satis_yoneticisi", hitap: "", ortak: "", telefon: "", kadi: "", sifre: "", yontem: "sifre" as "sifre" | "davet" };

/** "Hakan Yıldırım" -> "hakan.yildirim" */
function kullaniciAdiOner(ad: string) {
  const harita: Record<string, string> = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u" };
  return ad
    .trim()
    .toLocaleLowerCase("tr-TR")
    .replace(/[çğıöşü]/g, (h) => harita[h])
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/\s+/)
    .slice(0, 2)
    .join(".")
    .replace(/[^a-z0-9._-]/g, "")
    .slice(0, 30);
}

export function KullaniciYonetimi({
  kullanicilar,
  davetler,
  talepler,
  ortaklar,
  benimId,
  anaYonetici,
  simdi,
}: {
  kullanicilar: Kullanici[];
  davetler: Davet[];
  talepler: SifreTalebi[];
  ortaklar: { id: string; ad: string }[];
  benimId: string;
  anaYonetici: boolean;
  simdi: number;
}) {
  const [sekme, setSekme] = useState<"kullanici" | "davet" | "sifre">("kullanici");
  const [ara, setAra] = useState("");
  const [rolF, setRolF] = useState("");
  const [durumF, setDurumF] = useState("");
  const [secili, setSecili] = useState<Kullanici | null>(null);
  const [davetAcik, setDavetAcik] = useState(false);
  const [olusan, setOlusan] = useState<{ ad: string; rol: string; son: string; url: string } | null>(null);
  const [acilanHesap, setAcilanHesap] = useState<{ ad: string; rol: string; kadi: string; sifre: string } | null>(null);
  const [sifreHedef, setSifreHedef] = useState<Kullanici | null>(null);
  const [yeniSifre, setYeniSifre] = useState("");
  const [sifreHata, setSifreHata] = useState("");
  const [f, setF] = useState(BOS_FORM);
  const [denendi, setDenendi] = useState(false);
  const [hata, setHata] = useState("");
  const [baglanti, setBaglanti] = useState<{ baslik: string; aciklama: string; url: string } | null>(null);
  const [durumOnay, setDurumOnay] = useState<Kullanici | null>(null);
  const [rolHedef, setRolHedef] = useState<Kullanici | null>(null);
  const [yeniRol, setYeniRol] = useState("");
  const [yeniOrtak, setYeniOrtak] = useState("");
  const [rolHata, setRolHata] = useState("");
  const [bekliyor, baslat] = useTransition();
  const bilgi = useBilgi();

  const liste = useMemo(() => {
    const q = ara.trim().toLocaleLowerCase("tr-TR");
    return kullanicilar.filter(
      (k) =>
        (!rolF || k.rol === rolF) &&
        (!durumF || (durumF === "aktif" ? k.aktif : !k.aktif)) &&
        (!q || `${k.ad_soyad} ${k.e_posta ?? ""} ${k.kullanici_adi ?? ""}`.toLocaleLowerCase("tr-TR").includes(q)),
    );
  }, [kullanicilar, ara, rolF, durumF]);

  const ePosta = f.e_posta.trim().toLowerCase();
  const sifreModu = f.yontem === "sifre";
  const kAdi = f.kadi.trim().toLocaleLowerCase("tr-TR");
  const kadiVar = kullanicilar.some((k) => k.kullanici_adi?.toLowerCase() === kAdi);
  const kadiHata = denendi && sifreModu && (!/^[a-z0-9._-]{3,30}$/.test(kAdi) || kadiVar);
  const yeniSifreHata = denendi && sifreModu ? sifreHatasi(f.sifre, kAdi) : null;
  const epostaVar = kullanicilar.some((k) => k.e_posta?.toLowerCase() === ePosta) || davetler.some((d) => d.e_posta.toLowerCase() === ePosta && new Date(d.son_gecerlilik).getTime() > simdi);
  const adHata = denendi && !f.ad.trim();
  const epHata = denendi && (sifreModu ? !!ePosta && (!EPOSTA_DESENI.test(ePosta) || epostaVar) : !EPOSTA_DESENI.test(ePosta) || epostaVar);
  const ortakHata = denendi && f.rol === "berber" && !f.ortak;

  const davetKaydet = () =>
    baslat(async () => {
      setHata("");
      setDenendi(true);
      if (!f.ad.trim() || (f.rol === "berber" && !f.ortak)) return;
      if (sifreModu) {
        if ((ePosta && (!EPOSTA_DESENI.test(ePosta) || epostaVar)) || !/^[a-z0-9._-]{3,30}$/.test(kAdi) || kadiVar || sifreHatasi(f.sifre, kAdi)) return;
        const s = await kullaniciOlustur({ ad_soyad: f.ad, kullanici_adi: kAdi, e_posta: ePosta, telefon: f.telefon, rol: f.rol, hitap: f.hitap, is_ortagi_id: f.ortak, sifre: f.sifre });
        if ("hata" in s) {
          setHata(s.hata);
          return;
        }
        setAcilanHesap({ ad: f.ad.trim(), rol: rolAdi(f.rol as Rol), kadi: s.veri!.kullanici_adi, sifre: f.sifre });
        return;
      }
      if (!EPOSTA_DESENI.test(ePosta) || epostaVar) return;
      const s = await davetOlustur({ e_posta: f.e_posta, rol: f.rol, hitap: f.hitap, is_ortagi_id: f.ortak, ad_soyad: f.ad, telefon: f.telefon });
      if ("hata" in s) {
        setHata(s.hata);
        return;
      }
      setOlusan({ ad: f.ad.trim(), rol: rolAdi(f.rol as Rol), son: s.veri!.son, url: s.veri!.baglanti });
    });
  const davetKapat = () => {
    if (bekliyor) return;
    setDavetAcik(false);
    if (olusan) setSekme("davet");
    setOlusan(null);
    setAcilanHesap(null);
    setF(BOS_FORM);
    setDenendi(false);
    setHata("");
  };

  const bekleyenSifre = talepler.filter((t) => t.durum === "bekliyor").length;
  const gecerliDavet = davetler.filter((d) => new Date(d.son_gecerlilik).getTime() > simdi).length;
  const sifreBelirlenebilir = (k: Kullanici) =>
    k.id !== benimId && (anaYonetici || (k.rol !== "ana_yonetici" && k.rol !== "yonetici"));
  const yonetilebilir = (k: Kullanici) => k.id !== benimId && k.rol !== "ana_yonetici" && (anaYonetici || k.rol !== "yonetici");

  return (
    <>
      <SayfaBasligi
        baslik="Kullanıcılar ve Yetkiler"
        aciklama="Sisteme erişen kişiler, rolleri ve davetleri. Hesaplar yalnızca bu panelden açılır; dışarıdan kayıt kapalıdır."
        konum={[{ ad: "Ana Sayfa", yol: "/" }, { ad: "Kullanıcılar ve Yetkiler" }]}
      >
        <button className="btn btn-p" type="button" onClick={() => setDavetAcik(true)}>
          <UserPlus />
          {cevir("Yeni Kullanıcı")}
        </button>
      </SayfaBasligi>
      <nav aria-label={cevir("Kullanıcılar ve Yetkiler bölümleri")} className="flex flex-wrap border-b border-cizgi">
        <button className="tab" type="button" aria-current={sekme === "kullanici" ? "page" : undefined} onClick={() => setSekme("kullanici")}>
          {cevir("Kullanıcılar ")}<span className="text-xs text-silik">({kullanicilar.length})</span>
        </button>
        <button className="tab" type="button" aria-current={sekme === "davet" ? "page" : undefined} onClick={() => setSekme("davet")}>
          {cevir("Kullanıcı Davetleri")}
          {gecerliDavet > 0 && <span className="rounded-full bg-altin-100 px-2 py-0.5 text-xs text-altin-metin">{gecerliDavet}</span>}
        </button>
        <button className="tab" type="button" aria-current={sekme === "sifre" ? "page" : undefined} onClick={() => setSekme("sifre")}>
          {cevir("Şifre Talepleri")}
          {bekleyenSifre > 0 && <span className="rounded-full bg-altin-500 px-2 py-0.5 text-xs text-lacivert-900">{bekleyenSifre}</span>}
        </button>
        <Link className="tab no-underline" href="/kullanicilar/yetkiler">
          {cevir("Rol ve Yetki Yönetimi")}
        </Link>
      </nav>

      {sekme === "kullanici" && (
        <section className="card overflow-hidden">
          <div className="flex flex-wrap gap-2.5 border-b border-cizgi p-4">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-silik" />
              <input className="inp pl-9" aria-label={cevir("Kullanıcılarda ara")} placeholder={cevir("Ad veya e-posta")} value={ara} onChange={(e) => setAra(e.target.value)} />
            </div>
            <label className="sr-only" htmlFor="k-rol">
              {cevir("Rol")}
            </label>
            <select id="k-rol" className="inp w-auto min-w-[160px]" value={rolF} onChange={(e) => setRolF(e.target.value)}>
              <option value="">{cevir("Tüm roller")}</option>
              {(["ana_yonetici", "yonetici", "satis_yoneticisi", "berber"] as Rol[]).map((r) => (
                <option key={r} value={r}>
                  {cevir(rolAdi(r))}
                </option>
              ))}
            </select>
            <label className="sr-only" htmlFor="k-durum">
              {cevir("Durum")}
            </label>
            <select id="k-durum" className="inp w-auto min-w-[150px]" value={durumF} onChange={(e) => setDurumF(e.target.value)}>
              <option value="">{cevir("Tüm durumlar")}</option>
              <option value="aktif">{cevir("Aktif")}</option>
              <option value="askida">{cevir("Askıda")}</option>
            </select>
          </div>
          {liste.length === 0 ? (
            <BosDurum baslik="Kullanıcı bulunamadı" aciklama="Arama veya filtreleri değiştirerek yeniden deneyin." />
          ) : (
            <div className="overflow-x-auto">
              <table className="tb">
                <thead>
                  <tr>
                    <th>{cevir("Kullanıcı")}</th>
                    <th>{cevir("Rol")}</th>
                    <th>{cevir("Yetki profili")}</th>
                    <th>{cevir("Son giriş")}</th>
                    <th>{cevir("Durum")}</th>
                  </tr>
                </thead>
                <tbody>
                  {liste.map((k) => (
                    <tr key={k.id}>
                      <td>
                        <button type="button" className="flex items-center gap-2.5 text-left" onClick={() => setSecili(k)}>
                          <Avatar ad={k.ad_soyad || "?"} boyut={34} className={k.rol === "berber" ? "!bg-altin-100 !text-altin-metin" : ""} />
                          <span className="flex flex-col">
                            <span className="font-semibold text-metin underline-offset-2 hover:underline">
                              {cevir(k.ad_soyad || "—")} {k.id === benimId && <span className="lt">{cevir("Siz")}</span>}
                            </span>
                            <span className="text-xs text-soluk">{cevir(k.e_posta ?? (k.kullanici_adi ? `@${k.kullanici_adi}` : "—"))}</span>
                          </span>
                        </button>
                      </td>
                      <td>{cevir(rolAdi(k.rol))}</td>
                      <td className="text-ikincil">{cevir(yetkiProfili(k))}</td>
                      <td className="whitespace-nowrap">{k.son_giris ? cevir(kisaZaman(k.son_giris, simdi)) : <span className="text-silik">{cevir("Giriş yapmadı")}</span>}</td>
                      <td>
                        <span className={`tag ${k.aktif ? "t-green" : "t-orange"}`}>{cevir(k.aktif ? "Aktif" : "Askıda")}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {sekme === "davet" && (
        <section className="card overflow-hidden">
          <div className="uyari uyari-b m-4 mb-0">
            {cevir("Davet bağlantıları 7 gün geçerlidir ve bir kez kullanılabilir. E-posta gönderilmez; bağlantıyı kopyalayıp kişiye kendiniz iletin.")}
          </div>
          {davetler.length === 0 ? (
            <BosDurum baslik="Bekleyen davet yok" aciklama="Yeni bir kullanıcı davet ettiğinizde burada görünür." ikon={<Mail className="h-[26px] w-[26px]" />} />
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="tb">
                <thead>
                  <tr>
                    <th>{cevir("Davet edilen")}</th>
                    <th>{cevir("Rol")}</th>
                    <th>{cevir("Davet eden")}</th>
                    <th>{cevir("Oluşturma")}</th>
                    <th>{cevir("Geçerlilik")}</th>
                    <th>{cevir("Durum")}</th>
                    <th>
                      <span className="sr-only-tr">{cevir("İşlem")}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {davetler.map((d) => {
                    const doldu = new Date(d.son_gecerlilik).getTime() < simdi;
                    return (
                      <tr key={d.id}>
                        <td>
                          <strong>{cevir(d.ad_soyad || d.e_posta)}</strong>
                          {d.ad_soyad && <div className="text-xs text-soluk">{cevir(d.e_posta)}</div>}
                        </td>
                        <td>{cevir(rolAdi(d.rol))}</td>
                        <td>{cevir(d.davet_eden ?? "—")}</td>
                        <td>{cevir(tarih(d.created_at))}</td>
                        <td className={doldu ? "text-hata" : ""}>{cevir(tarih(d.son_gecerlilik))}</td>
                        <td>
                          <span className={`tag ${doldu ? "t-gray" : "t-gold"}`}>{cevir(doldu ? "Süresi Doldu" : "Bekliyor")}</span>
                        </td>
                        <td className="text-right">
                          <span className="inline-flex gap-1.5">
                            {doldu ? (
                              <button
                                className="btn btn-s btn-sm"
                                type="button"
                                disabled={bekliyor}
                                onClick={() =>
                                  baslat(async () => {
                                    const s = await davetYenile(d.id);
                                    if ("hata" in s) bilgi.goster(s.hata);
                                    else setBaglanti({ baslik: "Yeni davet bağlantısı", aciklama: `${d.ad_soyad || d.e_posta} için yeni bağlantı ${tarih(s.veri!.son)} tarihine kadar geçerli. Eski bağlantı geçersiz.`, url: s.veri!.baglanti });
                                  })
                                }
                              >
                                {cevir("Yeniden Oluştur")}
                              </button>
                            ) : (
                              <button
                                className="btn btn-s btn-sm"
                                type="button"
                                onClick={() =>
                                  baslat(async () => {
                                    const url = await davetBaglantisi(d.token);
                                    setBaglanti({ baslik: "Davet bağlantısı", aciklama: `${d.ad_soyad || d.e_posta} için davet bağlantısı. ${tarih(d.son_gecerlilik)} tarihine kadar geçerli.`, url });
                                  })
                                }
                              >
                                <Copy />
                                {cevir("Bağlantıyı Kopyala")}
                              </button>
                            )}
                            <button
                              className="btn btn-t btn-sm"
                              type="button"
                              disabled={bekliyor}
                              onClick={() =>
                                baslat(async () => {
                                  const s = await davetIptal(d.id);
                                  bilgi.goster("hata" in s ? s.hata : `${d.ad_soyad || d.e_posta} daveti iptal edildi.`);
                                })
                              }
                            >
                              {cevir("İptal Et")}
                            </button>
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {sekme === "sifre" && (
        <section className="card overflow-hidden">
          <div className="uyari uyari-b m-4 mb-0">
            {cevir("Talebi herkes oluşturabilir. Bağlantı oluşturmadan önce kişiyi kayıtlı telefonundan arayarak talebin gerçekten ondan geldiğini doğrulayın ve bağlantıyı yalnızca ona iletin. Bağlantı 24 saat geçerlidir ve tek kullanımlıktır.")}
          </div>
          {talepler.length === 0 ? (
            <BosDurum
              baslik="Bekleyen şifre talebi yok"
              aciklama="Kullanıcılar giriş ekranındaki “Şifremi unuttum” bağlantısıyla talep oluşturur. Talepler burada ve bildirimlerde görünür."
              ikon={<KeyRound className="h-[26px] w-[26px]" />}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="tb">
                <thead>
                  <tr>
                    <th>{cevir("Kullanıcı")}</th>
                    <th>{cevir("Kayıtlı telefon")}</th>
                    <th>{cevir("Talep zamanı")}</th>
                    <th>{cevir("Durum")}</th>
                    <th>
                      <span className="sr-only-tr">{cevir("İşlem")}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {talepler.map((t) => {
                    const k = kullanicilar.find((x) => x.id === t.kullanici_id);
                    return (
                    <tr key={t.id}>
                      <td>
                        <strong>{cevir(k?.ad_soyad || t.e_posta)}</strong>
                        <div className="text-xs text-soluk">{cevir(k?.kullanici_adi ? `@${k.kullanici_adi}` : t.e_posta)}</div>
                      </td>
                      <td className="whitespace-nowrap">{cevir(k?.telefon ? telefonBicim(k.telefon) : "—")}</td>
                      <td>{cevir(tarihSaat(t.created_at))}</td>
                      <td>
                        {t.durum === "bekliyor" ? (
                          <span className="tag t-orange">{cevir("Bağlantı bekliyor")}</span>
                        ) : (
                          <span className="tag t-blue">{cevir("Bağlantı hazır · {0}'e kadar", t.token_son ? tarihSaat(t.token_son) : "")}</span>
                        )}
                      </td>
                      <td className="text-right">
                        <button
                          className="btn btn-s btn-sm"
                          type="button"
                          disabled={bekliyor}
                          onClick={() =>
                            baslat(async () => {
                              const s = await sifreBaglantisiOlustur(t.id);
                              if ("hata" in s) bilgi.goster(s.hata);
                              else
                                setBaglanti({
                                  baslik: "Şifre yenileme bağlantısı",
                                  aciklama: `${k?.ad_soyad || t.e_posta} kullanıcısına bu bağlantıyı yalnızca kimliğini doğruladıktan sonra, güvenli bir kanaldan iletin. Bağlantı 24 saat geçerlidir; yenisi oluşturulursa eskisi geçersiz olur.`,
                                  url: s.veri!.baglanti,
                                });
                            })
                          }
                        >
                          <KeyRound />
                          {cevir(t.durum === "bekliyor" ? "Bağlantı oluştur" : "Yeni bağlantı")}
                        </button>
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* KULLANICI DETAYI */}
      <Cekmece
        acik={!!secili && !durumOnay && !rolHedef}
        kapat={() => setSecili(null)}
        baslik={
          secili && (
            <span className="flex items-center gap-3">
              <Avatar ad={secili.ad_soyad || "?"} boyut={44} />
              <span className="flex flex-col">
                <span>{cevir(secili.ad_soyad || "—")}</span>
                <span className="text-[13px] font-normal text-soluk">{cevir(secili.e_posta ?? (secili.kullanici_adi ? `@${secili.kullanici_adi}` : ""))}</span>
              </span>
            </span>
          )
        }
        genislik={480}
      >
        {secili && (
          <div className="flex flex-col gap-5">
            <dl className="kv">
              <div>
                <dt>{cevir("Durum")}</dt>
                <dd>
                  <span className={`tag ${secili.aktif ? "t-green" : "t-orange"}`}>{cevir(secili.aktif ? "Aktif" : "Askıda")}</span>
                </dd>
              </div>
              <div>
                <dt>{cevir("Rol")}</dt>
                <dd>{cevir(rolAdi(secili.rol))}</dd>
              </div>
              <div>
                <dt>{cevir("Yetki profili")}</dt>
                <dd>
                  <Link href="/kullanicilar/yetkiler?sekme=profil">{cevir(yetkiProfili(secili))}</Link>
                </dd>
              </div>
              <div>
                <dt>{cevir("Telefon")}</dt>
                <dd>{cevir(telefonBicim(secili.telefon))}</dd>
              </div>
              {secili.kullanici_adi && (
                <div>
                  <dt>{cevir("Kullanıcı adı")}</dt>
                  <dd>@{cevir(secili.kullanici_adi)}</dd>
                </div>
              )}
              <div>
                <dt>{cevir("Son giriş")}</dt>
                <dd>{cevir(secili.son_giris ? tarihSaat(secili.son_giris) : "Henüz giriş yapmadı")}</dd>
              </div>
              <div>
                <dt>{cevir("Hesap oluşturma")}</dt>
                <dd>{cevir(tarih(secili.created_at))}</dd>
              </div>
            </dl>
            <div className="flex flex-col gap-2">
              <button
                className="btn btn-s"
                type="button"
                disabled={bekliyor || secili.id === benimId || (secili.rol === "ana_yonetici" && !anaYonetici)}
                onClick={() =>
                  baslat(async () => {
                    const s = await kullaniciSifreBaglantisi(secili.id);
                    if ("hata" in s) bilgi.goster(s.hata);
                    else
                      setBaglanti({
                        baslik: "Şifre yenileme bağlantısı",
                        aciklama: `${secili.ad_soyad} için 24 saat geçerli bağlantı. Güvenli bir kanaldan iletin; yenisi oluşturulursa eskisi geçersiz olur.`,
                        url: s.veri!.baglanti,
                      });
                  })
                }
              >
                <KeyRound />{cevir(" Şifre yenileme bağlantısı oluştur")}
              </button>
              <button
                className="btn btn-s"
                type="button"
                disabled={bekliyor || !sifreBelirlenebilir(secili)}
                onClick={() => {
                  setYeniSifre("");
                  setSifreHata("");
                  setSifreHedef(secili);
                }}
              >
                <KeyRound />{cevir(" Yeni şifre belirle")}
              </button>
              <button
                className="btn btn-s"
                type="button"
                disabled={!yonetilebilir(secili)}
                onClick={() => {
                  setYeniRol(secili.rol);
                  setYeniOrtak("");
                  setRolHata("");
                  setRolHedef(secili);
                }}
              >
                {cevir("Rolü değiştir")}
              </button>
              <button className="btn btn-s" type="button" disabled={!yonetilebilir(secili)} onClick={() => setDurumOnay(secili)}>
                {cevir(secili.aktif ? "Hesabı askıya al" : "Hesabı yeniden etkinleştir")}
              </button>
              {secili.rol === "ana_yonetici" && <p className="hint m-0">{cevir("Ana Yönetici hesabı askıya alınamaz; başka bir Ana Yönetici atanmadan rolü değiştirilemez.")}</p>}
              {secili.id === benimId && secili.rol !== "ana_yonetici" && <p className="hint m-0">{cevir("Kendi hesabınızın rolünü değiştiremez, hesabınızı askıya alamazsınız.")}</p>}
              {secili.id !== benimId && secili.rol === "yonetici" && !anaYonetici && (
                <p className="hint m-0">{cevir("Yönetici hesaplarının rolünü ve durumunu yalnızca Ana Yönetici değiştirebilir.")}</p>
              )}
            </div>
          </div>
        )}
      </Cekmece>

      {/* DAVET ÇEKMECESİ */}
      <Cekmece
        acik={davetAcik}
        kapat={davetKapat}
        baslik={acilanHesap ? "Hesap oluşturuldu" : olusan ? "Davet oluşturuldu" : "Yeni kullanıcı"}
        aciklama={
          olusan || acilanHesap
            ? undefined
            : sifreModu
              ? "Hesap hemen açılır. Kullanıcı adı ve şifreyi kişiye güvenli bir kanaldan iletin."
              : "Davet edilen kişi bağlantıyı açıp bilgilerini kontrol eder ve şifresini belirleyerek hesabını etkinleştirir."
        }
        genislik={480}
        form={{
          onSubmit: (e) => {
            e.preventDefault();
            if (!olusan && !acilanHesap) davetKaydet();
          },
          noValidate: true,
        }}
        altKisim={
          olusan || acilanHesap ? (
            <button className="btn btn-p" type="button" onClick={davetKapat}>
              {cevir("Kapat")}
            </button>
          ) : (
            <>
              <button className="btn btn-s" type="button" onClick={davetKapat} disabled={bekliyor}>
                {cevir("Vazgeç")}
              </button>
              <button className="btn btn-p" type="submit" disabled={bekliyor}>
                {cevir(bekliyor ? "Oluşturuluyor…" : sifreModu ? "Hesabı Oluştur" : "Davet Bağlantısı Oluştur")}
              </button>
            </>
          )
        }
      >
        {acilanHesap ? (
          <div className="flex flex-col gap-3" role="status">
            <span className="grid h-12 w-12 place-items-center rounded-full bg-[#E7F4EC] text-[#1F8A5B]">
              <Check className="h-6 w-6" />
            </span>
            <p className="m-0 text-sm text-ikincil">
              {cevir(acilanHesap.ad)}{cevir(" için ")}<strong>{cevir(acilanHesap.rol)}</strong>{cevir(" rolüyle hesap açıldı. Kullanıcı hemen giriş yapabilir.")}
            </p>
            <KopyalaKutusu metin={acilanHesap.kadi} etiket="Kullanıcı adı" />
            <KopyalaKutusu metin={acilanHesap.sifre} etiket="Şifre" />
            <p className="hint m-0">{cevir("Şifre bu pencere kapanınca bir daha gösterilmez. Kişiye güvenli bir kanaldan iletin.")}</p>
          </div>
        ) : olusan ? (
          <div className="flex flex-col gap-3" role="status">
            <span className="grid h-12 w-12 place-items-center rounded-full bg-[#E7F4EC] text-[#1F8A5B]">
              <Check className="h-6 w-6" />
            </span>
            <p className="m-0 text-sm text-ikincil">
              {cevir(olusan.ad)}{cevir(" için ")}<strong>{cevir(olusan.rol)}</strong>{cevir(" rolüyle davet bağlantısı hazır. ")}{cevir(tarih(olusan.son))}{cevir(" tarihine kadar geçerli.")}
            </p>
            <KopyalaKutusu metin={olusan.url} etiket="Davet bağlantısı" />
            <p className="hint m-0">{cevir("Bağlantıyı güvenli bir kanaldan kişiye iletin. Kullanılmadan iptal edilebilir.")}</p>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <div role="radiogroup" aria-label={cevir("Hesap açma yöntemi")} className="grid grid-cols-2 gap-2">
              {(
                [
                  ["sifre", "Şifre belirleyerek oluştur"],
                  ["davet", "Davet bağlantısı gönder"],
                ] as const
              ).map(([y, ad]) => (
                <button
                  key={y}
                  type="button"
                  role="radio"
                  aria-checked={f.yontem === y}
                  className={`btn ${f.yontem === y ? "btn-p" : "btn-s"}`}
                  onClick={() => {
                    setF({ ...f, yontem: y });
                    setDenendi(false);
                    setHata("");
                  }}
                >
                  {cevir(ad)}
                </button>
              ))}
            </div>
            <div>
              <label className="lbl" htmlFor="d-ad">
                {cevir("Ad soyad ")}<span className="req">*</span>
              </label>
              <input
                id="d-ad"
                className="inp"
                value={f.ad}
                aria-invalid={adHata || undefined}
                onChange={(e) => setF({ ...f, ad: e.target.value })}
                onBlur={() => !f.kadi && f.ad.trim() && setF((o) => ({ ...o, kadi: kullaniciAdiOner(o.ad) }))}
              />
              {adHata && <p className="errm">{cevir("Ad soyad zorunludur.")}</p>}
            </div>
            <div>
              <label className="lbl" htmlFor="d-ep">
                {cevir("E-posta ")}{sifreModu ? <span className="text-xs font-normal text-silik">{cevir("(isteğe bağlı)")}</span> : <span className="req">*</span>}
              </label>
              <input
                id="d-ep"
                className="inp"
                type="email"
                value={f.e_posta}
                aria-invalid={epHata || undefined}
                onChange={(e) => setF({ ...f, e_posta: e.target.value })}
                placeholder={cevir("ornek@klinik.com")}
              />
              {epHata && <p className="errm">{cevir(epostaVar ? "Bu e-posta ile kullanıcı veya bekleyen davet var." : "Geçerli bir e-posta girin.")}</p>}
            </div>
            {sifreModu && (
              <div>
                <label className="lbl" htmlFor="d-kadi">
                  {cevir("Kullanıcı adı ")}<span className="req">*</span>
                </label>
                <input
                  id="d-kadi"
                  className="inp"
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  maxLength={30}
                  value={f.kadi}
                  aria-invalid={kadiHata || undefined}
                  onChange={(e) => setF({ ...f, kadi: e.target.value.toLocaleLowerCase("tr-TR") })}
                  placeholder={cevir("ör. hakan")}
                />
                {kadiHata ? (
                  <p className="errm">{cevir(kadiVar ? "Bu kullanıcı adı kullanılıyor." : "3-30 karakter; küçük harf (a-z), rakam, nokta, tire veya alt çizgi.")}</p>
                ) : (
                  <p className="hint">{cevir("Kullanıcı giriş ekranında bu adla veya e-postasıyla giriş yapar.")}</p>
                )}
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-[1fr_130px]">
              <div>
                <label className="lbl" htmlFor="d-rol">
                  {cevir("Rol ")}<span className="req">*</span>
                </label>
                <select id="d-rol" className="inp" value={f.rol} onChange={(e) => setF({ ...f, rol: e.target.value })}>
                  {anaYonetici && <option value="yonetici">{cevir(ROL_ADI.yonetici)}</option>}
                  <option value="satis_yoneticisi">{cevir(ROL_ADI.satis_yoneticisi)}</option>
                  <option value="berber">{cevir("İş Ortağı")}</option>
                </select>
                <p className="hint">{cevir(ROL_IPUCU[f.rol])}</p>
              </div>
              <div>
                <label className="lbl" htmlFor="d-hi">
                  {cevir("Hitap")}
                </label>
                <select id="d-hi" className="inp" value={f.hitap} onChange={(e) => setF({ ...f, hitap: e.target.value })}>
                  <option value="">{cevir("Belirtilmedi")}</option>
                  <option value="Bey">{cevir("Bey")}</option>
                  <option value="Hanım">{cevir("Hanım")}</option>
                </select>
              </div>
            </div>
            {f.rol === "berber" ? (
              <div>
                <label className="lbl" htmlFor="d-io">
                  {cevir("Bağlı iş ortağı ")}<span className="req">*</span>
                </label>
                <select id="d-io" className="inp" value={f.ortak} aria-invalid={ortakHata || undefined} onChange={(e) => setF({ ...f, ortak: e.target.value })}>
                  <option value="">{cevir("Seçin")}</option>
                  {ortaklar.map((o) => (
                    <option key={o.id} value={o.id}>
                      {cevir(o.ad)}
                    </option>
                  ))}
                </select>
                {ortakHata && <p className="errm">{cevir("İş ortağı kaydını seçin.")}</p>}
                <p className="hint">
                  {cevir(ortaklar.length === 0 ? "Hesabı olmayan iş ortağı kaydı yok. Önce İş Ortakları ekranından kayıt oluşturun." : "Kullanıcı yalnızca bu iş ortağının yönlendirmelerini görür.")}
                </p>
              </div>
            ) : (
              <div>
                <label className="lbl" htmlFor="d-prof">
                  {cevir("Yetki profili")}
                </label>
                <input id="d-prof" className="inp" readOnly value={ROL_ADI[f.rol as Rol]} />
                <p className="hint">{cevir("Yetkiler role göre belirlenir. Ayrıntılar Rol ve Yetki Yönetimi bölümündedir.")}</p>
              </div>
            )}
            <div>
              <label className="lbl" htmlFor="d-tel">
                {cevir("Telefon")}
              </label>
              <input id="d-tel" className="inp" inputMode="tel" placeholder={cevir("İsteğe bağlı")} value={f.telefon} onChange={(e) => setF({ ...f, telefon: e.target.value })} />
            </div>
            {sifreModu && <SifreAlani id="d-sifre" deger={f.sifre} degis={(v) => setF((o) => ({ ...o, sifre: v }))} hata={yeniSifreHata} />}
            {hata && (
              <p className="errm m-0" role="alert">
                {cevir(hata)}
              </p>
            )}
          </div>
        )}
      </Cekmece>

      <Pencere
        acik={!!baglanti}
        kapat={() => setBaglanti(null)}
        baslik={baglanti?.baslik ?? ""}
        aciklama={baglanti?.aciklama}
        genislik={560}
        altKisim={
          <button className="btn btn-p" type="button" onClick={() => setBaglanti(null)}>
            {cevir("Tamam")}
          </button>
        }
      >
        {baglanti && <KopyalaKutusu metin={baglanti.url} etiket={baglanti.baslik === "Şifre güncellendi" ? "Şifre" : "Bağlantı"} />}
      </Pencere>

      <Pencere
        acik={!!rolHedef}
        kapat={() => !bekliyor && setRolHedef(null)}
        baslik={rolHedef ? `${rolHedef.ad_soyad || rolHedef.e_posta}: rolü değiştir` : ""}
        aciklama="Yetkiler yeni role göre hemen değişir. Sahiplendiği hasta adayları ve görevler kendisinde kalır; gerekirse başka bir kullanıcıya devredin."
        genislik={520}
        altKisim={
          <>
            <button className="btn btn-s" type="button" onClick={() => setRolHedef(null)} disabled={bekliyor}>
              {cevir("Vazgeç")}
            </button>
            <button
              className="btn btn-p"
              type="button"
              disabled={bekliyor || !rolHedef || (yeniRol === rolHedef.rol && yeniRol !== "berber")}
              onClick={() =>
                baslat(async () => {
                  if (!rolHedef) return;
                  if (yeniRol === "berber" && !yeniOrtak) return setRolHata("Bağlanacak iş ortağı kaydını seçin.");
                  const s = await kullaniciRolDegistir(rolHedef.id, yeniRol, yeniRol === "berber" ? yeniOrtak : undefined);
                  if ("hata" in s) return setRolHata(s.hata);
                  const ad = rolHedef.ad_soyad || rolHedef.e_posta;
                  const ortakAdi = ortaklar.find((o) => o.id === yeniOrtak)?.ad ?? null;
                  setSecili((k) => (k && k.id === rolHedef.id ? { ...k, rol: yeniRol as Rol, is_ortagi: yeniRol === "berber" ? ortakAdi : null } : k));
                  setRolHedef(null);
                  bilgi.goster(`${ad} artık ${rolAdi(yeniRol as Rol)}.`);
                })
              }
            >
              {cevir("Rolü Kaydet")}
            </button>
          </>
        }
      >
        {rolHedef && (
          <div className="flex flex-col gap-4">
            <div>
              <label className="lbl" htmlFor="r-rol">
                {cevir("Yeni rol")}
              </label>
              <select
                id="r-rol"
                className="inp"
                value={yeniRol}
                onChange={(e) => {
                  setYeniRol(e.target.value);
                  setRolHata("");
                }}
              >
                {anaYonetici && <option value="yonetici">{cevir(ROL_ADI.yonetici)}</option>}
                <option value="satis_yoneticisi">{cevir(ROL_ADI.satis_yoneticisi)}</option>
                <option value="berber">{cevir("İş Ortağı")}</option>
              </select>
              <p className="hint">{cevir(ROL_IPUCU[yeniRol] ?? "")}</p>
            </div>
            {yeniRol === "berber" && (
              <div>
                <label className="lbl" htmlFor="r-io">
                  {cevir("Bağlı iş ortağı ")}<span className="req">*</span>
                </label>
                <select id="r-io" className="inp" value={yeniOrtak} onChange={(e) => setYeniOrtak(e.target.value)}>
                  <option value="">{cevir("Seçin")}</option>
                  {ortaklar.map((o) => (
                    <option key={o.id} value={o.id}>
                      {cevir(o.ad)}
                    </option>
                  ))}
                </select>
                <p className="hint">
                  {cevir(ortaklar.length === 0 ? "Hesabı olmayan iş ortağı kaydı yok. Önce İş Ortakları ekranından kayıt oluşturun." : "Kullanıcı yalnızca bu iş ortağının yönlendirmelerini görür.")}
                </p>
              </div>
            )}
            {rolHedef.rol === "berber" && yeniRol !== "berber" && (
              <p className="hint m-0">
                {cevir("Hesabın iş ortağı kaydıyla bağı kaldırılır. İş ortağı kaydı, yönlendirmeleri ve komisyonları silinmez.")}
              </p>
            )}
            {rolHata && (
              <p className="errm m-0" role="alert">
                {cevir(rolHata)}
              </p>
            )}
          </div>
        )}
      </Pencere>
      <Pencere
        acik={!!durumOnay}
        kapat={() => setDurumOnay(null)}
        baslik={durumOnay ? `${durumOnay.ad_soyad || durumOnay.e_posta} ${durumOnay.aktif ? "askıya alınsın mı?" : "yeniden etkinleştirilsin mi?"}` : ""}
        aciklama={
          durumOnay?.aktif
            ? "Kullanıcı giriş yapamaz. Sahiplendiği hasta adayları ve görevler başka bir kullanıcıya devredilene kadar kendisinde kalır."
            : "Kullanıcı tekrar giriş yapabilir."
        }
        altKisim={
          <>
            <button className="btn btn-s" type="button" onClick={() => setDurumOnay(null)}>
              {cevir("Vazgeç")}
            </button>
            <button
              className={`btn ${durumOnay?.aktif ? "btn-d" : "btn-p"}`}
              type="button"
              disabled={bekliyor}
              onClick={() =>
                baslat(async () => {
                  if (!durumOnay) return;
                  const s = await kullaniciDurumu(durumOnay.id, !durumOnay.aktif);
                  const ad = durumOnay.ad_soyad || durumOnay.e_posta;
                  setDurumOnay(null);
                  if ("hata" in s) bilgi.goster(s.hata);
                  else {
                    bilgi.goster(durumOnay.aktif ? `${ad} askıya alındı.` : `${ad} yeniden etkinleştirildi.`);
                    setSecili((k) => (k ? { ...k, aktif: !durumOnay.aktif } : k));
                  }
                })
              }
            >
              {cevir(durumOnay?.aktif ? "Askıya Al" : "Etkinleştir")}
            </button>
          </>
        }
      />
      <Pencere
        acik={!!sifreHedef}
        kapat={() => !bekliyor && setSifreHedef(null)}
        baslik={sifreHedef ? `${sifreHedef.ad_soyad} için yeni şifre` : ""}
        aciklama="Kullanıcının mevcut şifresi geçersiz olur ve açık oturumları kapatılır. Yeni şifreyi kişiye güvenli bir kanaldan iletin."
        genislik={520}
        altKisim={
          <>
            <button className="btn btn-s" type="button" onClick={() => setSifreHedef(null)} disabled={bekliyor}>
              {cevir("Vazgeç")}
            </button>
            <button
              className="btn btn-p"
              type="button"
              disabled={bekliyor}
              onClick={() =>
                baslat(async () => {
                  if (!sifreHedef) return;
                  const yerel = sifreHatasi(yeniSifre, sifreHedef.kullanici_adi);
                  if (yerel) {
                    setSifreHata(yerel);
                    return;
                  }
                  const s = await kullaniciSifresiBelirle(sifreHedef.id, yeniSifre);
                  if ("hata" in s) {
                    setSifreHata(s.hata);
                    return;
                  }
                  const ad = sifreHedef.ad_soyad;
                  setSifreHedef(null);
                  setBaglanti({
                    baslik: "Şifre güncellendi",
                    aciklama: `${ad} artık bu şifreyle giriş yapabilir. Şifre bu pencere kapanınca bir daha gösterilmez.`,
                    url: yeniSifre,
                  });
                })
              }
            >
              {cevir(bekliyor ? "Kaydediliyor…" : "Şifreyi Kaydet")}
            </button>
          </>
        }
      >
        <SifreAlani
          id="y-sifre"
          deger={yeniSifre}
          degis={(v) => {
            setYeniSifre(v);
            setSifreHata("");
          }}
          hata={sifreHata || null}
        />
      </Pencere>
      {bilgi.bilesen}

    </>
  );
}
