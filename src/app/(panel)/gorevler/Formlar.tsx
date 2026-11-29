"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { Archive, ArchiveRestore, Bell, CalendarClock, Check, MessageSquare, Pencil, Plus, Send, XCircle } from "lucide-react";
import { GOREV_DURUMU, GOREV_KATEGORILERI, ONCELIK, kisaZaman, musteriNo, surecNo, tarihSaat } from "@/lib/etiketler";
import { Cekmece, Pencere } from "@/components/pencere";
import { Avatar } from "@/components/ui";
import { gorevArsiv, gorevDurum, gorevErtele, gorevKaydet, yorumEkle, yorumlariGetir, type Yorum } from "@/lib/eylemler/gorev";
import { acikMi, gecikmisMi, gorevNo, kalanSure, yerelGirdi, type GorevSatiri, type Kisi } from "./ortak";
import { cevir } from "@/lib/i18n";

type Bildir = (m: string, hata?: boolean) => void;

// ---------------------------------------------------------------------
// Neden penceresi (Beklemede, İptal ve yönetici istisnası)
// ---------------------------------------------------------------------
export function NedenPenceresi({
  baslik,
  aciklama,
  onayAdi,
  kapat,
  onayla,
}: {
  baslik: string;
  aciklama: React.ReactNode;
  onayAdi: string;
  kapat: () => void;
  onayla: (neden: string) => Promise<string | null>;
}) {
  const [neden, setNeden] = useState("");
  const [hata, setHata] = useState("");
  const [bekliyor, baslat] = useTransition();
  return (
    <Pencere
      acik
      kapat={kapat}
      baslik={baslik}
      aciklama={aciklama}
      altKisim={
        <>
          <button className="btn btn-s" type="button" onClick={kapat}>
            {cevir("Vazgeç")}
          </button>
          <button
            className="btn btn-p"
            type="button"
            disabled={bekliyor}
            onClick={() => {
              if (!neden.trim()) {
                setHata("Neden yazın.");
                return;
              }
              baslat(async () => {
                const h = await onayla(neden.trim());
                if (h) setHata(h);
              });
            }}
          >
            {cevir(bekliyor ? "Kaydediliyor…" : onayAdi)}
          </button>
        </>
      }
    >
      <label className="lbl" htmlFor="gn-n">
        {cevir("Neden ")}<span className="req">*</span>
      </label>
      <textarea id="gn-n" className="inp" value={neden} onChange={(e) => setNeden(e.target.value)} aria-invalid={!!hata} autoFocus />
      {hata && (
        <p className="errm" role="alert">
          {cevir(hata)}
        </p>
      )}
    </Pencere>
  );
}

/** Durum değişikliğini neden gerektiğinde pencereyle yürütür. */
export function useDurumDegistir(bildir: Bildir, yonetici: boolean) {
  const [pencere, setPencere] = useState<{ g: GorevSatiri; durum: string; istisna?: boolean } | null>(null);
  const [, baslat] = useTransition();

  const degistir = (g: GorevSatiri, durum: string, sonra?: () => void) => {
    if (g.durum === durum) return;
    if (durum === "beklemede" || durum === "iptal") {
      setPencere({ g, durum });
      return;
    }
    baslat(async () => {
      const s = await gorevDurum(g.id, durum);
      if ("hata" in s) {
        if (yonetici && /gerekçe yazın/.test(s.hata)) setPencere({ g, durum, istisna: true });
        else bildir(s.hata, true);
      } else {
        bildir(durum === "tamamlandi" ? "Görev tamamlandı" : `Durum: ${GOREV_DURUMU[durum]?.[0]}`);
        sonra?.();
      }
    });
  };

  const bilesen = pencere ? (
    <NedenPenceresi
      baslik={pencere.istisna ? "Açık alt görevlerle tamamla" : pencere.durum === "iptal" ? "Görevi iptal et" : "Görevi beklemeye al"}
      aciklama={
        pencere.istisna ? (
          <>
            <strong>{cevir(pencere.g.baslik)}</strong>{cevir(" görevinin tamamlanmamış alt görevleri var. Yönetici olarak gerekçe yazarak tamamlayabilirsiniz; işlem denetim kaydına alınır.")}
          </>
        ) : (
          <>
            <strong>{cevir(pencere.g.baslik)}</strong>{cevir(" için neden zorunludur. Görev ve geçmişi silinmez.")}
          </>
        )
      }
      onayAdi={pencere.istisna ? "Tamamla" : pencere.durum === "iptal" ? "İptal Et" : "Beklemeye Al"}
      kapat={() => setPencere(null)}
      onayla={async (neden) => {
        const s = await gorevDurum(pencere.g.id, pencere.durum, neden);
        if ("hata" in s) return s.hata;
        bildir(pencere.istisna ? "Görev tamamlandı" : `Durum: ${GOREV_DURUMU[pencere.durum]?.[0]}`);
        setPencere(null);
        return null;
      }}
    />
  ) : null;

  return { degistir, bilesen };
}

