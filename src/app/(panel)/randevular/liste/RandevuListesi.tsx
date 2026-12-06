"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarDays, Plus, Search } from "lucide-react";
import { randevuDurumu, randevuNo, randevuTuruSinifi, tarihSaat, veriMetni } from "@/lib/etiketler";
import { BosDurum, SayfaBasligi } from "@/components/ui";
import { useBilgi } from "@/components/pencere";
import { cakisanlar as cakismaHesapla, type RandevuSatiri, type Secenekler } from "../ortak";
import { RandevuDetayi, RandevuFormu } from "../Formlar";
import { cevir } from "@/lib/i18n";

const SEKMELER = [
  ["yaklasan", "Yaklaşan"],
  ["gecmis", "Randevu Geçmişi"],
  ["iptal", "İptal Edilenler"],
] as const;
type Sekme = (typeof SEKMELER)[number][0];

const SAYFA = 25;

export function RandevuListesi({ satirlar, secenekler, bas, son, simdi, bugun }: { satirlar: RandevuSatiri[]; secenekler: Secenekler; bas: string; son: string; simdi: string; bugun: string }) {
  const router = useRouter();
  const bilgi = useBilgi();
  const [sekme, setSekme] = useState<Sekme>("yaklasan");
  const [q, setQ] = useState("");
  const [tur, setTur] = useState("");
  const [kisi, setKisi] = useState("");
  const [sayfa, setSayfa] = useState(1);
  const [secili, setSecili] = useState<string | null>(null);
  const [form, setForm] = useState<{ kayit: RandevuSatiri | null } | null>(null);
  const cakisma = useMemo(() => cakismaHesapla(satirlar), [satirlar]);

  const sekmesi = (r: RandevuSatiri): Sekme => (r.durum === "iptal" ? "iptal" : r.durum === "tamamlandi" || r.bitis < simdi ? "gecmis" : "yaklasan");
  const sayilar = { yaklasan: 0, gecmis: 0, iptal: 0 };
  for (const r of satirlar) sayilar[sekmesi(r)]++;

  const norm = (x: string) => x.toLocaleLowerCase("tr-TR");
  const gorunen = satirlar
    .filter(
      (r) =>
        sekmesi(r) === sekme &&
        (!tur || r.tur === tur) &&
        (!kisi || (kisi.startsWith("d:") ? r.doktor_id === kisi.slice(2) : !r.doktor_id && r.sorumlu_id === kisi.slice(2))) &&
        (!q || norm(`${r.ad_soyad} ${randevuNo(r.randevu_no)} ${r.randevu_no}`).includes(norm(q.trim()))),
    )
    .sort((a, b) => (sekme === "yaklasan" ? (a.baslangic < b.baslangic ? -1 : 1) : a.baslangic < b.baslangic ? 1 : -1));
  const sayfaSayisi = Math.max(1, Math.ceil(gorunen.length / SAYFA));
  const sayfadakiler = gorunen.slice((sayfa - 1) * SAYFA, sayfa * SAYFA);
  const secilenKayit = satirlar.find((r) => r.id === secili) ?? null;

  const tarihDegistir = (b: string, s: string) => {
    if (!b || !s || b > s) return;
    router.push(`/randevular/liste?bas=${b}&son=${s}`);
  };

  const disaAktar = () => {
    const bas2 = ["Randevu no", "Tarih ve saat", "Hasta", "Tür", "Doktor / görevli", "Yer", "Oluşturan", "Durum", sekme === "iptal" ? "İptal nedeni" : "Not"];
    const csv = [bas2, ...gorunen.map((r) => [randevuNo(r.randevu_no), tarihSaat(r.baslangic), r.ad_soyad, r.tur, r.gorevli_adi ?? "", r.yer ?? "", r.olusturan_adi ?? "", randevuDurumu(r.durum, r.iptal_nedeni)[0], (sekme === "iptal" ? r.iptal_nedeni : r.notlar) ?? ""])]
      .map((s) => s.map((h) => `"${String(h).replace(/"/g, '""')}"`).join(";"))
      .join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
    a.download = `randevular-${bas}-${son}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const kisiler = [...secenekler.doktorlar.map((d) => ({ k: `d:${d.id}`, ad: d.ad })), ...secenekler.gorevliler.map((g) => ({ k: `u:${g.id}`, ad: g.ad }))];

  return (
    <>
      <SayfaBasligi
        baslik="Randevu Listesi"
        aciklama="Tüm randevular ve geçmiş kayıtları. İptal edilen randevular silinmez."
        konum={[{ ad: "Ana Sayfa", yol: "/" }, { ad: "Randevular", yol: "/randevular" }, { ad: "Liste" }]}
      >
        <Link className="btn btn-s" href="/randevular">
          <CalendarDays />
          {cevir("Takvim Görünümü")}
        </Link>
        <button className="btn btn-p" type="button" onClick={() => setForm({ kayit: null })}>
          <Plus />
          {cevir("Yeni Randevu")}
        </button>
      </SayfaBasligi>

      <div role="tablist" aria-label={cevir("Randevu listeleri")} className="flex flex-wrap border-b border-cizgi">
        {SEKMELER.map(([k, ad]) => (
          <button
            key={k}
            type="button"
            role="tab"
            className="tab"
            aria-selected={sekme === k}
            onClick={() => {
              setSekme(k);
              setSayfa(1);
            }}
          >
            {cevir(ad)} <span className="font-medium text-soluk">({sayilar[k]})</span>
          </button>
        ))}
      </div>

      <section className="card overflow-visible">
        <div className="flex flex-wrap items-center gap-2.5 border-b border-cizgi px-4 py-3.5">
          <div className="relative max-w-[300px] flex-[1_1_220px]">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-soluk" aria-hidden="true" />
            <input
              className="inp pl-9"
              aria-label={cevir("Randevularda ara")}
              placeholder={cevir("Hasta veya randevu no")}
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setSayfa(1);
              }}
            />
          </div>
          <label htmlFor="rl-t" className="sr-only-tr">
            {cevir("Randevu türü")}
          </label>
          <select id="rl-t" className="inp w-auto min-w-[160px]" value={tur} onChange={(e) => (setTur(e.target.value), setSayfa(1))}>
            <option value="">{cevir("Tüm türler")}</option>
            {secenekler.turler.map((t) => (
              <option key={t.id}>{cevir(t.ad)}</option>
            ))}
          </select>
          <label htmlFor="rl-d" className="sr-only-tr">
            {cevir("Doktor veya görevli")}
          </label>
          <select id="rl-d" className="inp w-auto min-w-[200px]" value={kisi} onChange={(e) => (setKisi(e.target.value), setSayfa(1))}>
            <option value="">{cevir("Tüm doktor ve görevliler")}</option>
            {kisiler.map((k) => (
              <option key={k.k} value={k.k}>
                {cevir(k.ad)}
              </option>
            ))}
          </select>
          <div className="flex w-full items-center gap-1.5 sm:w-auto">
            <label htmlFor="rl-b" className="sr-only-tr">
              {cevir("Başlangıç tarihi")}
            </label>
            <input id="rl-b" className="inp min-w-0 flex-1 sm:w-auto sm:flex-none" type="date" defaultValue={bas} onChange={(e) => tarihDegistir(e.target.value, son)} />
            <span className="text-soluk">–</span>
            <label htmlFor="rl-s" className="sr-only-tr">
              {cevir("Bitiş tarihi")}
            </label>
            <input id="rl-s" className="inp min-w-0 flex-1 sm:w-auto sm:flex-none" type="date" defaultValue={son} onChange={(e) => tarihDegistir(bas, e.target.value)} />
          </div>
          <span className="flex-1" />
          <button className="btn btn-s" type="button" onClick={disaAktar} disabled={gorunen.length === 0}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M12 3v12M7 10l5 5 5-5M5 21h14" />
            </svg>
            {cevir("Dışa Aktar")}
          </button>
        </div>

        {gorunen.length === 0 ? (
          <BosDurum baslik="Bu filtrelerle randevu yok" aciklama="Tarih aralığını genişletin veya filtreleri temizleyin." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="tb">
                <thead>
                  <tr>
                    <th>{cevir("Tarih ve saat")}</th>
                    <th>{cevir("Hasta")}</th>
                    <th>{cevir("Tür")}</th>
                    <th>{cevir("Doktor / görevli")}</th>
                    <th>{cevir("Yer")}</th>
                    <th>{cevir("Oluşturan")}</th>
                    <th>{cevir("Durum")}</th>
                    <th>{cevir(sekme === "iptal" ? "İptal nedeni" : "Not")}</th>
                  </tr>
                </thead>
                <tbody>
                  {sayfadakiler.map((r) => {
                    const [d, ds] = randevuDurumu(r.durum, r.iptal_nedeni);
                    const cf = cakisma.has(r.id);
                    return (
                      <tr key={r.id} className="cursor-pointer" onClick={() => setSecili(r.id)}>
                        <td className="font-semibold tabular-nums">
                          <button type="button" className="border-0 bg-transparent p-0 text-left font-semibold text-metin" onClick={() => setSecili(r.id)}>
                            {cevir(tarihSaat(r.baslangic))}
                          </button>
                          <div className="text-xs font-normal text-soluk">{cevir(randevuNo(r.randevu_no))}</div>
                        </td>
                        <td>
                          <Link href={`/musteriler/${r.musteri_id}`} className="font-semibold" onClick={(e) => e.stopPropagation()}>
                            {cevir(r.ad_soyad)}
                          </Link>
                        </td>
                        <td>
                          <span className={`tag ${randevuTuruSinifi(r.tur)}`}>{cevir(r.tur)}</span>
                        </td>
                        <td>{cevir(r.gorevli_adi ?? "—")}</td>
                        <td>{cevir(r.yer ?? "—")}</td>
                        <td>{cevir(r.olusturan_adi ?? "—")}</td>
                        <td>
                          <span className={`tag ${ds}`}>{cevir(d)}</span>
                        </td>
                        <td className={`max-w-[260px] truncate text-[13px] ${cf && sekme !== "iptal" ? "font-semibold text-hata" : "text-soluk"}`}>
                          {cevir(sekme === "iptal" ? veriMetni(r.iptal_nedeni ?? "") : cf ? "Çakışma: aynı doktor veya oda" : r.notlar || "—")}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-[13px] text-soluk">
              <span>
                {cevir("{0} kayıt gösteriliyor · toplam {1}", sayfadakiler.length, gorunen.length)}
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
      {form && <RandevuFormu kayit={form.kayit} varsayilanGun={bugun} secenekler={secenekler} kapat={() => setForm(null)} bitti={bilgi.goster} />}
      {bilgi.bilesen}
    </>
  );
}
