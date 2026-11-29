"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { Check, Copy, KeyRound, Mail, Search, UserPlus } from "lucide-react";
import {
  davetBaglantisi,
  davetIptal,
  davetOlustur,
  davetYenile,
  kullaniciDurumu,
  kullaniciSifreBaglantisi,
  sifreBaglantisiOlustur,
} from "@/lib/eylemler/kullanici";
import { kisaZaman, ROL_ADI, tarih, tarihSaat, telefonBicim, type Rol } from "@/lib/etiketler";
import { Cekmece, Pencere, useBilgi } from "@/components/pencere";
import { Avatar, BosDurum, SayfaBasligi } from "@/components/ui";
import { EPOSTA_DESENI } from "@/lib/sifre";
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
export type SifreTalebi = { id: string; e_posta: string; durum: string; token: string | null; token_son: string | null; created_at: string };

const rolAdi = (r: Rol) => (r === "berber" ? "İş Ortağı" : ROL_ADI[r]);
export function yetkiProfili(k: { rol: Rol; is_ortagi?: string | null }) {
  if (k.rol === "ana_yonetici") return "Ana Yönetici (tam yetki)";
  if (k.rol === "berber") return k.is_ortagi ? `İş Ortağı · ${k.is_ortagi}` : "İş Ortağı";
  return ROL_ADI[k.rol];
}
const ROL_IPUCU: Record<string, string> = {
  yonetici: "Müşteri, satış, teklif, tahsilat onayı, komisyon ve ayarları yönetir.",
  satis_yoneticisi: "Aday sahiplenir, müşteri ve satış süreçlerini yönetir.",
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

const BOS_FORM = { ad: "", e_posta: "", rol: "satis_yoneticisi", hitap: "", ortak: "", telefon: "" };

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
  const [f, setF] = useState(BOS_FORM);
  const [denendi, setDenendi] = useState(false);
  const [hata, setHata] = useState("");
  const [baglanti, setBaglanti] = useState<{ baslik: string; aciklama: string; url: string } | null>(null);
  const [durumOnay, setDurumOnay] = useState<Kullanici | null>(null);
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
  const epostaVar = kullanicilar.some((k) => k.e_posta?.toLowerCase() === ePosta) || davetler.some((d) => d.e_posta.toLowerCase() === ePosta && new Date(d.son_gecerlilik).getTime() > simdi);
  const adHata = denendi && !f.ad.trim();
  const epHata = denendi && (!EPOSTA_DESENI.test(ePosta) || epostaVar);
  const ortakHata = denendi && f.rol === "berber" && !f.ortak;

  const davetKaydet = () =>
    baslat(async () => {
      setHata("");
      setDenendi(true);
      if (!f.ad.trim() || !EPOSTA_DESENI.test(ePosta) || epostaVar || (f.rol === "berber" && !f.ortak)) return;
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
    setF(BOS_FORM);
    setDenendi(false);
    setHata("");
  };

  const bekleyenSifre = talepler.filter((t) => t.durum === "bekliyor").length;
  const gecerliDavet = davetler.filter((d) => new Date(d.son_gecerlilik).getTime() > simdi).length;
  const yonetilebilir = (k: Kullanici) => k.id !== benimId && k.rol !== "ana_yonetici" && (anaYonetici || k.rol !== "yonetici");

  return (
    <>
      <SayfaBasligi
        baslik="Kullanıcılar ve Yetkiler"
        aciklama="Sisteme erişen kişiler, rolleri ve davetleri. Hesaplar yalnızca davetle açılır."
        konum={[{ ad: "Ana Sayfa", yol: "/" }, { ad: "Kullanıcılar ve Yetkiler" }]}
      >
        <button className="btn btn-p" type="button" onClick={() => setDavetAcik(true)}>
          <UserPlus />
          {cevir("Kullanıcı Davet Et")}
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
                    <th>{cevir("E-posta")}</th>
                    <th>{cevir("Talep zamanı")}</th>
                    <th>{cevir("Durum")}</th>
                    <th>
                      <span className="sr-only-tr">{cevir("İşlem")}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {talepler.map((t) => (
                    <tr key={t.id}>
                      <td className="font-semibold">{cevir(t.e_posta)}</td>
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
                                  aciklama: `${t.e_posta} kullanıcısına bu bağlantıyı güvenli bir kanaldan iletin. Bağlantı 24 saat geçerlidir; yenisi oluşturulursa eskisi geçersiz olur.`,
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
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* KULLANICI DETAYI */}
      <Cekmece
        acik={!!secili && !durumOnay}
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
                <dd>{cevir("{0} · davet", tarih(secili.created_at))}</dd>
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
              <button className="btn btn-s" type="button" disabled={!yonetilebilir(secili)} onClick={() => setDurumOnay(secili)}>
                {cevir(secili.aktif ? "Hesabı askıya al" : "Hesabı yeniden etkinleştir")}
              </button>
              {secili.rol === "ana_yonetici" && <p className="hint m-0">{cevir("Ana Yönetici hesabı askıya alınamaz; başka bir Ana Yönetici atanmadan rolü değiştirilemez.")}</p>}
              {secili.id === benimId && secili.rol !== "ana_yonetici" && <p className="hint m-0">{cevir("Kendi hesabınızı askıya alamazsınız.")}</p>}
            </div>
          </div>
        )}
      </Cekmece>

      {/* DAVET ÇEKMECESİ */}
      <Cekmece
        acik={davetAcik}
        kapat={davetKapat}
        baslik={olusan ? "Davet oluşturuldu" : "Kullanıcı davet et"}
        aciklama={olusan ? undefined : "Davet edilen kişi bağlantıyı açıp bilgilerini kontrol eder ve şifresini belirleyerek hesabını etkinleştirir."}
        genislik={480}
        form={{
          onSubmit: (e) => {
            e.preventDefault();
            if (!olusan) davetKaydet();
          },
          noValidate: true,
        }}
        altKisim={
          olusan ? (
            <button className="btn btn-p" type="button" onClick={davetKapat}>
              {cevir("Kapat")}
            </button>
          ) : (
            <>
              <button className="btn btn-s" type="button" onClick={davetKapat} disabled={bekliyor}>
                {cevir("Vazgeç")}
              </button>
              <button className="btn btn-p" type="submit" disabled={bekliyor}>
                {cevir(bekliyor ? "Oluşturuluyor…" : "Davet Bağlantısı Oluştur")}
              </button>
            </>
          )
        }
      >
        {olusan ? (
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
            <div>
              <label className="lbl" htmlFor="d-ad">
                {cevir("Ad soyad ")}<span className="req">*</span>
              </label>
              <input id="d-ad" className="inp" value={f.ad} aria-invalid={adHata || undefined} onChange={(e) => setF({ ...f, ad: e.target.value })} />
              {adHata && <p className="errm">{cevir("Ad soyad zorunludur.")}</p>}
            </div>
            <div>
              <label className="lbl" htmlFor="d-ep">
                {cevir("E-posta ")}<span className="req">*</span>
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
        {baglanti && <KopyalaKutusu metin={baglanti.url} />}
      </Pencere>

      <Pencere
        acik={!!durumOnay}
        kapat={() => setDurumOnay(null)}
        baslik={durumOnay ? `${durumOnay.ad_soyad || durumOnay.e_posta} ${durumOnay.aktif ? "askıya alınsın mı?" : "yeniden etkinleştirilsin mi?"}` : ""}
        aciklama={
          durumOnay?.aktif
            ? "Kullanıcı giriş yapamaz. Sahiplendiği müşteri adayları ve görevler başka bir kullanıcıya devredilene kadar kendisinde kalır."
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
      {bilgi.bilesen}

    </>
  );
}
