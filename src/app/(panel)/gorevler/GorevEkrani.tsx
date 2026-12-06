"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AlertTriangle, Archive, Bell, CalendarDays, ChevronLeft, ChevronRight, Columns3, List, MessageSquare, Plus, Search, X } from "lucide-react";
import { GOREV_DURUMU, GOREV_KATEGORILERI, ONCELIK, gunKodu, tarihSaat } from "@/lib/etiketler";
import { Pencere } from "@/components/pencere";
import { Avatar, BosDurum, SayfaBasligi } from "@/components/ui";
import { MenuIkonu } from "@/components/Ikon";
import { gorevToplu, gorunumKaydet } from "@/lib/eylemler/gorev";
import { acikMi, gecikmisMi, gorevNo, kalanSure, type GorevSatiri, type Gorunum, type Kisi } from "./ortak";
import { GorevDetayi, GorevFormu, useDurumDegistir } from "./Formlar";
import { cevir } from "@/lib/i18n";

const ONCELIK_RENK: Record<string, string> = { yuksek: "#B42318", normal: "#1E4FB8", dusuk: "#8A93A6" };
const ONCELIK_SIRA: Record<string, number> = { yuksek: 0, normal: 1, dusuk: 2 };
const AY_UZUN = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
const GUN_KISA = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
const gunEkle = (gun: string, n: number) => new Date(Date.parse(`${gun}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const haftaGunu = (gun: string) => (new Date(`${gun}T12:00:00Z`).getUTCDay() + 6) % 7;

const SAYFA = 25;

export function GorevEkrani({
  gorevler,
  personel,
  musteriler,
  ben,
  yonetici,
  ilkGorunum,
  simdi,
  arsiv,
  acikGorev,
  yeniAc,
}: {
  gorevler: GorevSatiri[];
  personel: Kisi[];
  musteriler: Kisi[];
  ben: string;
  yonetici: boolean;
  ilkGorunum: Gorunum;
  simdi: number;
  arsiv: boolean;
  acikGorev: string | null;
  yeniAc: boolean;
}) {
  const router = useRouter();
  const yol = usePathname();
  const [gorunum, setGorunum] = useState<Gorunum>(ilkGorunum);
  const [q, setQ] = useState("");
  const [kapsam, setKapsam] = useState("");
  const [sorumlu, setSorumlu] = useState("");
  const [kategori, setKategori] = useState("");
  const [oncelik, setOncelik] = useState("");
  const [durumF, setDurumF] = useState("acik");
  const [geciken, setGeciken] = useState(false);
  const [sayfa, setSayfa] = useState(1);
  const [secili, setSecili] = useState<string | null>(acikGorev);
  const [form, setForm] = useState<{ kayit: GorevSatiri | null; ust?: GorevSatiri | null } | null>(yeniAc ? { kayit: null } : null);
  const [isaretli, setIsaretli] = useState<Set<string>>(new Set());
  const [toplu, setToplu] = useState<{ alan: "durum" | "sorumlu_id" | "oncelik"; deger: string } | null>(null);
  const [mesaj, setMesaj] = useState<{ m: string; hata?: boolean } | null>(null);
  const [surukle, setSurukle] = useState<string | null>(null);
  const [uzerinde, setUzerinde] = useState<string | null>(null);
  const [ay, setAy] = useState(gunKodu(simdi).slice(0, 7));

  useEffect(() => {
    if (!mesaj) return;
    const z = setTimeout(() => setMesaj(null), 4000);
    return () => clearTimeout(z);
  }, [mesaj]);
  const bildir = (m: string, hata?: boolean) => setMesaj({ m, hata });
  const durum = useDurumDegistir(bildir, yonetici);

  // Bildirimden gelen ?g= ve ?yeni= parametreleri bir kez kullanılır.
  useEffect(() => {
    if (acikGorev || yeniAc) router.replace(arsiv ? `${yol}?arsiv=1` : yol, { scroll: false });
  }, [acikGorev, yeniAc, arsiv, yol, router]);

  const gorunumSec = (g: Gorunum) => {
    setGorunum(g);
    gorunumKaydet(g);
  };

  const anaGorevler = useMemo(() => gorevler.filter((g) => !g.ust_gorev_id), [gorevler]);
  const altlari = (id: string) => gorevler.filter((g) => g.ust_gorev_id === id).sort((a, b) => (a.created_at < b.created_at ? -1 : 1));

  const norm = (x: string) => x.toLocaleLowerCase("tr-TR");
  // Durum dışındaki filtreler (pano sütunları durumları zaten gösterir)
  const temel = anaGorevler.filter(
    (g) =>
      (!kapsam || (kapsam === "bana" ? g.sorumlu_id === ben : g.olusturan_id === ben)) &&
      (!sorumlu || g.sorumlu_id === sorumlu) &&
      (!kategori || g.kategori === kategori) &&
      (!oncelik || g.oncelik === oncelik) &&
      (!geciken || gecikmisMi(g, simdi)) &&
      (!q || norm(`${g.baslik} ${g.musteri_adi ?? ""} ${gorevNo(g.gorev_no)} ${g.gorev_no}`).includes(norm(q.trim()))),
  );
  const listede = temel
    .filter((g) => (durumF === "acik" ? acikMi(g) : !durumF || g.durum === durumF))
    .sort((a, b) => {
      const ak = acikMi(a) ? 0 : 1;
      const bk = acikMi(b) ? 0 : 1;
      if (ak !== bk) return ak - bk;
      const at = a.son_tarih ?? "9999";
      const bt = b.son_tarih ?? "9999";
      if (at !== bt) return at < bt ? -1 : 1;
      return ONCELIK_SIRA[a.oncelik] - ONCELIK_SIRA[b.oncelik];
    });
  const sayfaSayisi = Math.max(1, Math.ceil(listede.length / SAYFA));
  const sayfadakiler = listede.slice((sayfa - 1) * SAYFA, sayfa * SAYFA);

  const acikSayisi = temel.filter(acikMi).length;
  const gecikenSayisi = temel.filter((g) => gecikmisMi(g, simdi)).length;
  const bugun = gunKodu(simdi);
  const bugunSayisi = temel.filter((g) => acikMi(g) && g.son_tarih && gunKodu(g.son_tarih) === bugun).length;

  const secilenKayit = gorevler.find((g) => g.id === secili) ?? null;
  const filtreVar = !!(q || kapsam || sorumlu || kategori || oncelik || geciken || durumF !== "acik");
  const temizle = () => {
    setQ("");
    setKapsam("");
    setSorumlu("");
    setKategori("");
    setOncelik("");
    setDurumF("acik");
    setGeciken(false);
    setSayfa(1);
  };

  const isaretle = (id: string, v: boolean) =>
    setIsaretli((s) => {
      const y = new Set(s);
      if (v) y.add(id);
      else y.delete(id);
      return y;
    });
  const sayfaTumu = sayfadakiler.length > 0 && sayfadakiler.every((g) => isaretli.has(g.id));

  const kategoriler = [...new Set([...GOREV_KATEGORILERI, ...anaGorevler.map((g) => g.kategori).filter(Boolean)])] as string[];

  // -------------------------------------------------------------------
  // Görev kartı (pano ve takvimde ortak)
  // -------------------------------------------------------------------
  const kart = (g: GorevSatiri, suruklenebilir: boolean) => {
    const gecikti = gecikmisMi(g, simdi);
    return (
      <article
        key={g.id}
        draggable={suruklenebilir}
        onDragStart={(e) => {
          try {
            e.dataTransfer.setData("text/plain", g.id);
            e.dataTransfer.effectAllowed = "move";
          } catch {}
          setSurukle(g.id);
        }}
        onDragEnd={() => {
          setSurukle(null);
          setUzerinde(null);
        }}
        className={`rounded-xl border bg-white p-3 shadow-kart ${suruklenebilir ? "cursor-grab active:cursor-grabbing" : ""} ${gecikti ? "border-[#F2C4BF]" : "border-cizgi"}`}
        style={{ opacity: surukle === g.id ? 0.45 : 1, borderLeft: `4px solid ${ONCELIK_RENK[g.oncelik] ?? "#8A93A6"}` }}
      >
        <button type="button" draggable={false} className="block w-full border-0 bg-transparent p-0 text-left text-sm font-bold text-metin hover:underline" onClick={() => setSecili(g.id)}>
          {cevir(g.baslik)}
        </button>
        {g.musteri_adi && <div className="mt-0.5 truncate text-xs text-ikincil">{cevir(g.musteri_adi)}</div>}
        {(g.durum === "beklemede" || g.durum === "iptal") && g.durum_gerekcesi && (
          <div className={`mt-1 truncate text-xs ${g.durum === "iptal" ? "text-hata" : "text-altin-metin"}`} title={cevir(g.durum_gerekcesi)}>
            {cevir(g.durum_gerekcesi)}
          </div>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
          {g.son_tarih && <span className={gecikti ? "font-semibold text-hata" : "text-soluk"}>{cevir(acikMi(g) ? kalanSure(g.son_tarih, simdi) : tarihSaat(g.son_tarih).slice(0, 10))}</span>}
          {g.alt_toplam > 0 && (
            <span className="text-soluk" title={cevir("Tamamlanan / toplam alt görev")}>
              ☑ {g.alt_tamam}/{g.alt_toplam}
            </span>
          )}
          {g.yorum_sayisi > 0 && (
            <span className="inline-flex items-center gap-1 text-soluk">
              <MessageSquare className="h-3 w-3" />
              {g.yorum_sayisi}
            </span>
          )}
          {g.hatirlatma && acikMi(g) && <Bell className="h-3 w-3 text-altin-600" aria-label="Hatırlatma kurulu" />}
        </div>
        <div className="mt-2 flex items-center justify-between gap-2 border-t border-cizgi-acik pt-2">
          <span className="flex min-w-0 items-center gap-1.5">
            {g.sorumlu_adi ? <Avatar ad={g.sorumlu_adi} boyut={22} /> : <span className="h-[22px] w-[22px] rounded-full border border-dashed border-silik" title={cevir("Atanmamış")} />}
            <span className="truncate text-xs text-soluk">{cevir(g.sorumlu_adi ?? "Atanmamış")}</span>
          </span>
          {g.kategori && <span className="truncate text-[11px] text-silik">{cevir(g.kategori)}</span>}
        </div>
      </article>
    );
  };

  // -------------------------------------------------------------------
  // Takvim (ay görünümü, son teslim tarihine göre)
  // -------------------------------------------------------------------
  const ayBasi = `${ay}-01`;
  const takvimBas = gunEkle(ayBasi, -haftaGunu(ayBasi));
  const sonrakiAyBasi = gunEkle(ayBasi, 32).slice(0, 8) + "01";
  const takvimSon = gunEkle(sonrakiAyBasi, (7 - haftaGunu(sonrakiAyBasi)) % 7);
  const takvimGunleri = Array.from({ length: Math.round((Date.parse(`${takvimSon}T12:00:00Z`) - Date.parse(`${takvimBas}T12:00:00Z`)) / 86400000) }, (_, i) => gunEkle(takvimBas, i));
  const takvimde = listede.filter((g) => g.son_tarih);
  const tarihsiz = listede.filter((g) => !g.son_tarih).length;

  return (
    <>
      <SayfaBasligi
        baslik={arsiv ? "Arşivlenen Görevler" : "Görevler"}
        aciklama={
          arsiv ? (
            "Arşivlenen görevler listelerde görünmez; geçmişleri korunur."
          ) : (
            <>
              {acikSayisi}{cevir(" açık görev")}
              {gecikenSayisi > 0 && <span className="font-semibold text-hata">{cevir(" · {0} gecikmiş", gecikenSayisi)}</span>}
              {bugunSayisi > 0 && <>{cevir(" · {0} bugün teslim", bugunSayisi)}</>}
            </>
          )
        }
        konum={[{ ad: "Ana Sayfa", yol: "/" }, ...(arsiv ? [{ ad: "Görevler", yol: "/gorevler" }, { ad: "Arşiv" }] : [{ ad: "Görevler" }])]}
      >
        {arsiv ? (
          <Link className="btn btn-s" href="/gorevler">
            {cevir("Görevlere Dön")}
          </Link>
        ) : (
          <>
            <Link className="btn btn-t" href="/gorevler?arsiv=1">
              <Archive />
              {cevir("Arşiv")}
            </Link>
            <button className="btn btn-p" type="button" onClick={() => setForm({ kayit: null })}>
              <Plus />
              {cevir("Yeni Görev")}
            </button>
          </>
        )}
      </SayfaBasligi>

      <section className="card overflow-visible">
        <div className="flex flex-wrap items-center gap-2.5 border-b border-cizgi px-4 py-3.5">
          <div className="relative max-w-[280px] flex-[1_1_200px]">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-soluk" aria-hidden="true" />
            <input
              className="inp pl-9"
              aria-label={cevir("Görevlerde ara")}
              placeholder={cevir("Görev, hasta veya no")}
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setSayfa(1);
              }}
            />
          </div>
          <label htmlFor="gr-kp" className="sr-only-tr">
            {cevir("Kapsam")}
          </label>
          <select id="gr-kp" className="inp w-auto min-w-[160px]" value={kapsam} onChange={(e) => (setKapsam(e.target.value), setSayfa(1))}>
            <option value="">{cevir(yonetici ? "Tüm görevler" : "Bana atanan ve oluşturduklarım")}</option>
            <option value="bana">{cevir("Bana atananlar")}</option>
            <option value="olusturdugum">{cevir("Oluşturduklarım")}</option>
          </select>
          {yonetici && (
            <>
              <label htmlFor="gr-s" className="sr-only-tr">
                {cevir("Sorumlu")}
              </label>
              <select id="gr-s" className="inp w-auto min-w-[160px]" value={sorumlu} onChange={(e) => (setSorumlu(e.target.value), setSayfa(1))}>
                <option value="">{cevir("Tüm sorumlular")}</option>
                {personel.map((p) => (
                  <option key={p.id} value={p.id}>
                    {cevir(p.ad)}
                  </option>
                ))}
              </select>
            </>
          )}
          <label htmlFor="gr-k" className="sr-only-tr">
            {cevir("Kategori")}
          </label>
          <select id="gr-k" className="inp w-auto min-w-[140px]" value={kategori} onChange={(e) => (setKategori(e.target.value), setSayfa(1))}>
            <option value="">{cevir("Tüm kategoriler")}</option>
            {kategoriler.map((k) => (
              <option key={k}>{cevir(k)}</option>
            ))}
          </select>
          <label htmlFor="gr-o" className="sr-only-tr">
            {cevir("Öncelik")}
          </label>
          <select id="gr-o" className="inp w-auto min-w-[130px]" value={oncelik} onChange={(e) => (setOncelik(e.target.value), setSayfa(1))}>
            <option value="">{cevir("Tüm öncelikler")}</option>
            {Object.entries(ONCELIK).map(([k, [ad]]) => (
              <option key={k} value={k}>
                {cevir(ad)}
              </option>
            ))}
          </select>
          {gorunum !== "pano" && (
            <>
              <label htmlFor="gr-d" className="sr-only-tr">
                {cevir("Durum")}
              </label>
              <select id="gr-d" className="inp w-auto min-w-[140px]" value={durumF} onChange={(e) => (setDurumF(e.target.value), setSayfa(1))}>
                <option value="acik">{cevir("Açık görevler")}</option>
                <option value="">{cevir("Tüm durumlar")}</option>
                {Object.entries(GOREV_DURUMU).map(([k, [ad]]) => (
                  <option key={k} value={k}>
                    {cevir(ad)}
                  </option>
                ))}
              </select>
            </>
          )}
          <label className="flex min-h-10 cursor-pointer items-center gap-2 text-[13px] font-semibold text-ikincil">
            <input type="checkbox" className="h-4 w-4 accent-lacivert-900" checked={geciken} onChange={(e) => (setGeciken(e.target.checked), setSayfa(1))} />
            {cevir("Yalnızca gecikenler")}
          </label>
          {filtreVar && (
            <button className="btn btn-t btn-sm" type="button" onClick={temizle}>
              <X />
              {cevir("Temizle")}
            </button>
          )}
          <span className="flex-1" />
          <div role="group" aria-label={cevir("Görünüm")} className="flex max-w-full overflow-x-auto rounded-[10px] border border-girdi bg-white">
            {(
              [
                ["liste", "Liste", List],
                ["pano", "Pano", Columns3],
                ["takvim", "Takvim", CalendarDays],
              ] as const
            ).map(([k, ad, Ik]) => (
              <button
                key={k}
                type="button"
                aria-pressed={gorunum === k}
                onClick={() => gorunumSec(k)}
                className={`flex h-9 items-center gap-1.5 border-0 px-3.5 text-[13px] font-semibold ${gorunum === k ? "bg-lacivert-900 text-white" : "bg-white text-lacivert-600"}`}
              >
                <Ik className="h-4 w-4" />
                {cevir(ad)}
              </button>
            ))}
          </div>
        </div>

        {/* LİSTE */}
        {gorunum === "liste" &&
          (listede.length === 0 ? (
            anaGorevler.length === 0 ? (
              <BosDurum baslik={arsiv ? "Arşivde görev yok" : "Henüz görev yok"} aciklama="Yapılacak işleri görev olarak ekleyin; sorumluya bildirim gider." ikon={<MenuIkonu ad="gorevler" className="h-[26px] w-[26px]" />}>
                {!arsiv && (
                  <button className="btn btn-p" type="button" onClick={() => setForm({ kayit: null })}>
                    <Plus />
                    {cevir("Yeni Görev")}
                  </button>
                )}
              </BosDurum>
            ) : (
              <BosDurum baslik="Bu filtrelerle görev yok" aciklama="Filtreleri temizleyin veya farklı bir durum seçin." />
            )
          ) : (
            <>
              {isaretli.size > 0 && (
                <div className="flex flex-wrap items-center gap-2.5 border-b border-cizgi bg-altin-100 px-4 py-2.5 text-[13px]">
                  <strong>{cevir("{0} görev seçildi", isaretli.size)}</strong>
                  <select
                    aria-label={cevir("Toplu durum değiştir")}
                    className="inp h-9 w-auto"
                    value=""
                    onChange={(e) => e.target.value && setToplu({ alan: "durum", deger: e.target.value })}
                  >
                    <option value="">{cevir("Durum değiştir…")}</option>
                    {Object.entries(GOREV_DURUMU).map(([k, [ad]]) => (
                      <option key={k} value={k}>
                        {cevir(ad)}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label={cevir("Toplu sorumlu değiştir")}
                    className="inp h-9 w-auto"
                    value=""
                    onChange={(e) => e.target.value && setToplu({ alan: "sorumlu_id", deger: e.target.value })}
                  >
                    <option value="">{cevir("Sorumlu değiştir…")}</option>
                    {personel.map((p) => (
                      <option key={p.id} value={p.id}>
                        {cevir(p.ad)}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label={cevir("Toplu öncelik değiştir")}
                    className="inp h-9 w-auto"
                    value=""
                    onChange={(e) => e.target.value && setToplu({ alan: "oncelik", deger: e.target.value })}
                  >
                    <option value="">{cevir("Öncelik değiştir…")}</option>
                    {Object.entries(ONCELIK).map(([k, [ad]]) => (
                      <option key={k} value={k}>
                        {cevir(ad)}
                      </option>
                    ))}
                  </select>
                  <button className="btn btn-t btn-sm" type="button" onClick={() => setIsaretli(new Set())}>
                    {cevir("Seçimi kaldır")}
                  </button>
                </div>
              )}
              <div className="overflow-x-auto">
                <table className="tb">
                  <thead>
                    <tr>
                      <th className="w-10">
                        <input
                          type="checkbox"
                          aria-label={cevir("Bu sayfadaki tüm görevleri seç")}
                          className="h-4 w-4 accent-lacivert-900"
                          checked={sayfaTumu}
                          onChange={(e) => sayfadakiler.forEach((g) => isaretle(g.id, e.target.checked))}
                        />
                      </th>
                      <th>{cevir("Görev")}</th>
                      <th>{cevir("Sorumlu")}</th>
                      <th>{cevir("Kategori")}</th>
                      <th>{cevir("Öncelik")}</th>
                      <th>{cevir("Durum")}</th>
                      <th>{cevir("Son teslim")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sayfadakiler.map((g) => {
                      const [oa, os] = ONCELIK[g.oncelik] ?? ["—", "t-gray"];
                      const [da, ds] = GOREV_DURUMU[g.durum] ?? ["—", "t-gray"];
                      const gecikti = gecikmisMi(g, simdi);
                      return (
                        <tr key={g.id} className="cursor-pointer" onClick={() => setSecili(g.id)}>
                          <td onClick={(e) => e.stopPropagation()}>
                            <input type="checkbox" aria-label={cevir(`${g.baslik}: seç`)} className="h-4 w-4 accent-lacivert-900" checked={isaretli.has(g.id)} onChange={(e) => isaretle(g.id, e.target.checked)} />
                          </td>
                          <td className="max-w-[360px]">
                            <span className="flex items-start gap-2">
                              {acikMi(g) && (
                                <input
                                  type="checkbox"
                                  aria-label={cevir(`${g.baslik}: tamamlandı olarak işaretle`)}
                                  title={cevir("Tamamlandı olarak işaretle")}
                                  className="mt-0.5 h-[18px] w-[18px] flex-none rounded-full accent-lacivert-900"
                                  checked={false}
                                  onClick={(e) => e.stopPropagation()}
                                  onChange={() => durum.degistir(g, "tamamlandi")}
                                />
                              )}
                              <span className="min-w-0">
                                <button type="button" className={`border-0 bg-transparent p-0 text-left font-semibold ${acikMi(g) ? "text-metin" : "text-soluk line-through"}`} onClick={() => setSecili(g.id)}>
                                  {cevir(g.baslik)}
                                </button>
                                <span className="flex flex-wrap items-center gap-x-2 text-xs font-normal text-soluk">
                                  <span>{cevir(gorevNo(g.gorev_no))}</span>
                                  {g.musteri_id && g.musteri_adi && (
                                    <Link href={`/musteriler/${g.musteri_id}`} onClick={(e) => e.stopPropagation()}>
                                      {cevir(g.musteri_adi)}
                                    </Link>
                                  )}
                                  {g.alt_toplam > 0 && <span title={cevir("Tamamlanan / toplam alt görev")}>☑ {g.alt_tamam}/{g.alt_toplam}</span>}
                                  {g.yorum_sayisi > 0 && (
                                    <span className="inline-flex items-center gap-1">
                                      <MessageSquare className="h-3 w-3" />
                                      {g.yorum_sayisi}
                                    </span>
                                  )}
                                  {g.hatirlatma && acikMi(g) && <Bell className="h-3 w-3 text-altin-600" aria-label="Hatırlatma kurulu" />}
                                </span>
                              </span>
                            </span>
                          </td>
                          <td>{cevir(g.sorumlu_adi) ?? <span className="text-soluk">{cevir("Atanmamış")}</span>}</td>
                          <td className="text-[13px] text-ikincil">{cevir(g.kategori ?? "—")}</td>
                          <td>
                            <span className={`tag ${os}`}>{cevir(oa)}</span>
                          </td>
                          <td>
                            <span className={`tag ${ds}`} title={cevir(g.durum_gerekcesi ?? undefined)}>
                              {cevir(da)}
                            </span>
                          </td>
                          <td className="whitespace-nowrap tabular-nums">
                            {g.son_tarih ? (
                              <>
                                <span className={gecikti ? "font-semibold text-hata" : ""}>
                                  {gecikti && <AlertTriangle className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />}
                                  {cevir(tarihSaat(g.son_tarih))}
                                </span>
                                {acikMi(g) && <span className={`block text-xs ${gecikti ? "text-hata" : "text-soluk"}`}>{cevir(kalanSure(g.son_tarih, simdi))}</span>}
                              </>
                            ) : (
                              <span className="text-soluk">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-[13px] text-soluk">
                <span>
                  {cevir("{0} görev gösteriliyor · toplam {1}", sayfadakiler.length, listede.length)}
                </span>
                {sayfaSayisi > 1 && (
                  <nav aria-label={cevir("Sayfalama")} className="flex items-center gap-1">
                    <button className="btn btn-s btn-sm" type="button" disabled={sayfa === 1} onClick={() => setSayfa(sayfa - 1)}>
                      {cevir("Önceki")}
                    </button>
                    {Array.from({ length: sayfaSayisi }, (_, i) => i + 1)
                      .filter((s) => s === 1 || s === sayfaSayisi || Math.abs(s - sayfa) <= 1)
                      .map((s) => (
                        <button key={s} className={`btn btn-sm ${s === sayfa ? "btn-p" : "btn-t"}`} type="button" aria-current={s === sayfa ? "page" : undefined} onClick={() => setSayfa(s)}>
                          {s}
                        </button>
                      ))}
                    <button className="btn btn-s btn-sm" type="button" disabled={sayfa === sayfaSayisi} onClick={() => setSayfa(sayfa + 1)}>
                      {cevir("Sonraki")}
                    </button>
                  </nav>
                )}
              </div>
            </>
          ))}

        {/* PANO */}
        {gorunum === "pano" && (
          <div className="overflow-x-auto p-3">
            <div className="flex min-w-max items-start gap-3">
              {Object.entries(GOREV_DURUMU).map(([k, [ad]]) => {
                const kolon = temel.filter((g) => g.durum === k);
                const sicak = uzerinde === k && !!surukle;
                return (
                  <section
                    key={k}
                    aria-label={cevir(ad)}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (uzerinde !== k) setUzerinde(k);
                    }}
                    onDragLeave={() => setUzerinde(null)}
                    onDrop={(e) => {
                      e.preventDefault();
                      const g = gorevler.find((x) => x.id === surukle);
                      setUzerinde(null);
                      setSurukle(null);
                      if (g) durum.degistir(g, k);
                    }}
                    className="flex w-[248px] flex-none flex-col gap-2 rounded-[14px] border-2 p-2.5"
                    style={{ background: sicak ? "#FFF8EB" : k === "iptal" ? "#FBF3F2" : "#EBEDF2", borderColor: sicak ? "#C9A86A" : "transparent" }}
                  >
                    <header className="flex items-center justify-between gap-2 px-1 pt-0.5">
                      <span className="text-[13px] font-bold">{cevir(ad)}</span>
                      <span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-ikincil">{kolon.length}</span>
                    </header>
                    {kolon.map((g) => kart(g, !arsiv))}
                    {kolon.length === 0 && <p className="m-0 rounded-[10px] border border-dashed border-girdi px-2 py-5 text-center text-xs text-silik">{cevir("Görev yok · buraya bırakın")}</p>}
                  </section>
                );
              })}
            </div>
            <p className="m-0 mt-2 px-1 text-xs text-soluk">{cevir("Kartı başka bir sütuna sürükleyerek durumunu değiştirin. Beklemede ve İptal Edildi için neden istenir.")}</p>
          </div>
        )}

        {/* TAKVİM */}
        {gorunum === "takvim" && (
          <>
            <div className="flex flex-wrap items-center gap-2 border-b border-[#EEF0F4] px-4 py-2.5">
              <button className="btn btn-s btn-sm btn-ikon" type="button" aria-label={cevir("Önceki ay")} onClick={() => setAy(gunEkle(ayBasi, -1).slice(0, 7))}>
                <ChevronLeft />
              </button>
              <button className="btn btn-s btn-sm btn-ikon" type="button" aria-label={cevir("Sonraki ay")} onClick={() => setAy(sonrakiAyBasi.slice(0, 7))}>
                <ChevronRight />
              </button>
              <strong className="text-[15px]">
                {cevir(AY_UZUN[Number(ay.slice(5, 7)) - 1])} {cevir(ay.slice(0, 4))}
              </strong>
              {ay !== bugun.slice(0, 7) && (
                <button className="btn btn-t btn-sm" type="button" onClick={() => setAy(bugun.slice(0, 7))}>
                  {cevir("Bugün")}
                </button>
              )}
              <span className="flex-1" />
              <span className="text-xs text-soluk">{cevir("Görevler son teslim tarihine göre gösterilir")}{cevir(tarihsiz > 0 && ` · ${tarihsiz} görevin tarihi yok`)}</span>
            </div>
            <div className="overflow-x-auto">
              <div className="grid min-w-[720px] grid-cols-7">
                {GUN_KISA.map((d) => (
                  <div key={d} className="border-b border-cizgi p-2.5 text-center text-xs font-semibold text-soluk">
                    {cevir(d)}
                  </div>
                ))}
                {takvimGunleri.map((gun) => {
                  const ayIci = gun.slice(0, 7) === ay;
                  const liste = takvimde.filter((g) => gunKodu(g.son_tarih!) === gun).sort((a, b) => ONCELIK_SIRA[a.oncelik] - ONCELIK_SIRA[b.oncelik]);
                  return (
                    <div key={gun} className="flex min-h-[112px] flex-col gap-1 border-b border-r border-[#EEF0F4] p-1.5" style={{ background: ayIci ? (gun === bugun ? "#FFFDF8" : "#fff") : "#F8F9FB" }}>
                      <span
                        className="self-start text-[13px] font-bold"
                        style={gun === bugun ? { background: "#0F1E3D", color: "#C9A86A", borderRadius: 999, padding: "2px 8px" } : { color: ayIci ? "#0F1E3D" : "#8A93A6" }}
                      >
                        {Number(gun.slice(8))}
                      </span>
                      <div className="flex max-h-[150px] flex-col gap-1 overflow-y-auto">
                        {liste.map((g) => {
                          const gecikti = gecikmisMi(g, simdi);
                          return (
                            <button
                              key={g.id}
                              type="button"
                              onClick={() => setSecili(g.id)}
                              title={cevir(`${g.baslik} · ${g.sorumlu_adi ?? "Atanmamış"}`)}
                              className={`truncate rounded-md border-0 px-1.5 py-1 text-left text-[11px] font-semibold ${acikMi(g) ? "" : "line-through opacity-60"}`}
                              style={{ background: gecikti ? "#FBE7E5" : "#EEF2FA", color: gecikti ? "#B42318" : "#0F1E3D", borderLeft: `3px solid ${ONCELIK_RENK[g.oncelik]}` }}
                            >
                              {cevir(g.baslik)}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </section>

      {secilenKayit && (
        <GorevDetayi
          key={secilenKayit.id}
          g={secilenKayit}
          altlar={altlari(secilenKayit.id)}
          simdi={simdi}
          yonetici={yonetici}
          kapat={() => setSecili(null)}
          duzenle={() => setForm({ kayit: secilenKayit })}
          altEkle={() => setForm({ kayit: null, ust: secilenKayit })}
          altDuzenle={(a) => setForm({ kayit: a, ust: secilenKayit })}
          bildir={bildir}
        />
      )}
      {form && (
        <GorevFormu
          key={form.kayit?.id ?? `yeni-${form.ust?.id ?? ""}`}
          kayit={form.kayit}
          ust={form.ust}
          personel={personel}
          musteriler={musteriler}
          ben={ben}
          kapat={() => setForm(null)}
          bitti={(m) => bildir(m)}
        />
      )}
      {toplu && (
        <TopluIslem
          alan={toplu.alan}
          deger={toplu.deger}
          sayi={isaretli.size}
          personel={personel}
          kapat={() => setToplu(null)}
          onayla={async (gerekce) => {
            const s = await gorevToplu([...isaretli], toplu.alan, toplu.deger, gerekce);
            if ("hata" in s) return s.hata;
            const v = s.veri!;
            setToplu(null);
            setIsaretli(new Set());
            if (v.hatalar.length) bildir(`${v.basarili} görev güncellendi. ${isaretli.size - v.basarili} görev güncellenemedi: ${v.hatalar[0]}`, true);
            else bildir(`${v.basarili} görev güncellendi`);
            return null;
          }}
        />
      )}
      {durum.bilesen}
      {mesaj && (
        <div
          role={mesaj.hata ? "alert" : "status"}
          className={`fixed bottom-24 right-4 z-[60] flex max-w-[420px] items-center gap-3 rounded-xl px-[18px] py-3.5 text-sm text-white shadow-acilir sm:bottom-6 sm:right-6 ${mesaj.hata ? "bg-hata" : "bg-lacivert-900"}`}
        >
          {mesaj.hata && <AlertTriangle className="h-5 w-5 flex-none" />}
          {cevir(mesaj.m)}
        </div>
      )}
    </>
  );
}

function TopluIslem({
  alan,
  deger,
  sayi,
  personel,
  kapat,
  onayla,
}: {
  alan: "durum" | "sorumlu_id" | "oncelik";
  deger: string;
  sayi: number;
  personel: Kisi[];
  kapat: () => void;
  onayla: (gerekce?: string) => Promise<string | null>;
}) {
  const [gerekce, setGerekce] = useState("");
  const [hata, setHata] = useState("");
  const [bekliyor, baslat] = useTransition();
  const nedenGerekli = alan === "durum" && (deger === "beklemede" || deger === "iptal");
  const hedef = alan === "durum" ? GOREV_DURUMU[deger]?.[0] : alan === "oncelik" ? ONCELIK[deger]?.[0] : personel.find((p) => p.id === deger)?.ad;
  const ne = alan === "durum" ? "durumu" : alan === "oncelik" ? "önceliği" : "sorumlusu";
  return (
    <Pencere
      acik
      kapat={kapat}
      baslik="Toplu işlemi onaylayın"
      aciklama={
        <>
          {cevir("Seçilen ")}<strong>{cevir("{0} görevin", sayi)}</strong> {cevir(ne)} <strong>{cevir(hedef)}</strong>{cevir(" olarak değiştirilecek. Her değişiklik işlem geçmişine yazılır.")}
        </>
      }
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
              if (nedenGerekli && !gerekce.trim()) {
                setHata("Neden yazın.");
                return;
              }
              baslat(async () => {
                const h = await onayla(gerekce.trim() || undefined);
                if (h) setHata(h);
              });
            }}
          >
            {cevir(bekliyor ? "Uygulanıyor…" : "Onayla")}
          </button>
        </>
      }
    >
      {nedenGerekli && (
        <>
          <label className="lbl" htmlFor="tp-n">
            {cevir("Neden ")}<span className="req">*</span>
          </label>
          <textarea id="tp-n" className="inp" value={gerekce} onChange={(e) => setGerekce(e.target.value)} autoFocus />
        </>
      )}
      {hata && (
        <p className="errm" role="alert">
          {cevir(hata)}
        </p>
      )}
    </Pencere>
  );
}
