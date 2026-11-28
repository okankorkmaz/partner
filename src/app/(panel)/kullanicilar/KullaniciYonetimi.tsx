"use client";

import { useState, useTransition } from "react";
import { Check, Copy, KeyRound, Mail, UserPlus } from "lucide-react";
import { davetBaglantisi, davetIptal, davetOlustur, kullaniciDurumu, sifreBaglantisiOlustur } from "@/lib/eylemler/kullanici";
import { ROL_ADI, tarihSaat, telefonBicim, type Rol } from "@/lib/etiketler";
import { Pencere, useBilgi } from "@/components/pencere";
import { Avatar, BosDurum } from "@/components/ui";

export type Kullanici = {
  id: string;
  ad_soyad: string;
  e_posta: string | null;
  kullanici_adi: string | null;
  telefon: string | null;
  rol: Rol;
  aktif: boolean;
  created_at: string;
};
export type Davet = { id: string; token: string; e_posta: string; rol: Rol; hitap: string | null; son_gecerlilik: string; created_at: string };
export type SifreTalebi = { id: string; e_posta: string; durum: string; token: string | null; token_son: string | null; created_at: string };

function KopyalaKutusu({ metin }: { metin: string }) {
  const [kopyalandi, setKopyalandi] = useState(false);
  return (
    <div className="flex gap-2">
      <input className="inp text-[13px]" readOnly value={metin} onFocus={(e) => e.target.select()} aria-label="Bağlantı" />
      <button
        type="button"
        className="btn btn-s"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(metin);
            setKopyalandi(true);
            setTimeout(() => setKopyalandi(false), 2000);
          } catch {}
        }}
      >
        {kopyalandi ? <Check /> : <Copy />}
        {kopyalandi ? "Kopyalandı" : "Kopyala"}
      </button>
    </div>
  );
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
  const [davetAcik, setDavetAcik] = useState(false);
  const [f, setF] = useState({ e_posta: "", rol: "satis_yoneticisi", hitap: "", ortak: "" });
  const [hata, setHata] = useState("");
  const [baglanti, setBaglanti] = useState<{ baslik: string; aciklama: string; url: string } | null>(null);
  const [durumOnay, setDurumOnay] = useState<Kullanici | null>(null);
  const [bekliyor, baslat] = useTransition();
  const bilgi = useBilgi();

  const davetKaydet = () =>
    baslat(async () => {
      setHata("");
      const s = await davetOlustur({ e_posta: f.e_posta, rol: f.rol, hitap: f.hitap, is_ortagi_id: f.ortak });
      if ("hata" in s) {
        setHata(s.hata);
        return;
      }
      setDavetAcik(false);
      setBaglanti({
        baslik: "Davet bağlantısı hazır",
        aciklama: `${f.e_posta.trim().toLowerCase()} adresine bu bağlantıyı iletin. Bağlantı 7 gün geçerlidir ve tek kullanımlıktır.`,
        url: s.veri!.baglanti,
      });
      setF({ e_posta: "", rol: "satis_yoneticisi", hitap: "", ortak: "" });
    });

  const bekleyenSifre = talepler.filter((t) => t.durum === "bekliyor").length;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Kullanıcı bölümleri" className="flex flex-wrap border-b border-cizgi">
          <button className="tab" role="tab" type="button" aria-selected={sekme === "kullanici"} onClick={() => setSekme("kullanici")}>
            Kullanıcılar <span className="text-xs text-silik">({kullanicilar.length})</span>
          </button>
          <button className="tab" role="tab" type="button" aria-selected={sekme === "davet"} onClick={() => setSekme("davet")}>
            Bekleyen Davetler <span className="text-xs text-silik">({davetler.length})</span>
          </button>
          <button className="tab" role="tab" type="button" aria-selected={sekme === "sifre"} onClick={() => setSekme("sifre")}>
            Şifre Talepleri
            {bekleyenSifre > 0 && <span className="rounded-full bg-altin-500 px-2 py-0.5 text-xs text-lacivert-900">{bekleyenSifre}</span>}
          </button>
        </div>
        <button className="btn btn-p" type="button" onClick={() => setDavetAcik(true)}>
          <UserPlus />
          Kullanıcı Davet Et
        </button>
      </div>

      <section className="card overflow-hidden">
        {sekme === "kullanici" && (
          <div className="overflow-x-auto">
            <table className="tb">
              <thead>
                <tr>
                  <th>Ad Soyad</th>
                  <th>E-posta / kullanıcı adı</th>
                  <th>Telefon</th>
                  <th>Rol</th>
                  <th>Durum</th>
                  <th>Kayıt</th>
                  <th>
                    <span className="sr-only-tr">İşlem</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {kullanicilar.map((k) => {
                  const yonetilebilir = k.id !== benimId && (anaYonetici || k.rol !== "ana_yonetici");
                  return (
                    <tr key={k.id}>
                      <td>
                        <span className="flex items-center gap-2.5">
                          <Avatar ad={k.ad_soyad || "?"} boyut={32} />
                          <span className="font-semibold">{k.ad_soyad || "—"}</span>
                          {k.id === benimId && <span className="lt">Siz</span>}
                        </span>
                      </td>
                      <td>
                        {k.e_posta ?? "—"}
                        {k.kullanici_adi && <div className="text-xs text-soluk">@{k.kullanici_adi}</div>}
                      </td>
                      <td>{k.telefon ? telefonBicim(k.telefon) : "—"}</td>
                      <td>
                        <span className={`tag ${k.rol === "ana_yonetici" ? "t-navy" : k.rol === "yonetici" ? "t-gold" : k.rol === "berber" ? "t-blue" : "t-gray"}`}>{ROL_ADI[k.rol]}</span>
                      </td>
                      <td>
                        <span className={`tag ${k.aktif ? "t-green" : "t-red"}`}>{k.aktif ? "Aktif" : "Pasif"}</span>
                      </td>
                      <td>{tarihSaat(k.created_at).slice(0, 10)}</td>
                      <td className="text-right">
                        {yonetilebilir && (
                          <button className="btn btn-t btn-sm" type="button" onClick={() => setDurumOnay(k)}>
                            {k.aktif ? "Pasife al" : "Etkinleştir"}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {sekme === "davet" &&
          (davetler.length === 0 ? (
            <BosDurum baslik="Bekleyen davet yok" aciklama="Yeni kullanıcıları e-posta adresleriyle davet edin." ikon={<Mail className="h-[26px] w-[26px]" />} />
          ) : (
            <div className="overflow-x-auto">
              <table className="tb">
                <thead>
                  <tr>
                    <th>E-posta</th>
                    <th>Rol</th>
                    <th>Gönderim</th>
                    <th>Geçerlilik</th>
                    <th>
                      <span className="sr-only-tr">İşlem</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {davetler.map((d) => {
                    const doldu = new Date(d.son_gecerlilik).getTime() < simdi;
                    return (
                      <tr key={d.id}>
                        <td className="font-semibold">{d.e_posta}</td>
                        <td>{ROL_ADI[d.rol]}</td>
                        <td>{tarihSaat(d.created_at)}</td>
                        <td>{doldu ? <span className="tag t-red">Süresi doldu</span> : tarihSaat(d.son_gecerlilik)}</td>
                        <td className="text-right">
                          <span className="inline-flex gap-1.5">
                            {!doldu && (
                              <button
                                className="btn btn-s btn-sm"
                                type="button"
                                onClick={() =>
                                  baslat(async () => {
                                    const url = await davetBaglantisi(d.token);
                                    setBaglanti({ baslik: "Davet bağlantısı", aciklama: `${d.e_posta} için davet bağlantısı.`, url });
                                  })
                                }
                              >
                                <Copy />
                                Bağlantı
                              </button>
                            )}
                            <button
                              className="btn btn-t btn-sm"
                              type="button"
                              disabled={bekliyor}
                              onClick={() =>
                                baslat(async () => {
                                  const s = await davetIptal(d.id);
                                  bilgi.goster("hata" in s ? s.hata : "Davet iptal edildi");
                                })
                              }
                            >
                              İptal et
                            </button>
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ))}

        {sekme === "sifre" &&
          (talepler.length === 0 ? (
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
                    <th>E-posta</th>
                    <th>Talep zamanı</th>
                    <th>Durum</th>
                    <th>
                      <span className="sr-only-tr">İşlem</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {talepler.map((t) => (
                    <tr key={t.id}>
                      <td className="font-semibold">{t.e_posta}</td>
                      <td>{tarihSaat(t.created_at)}</td>
                      <td>
                        {t.durum === "bekliyor" ? (
                          <span className="tag t-orange">Bağlantı bekliyor</span>
                        ) : (
                          <span className="tag t-blue">Bağlantı hazır · {t.token_son ? tarihSaat(t.token_son) : ""}&apos;e kadar</span>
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
                          {t.durum === "bekliyor" ? "Bağlantı oluştur" : "Yeni bağlantı"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
      </section>

      {/* DAVET PENCERESİ */}
      <Pencere
        acik={davetAcik}
        kapat={() => !bekliyor && setDavetAcik(false)}
        baslik="Kullanıcı davet et"
        aciklama="Davet edilen kişi bağlantıyı açıp ad, telefon ve şifresini belirleyerek hesabını etkinleştirir."
        genislik={500}
        altKisim={
          <>
            <button className="btn btn-s" type="button" onClick={() => setDavetAcik(false)} disabled={bekliyor}>
              Vazgeç
            </button>
            <button className="btn btn-p" type="button" onClick={davetKaydet} disabled={bekliyor}>
              {bekliyor ? "Oluşturuluyor…" : "Davet Bağlantısı Oluştur"}
            </button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <div>
            <label className="lbl" htmlFor="d-ep">
              E-posta adresi <span className="req">*</span>
            </label>
            <input id="d-ep" className="inp" type="email" value={f.e_posta} onChange={(e) => setF({ ...f, e_posta: e.target.value })} placeholder="ornek@klinik.com" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="lbl" htmlFor="d-rol">
                Rol <span className="req">*</span>
              </label>
              <select id="d-rol" className="inp" value={f.rol} onChange={(e) => setF({ ...f, rol: e.target.value })}>
                <option value="satis_yoneticisi">{ROL_ADI.satis_yoneticisi}</option>
                {anaYonetici && <option value="yonetici">{ROL_ADI.yonetici}</option>}
                <option value="berber">{ROL_ADI.berber}</option>
              </select>
            </div>
            <div>
              <label className="lbl" htmlFor="d-hi">
                Hitap
              </label>
              <select id="d-hi" className="inp" value={f.hitap} onChange={(e) => setF({ ...f, hitap: e.target.value })}>
                <option value="">Belirtilmedi</option>
                <option value="Bey">Bey</option>
                <option value="Hanım">Hanım</option>
              </select>
            </div>
          </div>
          {f.rol === "berber" && (
            <div>
              <label className="lbl" htmlFor="d-io">
                İş ortağı kaydı <span className="req">*</span>
              </label>
              <select id="d-io" className="inp" value={f.ortak} onChange={(e) => setF({ ...f, ortak: e.target.value })}>
                <option value="">Seçin</option>
                {ortaklar.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.ad}
                  </option>
                ))}
              </select>
              <p className="hint">{ortaklar.length === 0 ? "Hesabı olmayan iş ortağı kaydı yok. Önce İş Ortakları ekranından kayıt oluşturun." : "Hesap bu iş ortağı kaydına bağlanır."}</p>
            </div>
          )}
          {hata && (
            <p className="errm m-0" role="alert">
              {hata}
            </p>
          )}
        </div>
      </Pencere>

      <Pencere
        acik={!!baglanti}
        kapat={() => setBaglanti(null)}
        baslik={baglanti?.baslik ?? ""}
        aciklama={baglanti?.aciklama}
        genislik={560}
        altKisim={
          <button className="btn btn-p" type="button" onClick={() => setBaglanti(null)}>
            Tamam
          </button>
        }
      >
        {baglanti && <KopyalaKutusu metin={baglanti.url} />}
      </Pencere>

      <Pencere
        acik={!!durumOnay}
        kapat={() => setDurumOnay(null)}
        baslik={durumOnay ? `${durumOnay.ad_soyad || durumOnay.e_posta} ${durumOnay.aktif ? "pasife alınsın mı?" : "etkinleştirilsin mi?"}` : ""}
        aciklama={durumOnay?.aktif ? "Kullanıcı sisteme giriş yapamaz. Kayıtları ve geçmişi korunur." : "Kullanıcı rolüne uygun ekranlarla sisteme giriş yapabilir."}
        altKisim={
          <>
            <button className="btn btn-s" type="button" onClick={() => setDurumOnay(null)}>
              Vazgeç
            </button>
            <button
              className={`btn ${durumOnay?.aktif ? "btn-d" : "btn-p"}`}
              type="button"
              disabled={bekliyor}
              onClick={() =>
                baslat(async () => {
                  if (!durumOnay) return;
                  const s = await kullaniciDurumu(durumOnay.id, !durumOnay.aktif);
                  setDurumOnay(null);
                  bilgi.goster("hata" in s ? s.hata : durumOnay.aktif ? "Kullanıcı pasife alındı" : "Kullanıcı etkinleştirildi");
                })
              }
            >
              {durumOnay?.aktif ? "Pasife Al" : "Etkinleştir"}
            </button>
          </>
        }
      />
      {bilgi.bilesen}
    </>
  );
}