// ---------------------------------------------------------------------
// Yeni görev / düzenleme
// ---------------------------------------------------------------------
export function GorevFormu({
  kayit,
  ust,
  personel,
  musteriler,
  ben,
  kapat,
  bitti,
}: {
  kayit: GorevSatiri | null;
  /** Alt görev ekleniyorsa ana görev */
  ust?: GorevSatiri | null;
  personel: Kisi[];
  musteriler: Kisi[];
  ben: string;
  kapat: () => void;
  bitti: (m: string) => void;
}) {
  const altGorev = !!(ust || kayit?.ust_gorev_id);
  const [f, setF] = useState({
    baslik: kayit?.baslik ?? "",
    aciklama: kayit?.aciklama ?? "",
    sorumlu: kayit?.sorumlu_id ?? ben,
    kategori: kayit?.kategori ?? ust?.kategori ?? "",
    oncelik: kayit?.oncelik ?? ust?.oncelik ?? "normal",
    son: yerelGirdi(kayit?.son_tarih ?? null),
    hatirlatma: yerelGirdi(kayit?.hatirlatma ?? null),
    musteri: kayit?.musteri_id ?? "",
  });
  const [hata, setHata] = useState("");
  const [bekliyor, baslat] = useTransition();
  // Bağlı müşteri kullanıcının listesinde yoksa (ör. başka satışçının müşterisi) adıyla gösterilir.
  const musteriSecenekleri = kayit?.musteri_id && !musteriler.some((m) => m.id === kayit.musteri_id) ? [{ id: kayit.musteri_id, ad: kayit.musteri_adi ?? "Bağlı müşteri" }, ...musteriler] : musteriler;
  const sorumluSecenekleri = kayit?.sorumlu_id && !personel.some((p) => p.id === kayit.sorumlu_id) ? [{ id: kayit.sorumlu_id, ad: kayit.sorumlu_adi ?? "—" }, ...personel] : personel;

  return (
    <Cekmece
      acik
      kapat={kapat}
      baslik={kayit ? "Görevi Düzenle" : altGorev ? "Alt Görev Ekle" : "Yeni Görev"}
      aciklama={
        altGorev ? (
          <>
            {cevir("Ana görev: ")}<strong>{cevir(ust?.baslik ?? "—")}</strong>{cevir(". Alt görev ana görevin sorumlusu ve müşterisiyle çalışır.")}
          </>
        ) : (
          "Görev sorumlunun listesine düşer ve sorumluya bildirim gönderilir."
        )
      }
      form={{
        onSubmit: (e) => {
          e.preventDefault();
          setHata("");
          if (!f.baslik.trim()) {
            setHata("Görev başlığı yazın.");
            return;
          }
          if (f.son && f.hatirlatma && f.hatirlatma > f.son) {
            setHata("Hatırlatma zamanı son tarihten sonra olamaz.");
            return;
          }
          baslat(async () => {
            const s = await gorevKaydet({
              id: kayit?.id,
              ust_gorev_id: kayit ? undefined : (ust?.id ?? null),
              baslik: f.baslik,
              aciklama: f.aciklama,
              sorumlu_id: f.sorumlu,
              kategori: f.kategori,
              oncelik: f.oncelik,
              son_tarih: f.son,
              hatirlatma: f.hatirlatma,
              musteri_id: f.musteri,
            });
            if ("hata" in s) setHata(s.hata);
            else {
              kapat();
              bitti(kayit ? "Görev güncellendi" : altGorev ? "Alt görev eklendi" : "Görev oluşturuldu");
            }
          });
        },
      }}
      altKisim={
        <>
          <button className="btn btn-s" type="button" onClick={kapat}>
            {cevir("Vazgeç")}
          </button>
          <button className="btn btn-p" type="submit" disabled={bekliyor}>
            {cevir(bekliyor ? "Kaydediliyor…" : "Kaydet")}
          </button>
        </>
      }
    >
      <div>
        <label className="lbl" htmlFor="gf-b">
          {cevir("Başlık ")}<span className="req">*</span>
        </label>
        <input id="gf-b" className="inp" value={f.baslik} onChange={(e) => setF({ ...f, baslik: e.target.value })} placeholder={cevir("Örn. teklif dönüşünü ara")} autoFocus maxLength={200} />
      </div>
      <div>
        <label className="lbl" htmlFor="gf-a">
          {cevir("Açıklama")}
        </label>
        <textarea id="gf-a" className="inp" value={f.aciklama} onChange={(e) => setF({ ...f, aciklama: e.target.value })} />
      </div>
      {!altGorev && (
        <div>
          <label className="lbl" htmlFor="gf-s">
            {cevir("Sorumlu ")}<span className="req">*</span>
          </label>
          <select id="gf-s" className="inp" value={f.sorumlu} onChange={(e) => setF({ ...f, sorumlu: e.target.value })}>
            {sorumluSecenekleri.map((p) => (
              <option key={p.id} value={p.id}>
                {cevir(p.id === ben ? `${p.ad} (ben)` : p.ad)}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="grid gap-[18px] sm:grid-cols-2">
        <div>
          <label className="lbl" htmlFor="gf-o">
            {cevir("Öncelik")}
          </label>
          <select id="gf-o" className="inp" value={f.oncelik} onChange={(e) => setF({ ...f, oncelik: e.target.value })}>
            {Object.entries(ONCELIK).map(([k, [ad]]) => (
              <option key={k} value={k}>
                {cevir(ad)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="lbl" htmlFor="gf-k">
            {cevir("Kategori")}
          </label>
          <select id="gf-k" className="inp" value={f.kategori} onChange={(e) => setF({ ...f, kategori: e.target.value })}>
            <option value="">{cevir("Seçilmedi")}</option>
            {[...new Set([...GOREV_KATEGORILERI, ...(f.kategori ? [f.kategori] : [])])].map((k) => (
              <option key={k}>{cevir(k)}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="lbl" htmlFor="gf-t">
            {cevir("Son teslim tarihi")}
          </label>
          <input id="gf-t" type="datetime-local" className="inp" value={f.son} onChange={(e) => setF({ ...f, son: e.target.value })} />
        </div>
        <div>
          <label className="lbl" htmlFor="gf-h">
            {cevir("Hatırlatma")}
          </label>
          <input id="gf-h" type="datetime-local" className="inp" value={f.hatirlatma} onChange={(e) => setF({ ...f, hatirlatma: e.target.value })} />
        </div>
      </div>
      <p className="hint -mt-3">{cevir("Hatırlatma zamanında ve teslime 24 saatten az kaldığında sorumluya sistem içi bildirim gönderilir.")}</p>
      {!altGorev && (
        <div>
          <label className="lbl" htmlFor="gf-m">
            {cevir("İlişkili müşteri")}
          </label>
          <select id="gf-m" className="inp" value={f.musteri} onChange={(e) => setF({ ...f, musteri: e.target.value })}>
            <option value="">{cevir("Bağımsız görev")}</option>
            {musteriSecenekleri.map((m) => (
              <option key={m.id} value={m.id}>
                {cevir(m.ad)}
              </option>
            ))}
          </select>
          <p className="hint">{cevir("Müşteriye bağlı görevler müşteri kartındaki zaman çizelgesine de yazılır.")}</p>
        </div>
      )}
      {hata && (
        <p className="errm" role="alert">
          {cevir(hata)}
        </p>
      )}
    </Cekmece>
  );
}

// ---------------------------------------------------------------------
// Görev ayrıntısı: bilgiler, hızlı işlemler, alt görevler, yorumlar
// ---------------------------------------------------------------------
export function GorevDetayi({
  g,
  altlar,
  simdi,
  yonetici,
  kapat,
  duzenle,
  altEkle,
  altDuzenle,
  bildir,
}: {
  g: GorevSatiri;
  altlar: GorevSatiri[];
  simdi: number;
  yonetici: boolean;
  kapat: () => void;
  duzenle: () => void;
  altEkle: () => void;
  altDuzenle: (a: GorevSatiri) => void;
  bildir: Bildir;
}) {
  const durum = useDurumDegistir(bildir, yonetici);
  const [yorumlar, setYorumlar] = useState<Yorum[] | null>(null);
  const [yorum, setYorum] = useState("");
  const [bekliyor, baslat] = useTransition();
  const [yenile, setYenile] = useState(0);
  const acik = acikMi(g);
  const gecikti = gecikmisMi(g, simdi);
  const [oncelikAdi, oncelikSinifi] = ONCELIK[g.oncelik] ?? ["—", "t-gray"];
  const [durumAdi, durumSinifi] = GOREV_DURUMU[g.durum] ?? ["—", "t-gray"];

  useEffect(() => {
    let iptal = false;
    yorumlariGetir(g.id).then((y) => !iptal && setYorumlar(y));
    return () => {
      iptal = true;
    };
  }, [g.id, yenile]);

  const islem = (f: () => Promise<{ hata: string } | { tamam: true }>, mesaj: string) =>
    baslat(async () => {
      const s = await f();
      if ("hata" in s) bildir(s.hata, true);
      else bildir(mesaj);
    });

  const satir = (ad: string, deger: React.ReactNode) => (
    <div className="flex justify-between gap-4 border-b border-cizgi-acik py-2 text-sm last:border-0">
      <span className="text-soluk">{cevir(ad)}</span>
      <span className="text-right font-medium">{cevir(deger)}</span>
    </div>
  );

  return (
    <Cekmece
      acik
      kapat={kapat}
      genislik={560}
      baslik={g.baslik}
      aciklama={
        <span className="flex flex-wrap items-center gap-2">
          <span>{cevir(gorevNo(g.gorev_no))}</span>
          <span className={`tag ${durumSinifi}`}>{cevir(durumAdi)}</span>
          <span className={`tag ${oncelikSinifi}`}>{cevir(oncelikAdi)}</span>
          {gecikti && <span className="tag t-red">{cevir("Gecikti")}</span>}
          {g.arsiv && <span className="tag t-gray">{cevir("Arşivde")}</span>}
        </span>
      }
    >
      {(g.durum === "beklemede" || g.durum === "iptal" || (g.durum === "tamamlandi" && g.durum_gerekcesi)) && g.durum_gerekcesi && (
        <p className={`m-0 rounded-xl px-4 py-3 text-sm ${g.durum === "iptal" ? "bg-[#FBE7E5] text-hata" : "bg-altin-100 text-altin-metin"}`}>
          <strong>{cevir(g.durum === "tamamlandi" ? "Yönetici gerekçesi" : "Neden")}:</strong> {cevir(g.durum_gerekcesi)}
        </p>
      )}

      {/* Hızlı işlemler */}
      <div className="flex flex-wrap gap-2">
        {acik && (
          <button className="btn btn-p btn-sm" type="button" onClick={() => durum.degistir(g, "tamamlandi")}>
            <Check />
            {cevir("Tamamlandı")}
          </button>
        )}
        {!g.arsiv && (
          <button className="btn btn-s btn-sm" type="button" onClick={duzenle}>
            <Pencil />
            {cevir("Düzenle")}
          </button>
        )}
        {acik && (
          <>
            <button className="btn btn-s btn-sm" type="button" disabled={bekliyor} onClick={() => islem(() => gorevErtele(g.id, 1), "Teslim tarihi 1 gün ertelendi")}>
              <CalendarClock />
              {cevir("1 gün ertele")}
            </button>
            <button className="btn btn-s btn-sm" type="button" onClick={() => durum.degistir(g, "iptal")}>
              <XCircle />
              {cevir("İptal et")}
            </button>
          </>
        )}
        {!acik && (
          <button className="btn btn-s btn-sm" type="button" onClick={() => durum.degistir(g, "yapilacak")}>
            {cevir("Yeniden aç")}
          </button>
        )}
        {!g.ust_gorev_id && (
          <button
            className="btn btn-t btn-sm"
            type="button"
            disabled={bekliyor}
            onClick={() =>
              islem(async () => {
                const s = await gorevArsiv(g.id, !g.arsiv);
                if (!("hata" in s)) kapat();
                return s;
              }, g.arsiv ? "Görev arşivden çıkarıldı" : "Görev arşivlendi")
            }
          >
            {g.arsiv ? <ArchiveRestore /> : <Archive />}
            {cevir(g.arsiv ? "Arşivden çıkar" : "Arşivle")}
          </button>
        )}
      </div>

      {acik && (
        <div>
          <label className="lbl" htmlFor="gd-d">
            {cevir("Durum")}
          </label>
          <select id="gd-d" className="inp" value={g.durum} onChange={(e) => durum.degistir(g, e.target.value)}>
            {Object.entries(GOREV_DURUMU).map(([k, [ad]]) => (
              <option key={k} value={k}>
                {cevir(ad)}
              </option>
            ))}
          </select>
        </div>
      )}

      {g.aciklama && <p className="m-0 whitespace-pre-wrap text-sm leading-relaxed text-govde">{cevir(g.aciklama)}</p>}

      <div>
        {satir("Sorumlu", g.sorumlu_adi ?? "Atanmamış")}
        {satir("Kategori", g.kategori ?? "—")}
        {satir(
          "Son teslim",
          g.son_tarih ? (
            <>
              {cevir(tarihSaat(g.son_tarih))}
              {acik && <span className={`block text-xs ${gecikti ? "font-semibold text-hata" : "text-soluk"}`}>{cevir(kalanSure(g.son_tarih, simdi))}</span>}
            </>
          ) : (
            "—"
          ),
        )}
        {satir(
          "Hatırlatma",
          g.hatirlatma ? (
            <span className="inline-flex items-center gap-1.5">
              <Bell className="h-3.5 w-3.5 text-altin-600" />
              {cevir(tarihSaat(g.hatirlatma))}
            </span>
          ) : (
            "—"
          ),
        )}
        {satir(
          "Müşteri",
          g.musteri_id ? (
            g.musteri_adi ? (
              <Link href={`/musteriler/${g.musteri_id}`}>
                {cevir(g.musteri_adi)} · {cevir(musteriNo(g.musteri_no))}
              </Link>
            ) : (
              "Bağlı müşteri"
            )
          ) : (
            "Bağımsız görev"
          ),
        )}
        {g.surec_no && satir("Satış süreci", surecNo(g.surec_no))}
        {satir("Oluşturan", `${g.olusturan_adi ?? "—"} · ${tarihSaat(g.created_at)}`)}
        {satir("Son güncelleme", tarihSaat(g.updated_at))}
      </div>

      {/* Alt görevler */}
      {!g.ust_gorev_id && (
        <section>
          <div className="mb-2 flex items-center justify-between gap-3">
            <h3 className="m-0 text-[15px] font-semibold">
              {cevir("Alt görevler")}{" "}
              {g.alt_toplam > 0 && (
                <span className="text-[13px] text-soluk">
                  · {g.alt_tamam}/{g.alt_toplam}
                </span>
              )}
            </h3>
            {acik && !g.arsiv && (
              <button className="btn btn-t btn-sm" type="button" onClick={altEkle}>
                <Plus />
                {cevir("Alt Görev Ekle")}
              </button>
            )}
          </div>
          {altlar.length === 0 ? (
            <p className="m-0 text-sm text-soluk">{cevir("Alt görev yok.")}</p>
          ) : (
            <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
              {altlar.map((a) => (
                <li key={a.id} className="flex items-center gap-2.5 rounded-xl border border-cizgi px-3 py-2">
                  <input
                    type="checkbox"
                    aria-label={cevir(`${a.baslik}: tamamlandı`)}
                    className="h-[18px] w-[18px] flex-none accent-lacivert-900"
                    checked={a.durum === "tamamlandi"}
                    disabled={a.durum === "iptal"}
                    onChange={(e) => durum.degistir(a, e.target.checked ? "tamamlandi" : "yapilacak")}
                  />
                  <button type="button" className="min-w-0 flex-1 border-0 bg-transparent p-0 text-left text-sm text-metin" onClick={() => altDuzenle(a)}>
                    <span className={a.durum === "tamamlandi" || a.durum === "iptal" ? "text-soluk line-through" : "font-medium"}>{cevir(a.baslik)}</span>
                    {a.durum === "iptal" && a.durum_gerekcesi && <span className="block text-xs text-hata">{cevir("İptal: {0}", a.durum_gerekcesi)}</span>}
                    {a.son_tarih && acikMi(a) && <span className={`block text-xs ${gecikmisMi(a, simdi) ? "text-hata" : "text-soluk"}`}>{cevir(kalanSure(a.son_tarih, simdi))}</span>}
                  </button>
                  {acikMi(a) && (
                    <button className="btn btn-t btn-sm btn-ikon" type="button" aria-label={cevir(`${a.baslik}: iptal et`)} title={cevir("İptal et")} onClick={() => durum.degistir(a, "iptal")}>
                      <XCircle />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Yorumlar */}
      <section>
        <h3 className="m-0 mb-2 flex items-center gap-2 text-[15px] font-semibold">
          <MessageSquare className="h-4 w-4 text-soluk" />
          {cevir("Yorumlar")}
        </h3>
        {yorumlar === null ? (
          <p className="m-0 text-sm text-soluk">{cevir("Yükleniyor…")}</p>
        ) : yorumlar.length === 0 ? (
          <p className="m-0 text-sm text-soluk">{cevir("Henüz yorum yok.")}</p>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {yorumlar.map((y) => (
              <li key={y.id} className="flex gap-2.5">
                <Avatar ad={y.yazan ?? "?"} boyut={28} />
                <div className="min-w-0">
                  <p className="m-0 text-[13px]">
                    <strong>{cevir(y.yazan ?? "—")}</strong> <span className="text-soluk">· {cevir(kisaZaman(y.created_at, simdi))}</span>
                  </p>
                  <p className="m-0 whitespace-pre-wrap text-sm text-govde">{cevir(y.yorum)}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
        <form
          className="mt-3 flex items-start gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!yorum.trim()) return;
            baslat(async () => {
              const s = await yorumEkle(g.id, yorum);
              if ("hata" in s) bildir(s.hata, true);
              else {
                setYorum("");
                setYenile((n) => n + 1);
              }
            });
          }}
        >
          <label htmlFor="gd-y" className="sr-only-tr">
            {cevir("Yorum yaz")}
          </label>
          <textarea id="gd-y" className="inp !h-[44px] flex-1" placeholder={cevir("Yorum yazın")} value={yorum} onChange={(e) => setYorum(e.target.value)} />
          <button className="btn btn-p btn-ikon" type="submit" aria-label={cevir("Yorumu gönder")} disabled={bekliyor || !yorum.trim()}>
            <Send />
          </button>
        </form>
      </section>
      {durum.bilesen}
    </Cekmece>
  );
}
