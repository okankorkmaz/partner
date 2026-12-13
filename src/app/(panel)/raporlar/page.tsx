import { redirect } from "next/navigation";
import { oturumProfili, PERSONEL_ROLLERI, yoneticiMi } from "@/lib/oturum";
import { supabaseSunucu } from "@/lib/supabase/sunucu";
import { ayEtiketi, gunKodu, KAYNAK_ADI, KOMISYON_MODELI, sayi, suAn, tl } from "@/lib/etiketler";
import { HataDurum } from "@/components/ui";
import { Raporlar } from "./Raporlar";
import { RAPOR_TURLERI, DONEMLER, YONETICI_RAPORLARI, type RaporModeli, type RaporTuru, type Donem } from "./turler";
import { yerel, cevir } from "@/lib/i18n";

export const generateMetadata = () => ({ title: cevir("Raporlar") });

type J = Record<string, unknown>;
const n = (v: unknown) => Number(v ?? 0) || 0;
const liste = (v: unknown) => (Array.isArray(v) ? (v as J[]) : []);
const yuzde = (a: number, b: number) => (b > 0 ? cevir("%{0}", new Intl.NumberFormat(yerel(), { maximumFractionDigits: 1 }).format((a / b) * 100)) : "—");
const degisim = (simdi: number, once: number) => {
  if (!once) return simdi ? "yeni" : "—";
  const d = ((simdi - once) / once) * 100;
  return (d >= 0 ? "+" : "−") + cevir("%{0}", new Intl.NumberFormat(yerel(), { maximumFractionDigits: 1 }).format(Math.abs(d)));
};
const binTl = (v: number) => (v >= 1_000_000 ? `₺${new Intl.NumberFormat(yerel(), { maximumFractionDigits: 2 }).format(v / 1_000_000)} M` : v >= 1000 ? `₺${sayi(Math.round(v / 1000))} B` : tl(v));
const AY_KISA_ADI = (ay: string) => ayEtiketi(ay).split(" ")[0];

function donemAraligi(donem: Donem, bugun: string, bas?: string, bit?: string): [string, string] {
  const [y, a] = bugun.split("-").map(Number);
  const ayBasi = (yil: number, ay: number) => {
    const d = new Date(Date.UTC(yil, ay - 1, 1));
    return d.toISOString().slice(0, 10);
  };
  switch (donem) {
    case "gecen-ay": {
      const b = ayBasi(y, a - 1);
      const e = new Date(Date.UTC(y, a - 1, 0)).toISOString().slice(0, 10);
      return [b, e];
    }
    case "son-3":
      return [ayBasi(y, a - 2), bugun];
    case "son-6":
      return [ayBasi(y, a - 5), bugun];
    case "bu-yil":
      return [`${y}-01-01`, bugun];
    case "ozel": {
      const gecerli = (s?: string) => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
      const b = gecerli(bas) ? bas! : ayBasi(y, a - 2);
      const e = gecerli(bit) ? bit! : bugun;
      return b <= e ? [b, e] : [e, b];
    }
    default:
      return [ayBasi(y, a), bugun];
  }
}

function modelKur(tur: RaporTuru, v: J, donemAdi: string): RaporModeli {
  const ust = RAPOR_TURLERI.find((r) => r.kod === tur)!;
  const temel = { baslik: ust.baslik, aciklama: ust.aciklama };
  switch (tur) {
    case "genel": {
      const aylik = liste(v.aylik);
      const son = aylik.at(-1), onceki = aylik.at(-2);
      const kars = liste(v.karsilastirma);
      return {
        ...temel,
        kpis: [
          { baslik: "Yeni hasta", deger: sayi(n(v.yeni_musteri)), alt: `${degisim(n(v.yeni_musteri), n(v.yeni_musteri_once))} önceki döneme göre` },
          { baslik: "Onaylanan satış", deger: sayi(n(v.onayli_satis)), alt: `${degisim(n(v.onayli_satis), n(v.onayli_satis_once))} önceki döneme göre` },
          { baslik: "Onaylı tahsilat", deger: tl(n(v.tahsilat)), alt: donemAdi },
          { baslik: "Ödenen komisyon", deger: tl(n(v.komisyon)), alt: `${sayi(n(v.komisyon_ortak))} iş ortağı` },
        ],
        grafikBaslik: "Aylık onaylı tahsilat",
        grafikNot: "Son 6 ay",
        tur: "bar",
        seri: aylik.map((x, i) => ({ ad: AY_KISA_ADI(String(x.ay)), deger: n(x.deger), metin: binTl(n(x.deger)), renk: i === aylik.length - 1 ? "altin" : undefined })),
        one:
          son && onceki && n(onceki.deger) > 0
            ? `${ayEtiketi(String(son.ay))} tahsilatı ${ayEtiketi(String(onceki.ay))} ayına göre ${degisim(n(son.deger), n(onceki.deger))} değişti.`
            : "Karşılaştırma için yeterli tahsilat verisi yok.",
        tabloBaslik: "Dönem karşılaştırması",
        basliklar: ["Gösterge", "Bu dönem", "Önceki dönem", "Değişim"],
        satirlar: [
          ["Yeni hasta", n(v.yeni_musteri), n(v.yeni_musteri_once), degisim(n(v.yeni_musteri), n(v.yeni_musteri_once))],
          ["Onaylanan satış", n(v.onayli_satis), n(v.onayli_satis_once), degisim(n(v.onayli_satis), n(v.onayli_satis_once))],
          ...kars.map((k) => [String(k.ad), n(k.simdi), n(k.once), degisim(n(k.simdi), n(k.once))]),
        ],
      };
    }
    case "satis": {
      const huni = liste(v.huni);
      const ilk = n(huni[0]?.deger);
      let enBuyuk = { ad: "", oran: 0 };
      for (let i = 1; i < huni.length; i++) {
        const o = n(huni[i - 1].deger) ? 1 - n(huni[i].deger) / n(huni[i - 1].deger) : 0;
        if (o > enBuyuk.oran) enBuyuk = { ad: `${huni[i - 1].ad} → ${huni[i].ad}`, oran: o };
      }
      return {
        ...temel,
        kpis: [
          { baslik: "Dönüşüm oranı", deger: yuzde(n(v.onayli), n(v.acilan)), alt: "açılan süreç → onaylı satış" },
          { baslik: "Ortalama satış süresi", deger: v.ort_sure == null ? "—" : `${n(v.ort_sure)} gün`, alt: "ilk temastan onaya" },
          { baslik: "Ortalama satış tutarı", deger: v.ort_tutar == null ? "—" : tl(n(v.ort_tutar)), alt: "kabul edilen teklifler" },
          { baslik: "Kayıp / iptal", deger: sayi(n(v.kayip)), alt: `${sayi(n(v.kayip) - n(v.iptal))} kayıp · ${sayi(n(v.iptal))} iptal`, renk: "kirmizi" },
        ],
        grafikBaslik: "Satış aşamalarından geçiş",
        grafikNot: `Dönemde açılan ${sayi(n(v.acilan))} süreç`,
        tur: "hbar",
        seri: huni.map((x, i) => ({
          ad: String(x.ad),
          deger: n(x.deger),
          metin: i === 0 ? sayi(n(x.deger)) : `${sayi(n(x.deger))} · ${yuzde(n(x.deger), ilk)}`,
          renk: i === huni.length - 1 ? "yesil" : i === huni.length - 2 ? "altin" : undefined,
        })),
        one: enBuyuk.ad ? `En büyük kayıp “${enBuyuk.ad}” adımında (${yuzde(enBuyuk.oran, 1)}).` : "Dönemde açılan süreç yok.",
        tabloBaslik: "Satış yöneticisi performansı",
        basliklar: ["Satış yöneticisi", "Aday", "Teklif", "Onaylı satış", "Dönüşüm", "Tutar"],
        satirlar: liste(v.kisiler).map((k) => [String(k.ad), n(k.aday), n(k.teklif), n(k.satis), yuzde(n(k.satis), n(k.aday)), tl(n(k.tutar))]),
      };
    }
    case "musteri": {
      const kaynak = liste(v.kaynak);
      const toplamK = kaynak.reduce((t, k) => t + n(k.deger), 0);
      const sehir = liste(v.sehir);
      const toplamS = sehir.reduce((t, k) => t + n(k.musteri), 0);
      return {
        ...temel,
        kpis: [
          { baslik: "Toplam hasta", deger: sayi(n(v.toplam)), alt: `aktif ${sayi(n(v.aktif))}` },
          { baslik: "Yeni hasta", deger: sayi(n(v.yeni)), alt: donemAdi },
          { baslik: "Pasif", deger: sayi(n(v.pasif)), alt: "yeni süreç açılamaz" },
          { baslik: "Arşivde", deger: sayi(n(v.arsiv)), alt: "listelerde görünmez" },
        ],
        grafikBaslik: "İlk başvuru kaynağına göre hastalar",
        grafikNot: `Dönemde eklenen ${sayi(toplamK)} hasta`,
        tur: "hbar",
        seri: kaynak.map((k, i) => ({
          ad: KAYNAK_ADI[String(k.ad)] ?? String(k.ad),
          deger: n(k.deger),
          metin: `${sayi(n(k.deger))} · ${yuzde(n(k.deger), toplamK)}`,
          renk: i === 0 ? "altin" : i === 1 ? "mavi" : undefined,
        })),
        one: kaynak[0] ? `Yeni hastaların ${yuzde(n(kaynak[0].deger), toplamK)} kadarı “${KAYNAK_ADI[String(kaynak[0].ad)] ?? kaynak[0].ad}” kaynağından geldi.` : "Dönemde yeni hasta yok.",
        tabloBaslik: "Şehirlere göre hastalar",
        basliklar: ["Şehir", "Hasta", "Dönemde yeni", "Pay"],
        satirlar: sehir.map((s) => [String(s.ad ?? "Belirtilmemiş"), n(s.musteri), n(s.yeni), yuzde(n(s.musteri), toplamS)]),
      };
    }
    case "ortak": {
      const ortaklar = liste(v.ortaklar);
      const ilk = ortaklar.slice(0, 6);
      const toplam = ortaklar.reduce((t, o) => t + n(o.yonlendirme), 0);
      const ilkDort = ortaklar.slice(0, 4).reduce((t, o) => t + n(o.yonlendirme), 0);
      return {
        ...temel,
        kpis: [
          { baslik: "Aktif iş ortağı", deger: sayi(n(v.aktif)), alt: `${sayi(n(v.yeni))} yeni` },
          { baslik: "Yönlendirme", deger: sayi(n(v.yonlendirme)), alt: donemAdi },
          { baslik: "Satışa dönüşen", deger: sayi(n(v.satis)), alt: yuzde(n(v.satis), n(v.yonlendirme)) },
          { baslik: "Satış başına komisyon", deger: v.ort_komisyon == null ? "—" : tl(n(v.ort_komisyon)), alt: "ortalama" },
        ],
        grafikBaslik: "İş ortağına göre yönlendirme",
        grafikNot: donemAdi,
        tur: "hbar",
        seri: ilk.map((o, i) => ({ ad: String(o.ad), deger: n(o.yonlendirme), metin: `${sayi(n(o.yonlendirme))} · ${sayi(n(o.satis))} satış`, renk: i === 0 ? "altin" : undefined })),
        one: toplam ? `İlk ${Math.min(4, ortaklar.length)} iş ortağı yönlendirmelerin ${yuzde(ilkDort, toplam)} kadarını getiriyor.` : "Dönemde iş ortağı yönlendirmesi yok.",
        tabloBaslik: "İş ortağı karşılaştırması",
        basliklar: ["İş ortağı", "Yönlendirme", "Satış", "Dönüşüm", "Komisyon"],
        satirlar: ortaklar.map((o) => [String(o.ad), n(o.yonlendirme), n(o.satis), yuzde(n(o.satis), n(o.yonlendirme)), tl(n(o.komisyon))]),
      };
    }
    case "randevu": {
      const haftalik = liste(v.haftalik).slice(-8);
      const turler = liste(v.turler);
      const toplam = n(v.toplam);
      const enCok = [...turler].sort((a, b) => n(b.gelmedi) / Math.max(1, n(b.toplam)) - n(a.gelmedi) / Math.max(1, n(a.toplam)))[0];
      return {
        ...temel,
        kpis: [
          { baslik: "Toplam randevu", deger: sayi(toplam), alt: donemAdi },
          { baslik: "Gerçekleşen", deger: sayi(n(v.gerceklesen)), alt: yuzde(n(v.gerceklesen), toplam), renk: "yesil" },
          { baslik: "Gelmedi", deger: sayi(n(v.gelmedi)), alt: yuzde(n(v.gelmedi), toplam), renk: "turuncu" },
          { baslik: "İptal", deger: sayi(n(v.iptal)), alt: yuzde(n(v.iptal), toplam), renk: "kirmizi" },
        ],
        grafikBaslik: "Haftalık randevular",
        grafikNot: "Son 8 hafta",
        tur: "bar",
        seri: haftalik.map((h, i) => {
          const [, a, g] = String(h.hafta).split("-").map(Number);
          return { ad: `${g} ${ayEtiketi(`2000-${String(a).padStart(2, "0")}`).split(" ")[0]}`, deger: n(h.deger), metin: sayi(n(h.deger)), renk: i === haftalik.length - 1 ? "altin" : undefined };
        }),
        one: enCok && n(enCok.gelmedi) > 0 ? `Gelmeme oranı “${enCok.ad}” randevularında en yüksek (${yuzde(n(enCok.gelmedi), n(enCok.toplam))}).` : `Dönemde ${sayi(n(v.gerceklesen))} randevu gerçekleşti; gelmeyen hasta kaydı yok.`,
        tabloBaslik: "Türe göre randevular",
        basliklar: ["Tür", "Toplam", "Gerçekleşen", "Gelmedi", "İptal"],
        satirlar: turler.map((t) => [String(t.ad), n(t.toplam), n(t.gerceklesen), n(t.gelmedi), n(t.iptal)]),
      };
    }
    case "gorev": {
      const kisiler = liste(v.kisiler);
      const enGec = [...kisiler].sort((a, b) => n(b.geciken) - n(a.geciken))[0];
      return {
        ...temel,
        kpis: [
          { baslik: "Açık görev", deger: sayi(n(v.acik)), alt: `${sayi(n(v.yuksek))} yüksek öncelik` },
          { baslik: "Geciken", deger: sayi(n(v.geciken)), alt: "son tarihi geçmiş", renk: "kirmizi" },
          { baslik: "Tamamlanan", deger: sayi(n(v.tamamlanan)), alt: donemAdi, renk: "yesil" },
          { baslik: "Gecikme oranı", deger: yuzde(n(v.geciken), n(v.acik)), alt: "açık görevlerde" },
        ],
        grafikBaslik: "Kullanıcıya göre açık görevler",
        grafikNot: "Gecikenler dahil",
        tur: "hbar",
        seri: kisiler.map((k, i) => ({ ad: String(k.ad), deger: n(k.acik), metin: n(k.geciken) ? `${sayi(n(k.acik))} · ${sayi(n(k.geciken))} geciken` : sayi(n(k.acik)), renk: i === 0 ? "altin" : undefined })),
        one: enGec && n(enGec.geciken) > 0 ? `${enGec.ad} kullanıcısının açık görevlerinin ${yuzde(n(enGec.geciken), n(enGec.acik))} kadarı gecikmiş.` : "Geciken görev yok.",
        tabloBaslik: "Kullanıcı bazında görevler",
        basliklar: ["Kullanıcı", "Açık", "Geciken", "Tamamlanan"],
        satirlar: kisiler.map((k) => [String(k.ad), n(k.acik), n(k.geciken), n(k.tamamlanan)]),
      };
    }
    case "tahsilat": {
      const yontem = liste(v.yontem);
      const toplam = yontem.reduce((t, y) => t + n(y.deger), 0);
      const RENK: Record<string, "mavi" | "altin"> = { "Havale / EFT": "mavi", Nakit: "altin" };
      return {
        ...temel,
        kpis: [
          { baslik: "Onaylı tahsilat", deger: tl(n(v.onayli)), alt: donemAdi, renk: "yesil" },
          { baslik: "Onay bekleyen", deger: tl(n(v.bekleyen)), alt: `${sayi(n(v.bekleyen_adet))} kayıt`, renk: "turuncu" },
          { baslik: "Reddedilen", deger: tl(n(v.reddedilen)), alt: `${sayi(n(v.reddedilen_adet))} kayıt`, renk: "kirmizi" },
          { baslik: "Kalan alacak", deger: tl(n(v.kalan)), alt: "kabul edilen tekliflerden" },
        ],
        grafikBaslik: "Yönteme göre onaylı tahsilat",
        grafikNot: donemAdi,
        tur: "hbar",
        seri: yontem.map((y) => ({ ad: String(y.ad), deger: n(y.deger), metin: `${tl(n(y.deger))} · ${yuzde(n(y.deger), toplam)}`, renk: RENK[String(y.ad)] })),
        one: n(v.bekleyen_adet) ? `${sayi(n(v.bekleyen_adet))} tahsilat kaydı (${tl(n(v.bekleyen))}) yönetici onayı bekliyor.` : "Onay bekleyen tahsilat kaydı yok.",
        tabloBaslik: "Aylık tahsilat",
        basliklar: ["Ay", "Onaylı", "Kayıt", "Nakit payı"],
        satirlar: liste(v.aylik).map((a) => [ayEtiketi(String(a.ay)), tl(n(a.onayli)), n(a.adet), yuzde(n(a.nakit), n(a.onayli))]),
      };
    }
    case "komisyon": {
      const aylik = liste(v.aylik);
      return {
        ...temel,
        kpis: [
          { baslik: "Hak edilen", deger: tl(n(v.hak_edilen)), alt: "ödenebilir", renk: "altin" },
          { baslik: "Bekleyen", deger: tl(n(v.bekleyen)), alt: "işlem tamamlanmadı" },
          { baslik: "Ödenen", deger: tl(n(v.odenen)), alt: donemAdi, renk: "yesil" },
          { baslik: "İtiraz", deger: tl(n(v.itiraz)), alt: `${sayi(n(v.itiraz_adet))} açık itiraz`, renk: "kirmizi" },
        ],
        grafikBaslik: "Aylık ödenen komisyon",
        grafikNot: "Son 6 ay",
        tur: "bar",
        seri: aylik.map((x, i) => ({ ad: AY_KISA_ADI(String(x.ay)), deger: n(x.deger), metin: binTl(n(x.deger)), renk: i === aylik.length - 1 ? "altin" : undefined })),
        one: n(v.itiraz_adet) ? `${sayi(n(v.itiraz_adet))} açık komisyon itirazı karar bekliyor.` : `Ödenmeyi bekleyen hak ediş toplamı ${tl(n(v.hak_edilen))}.`,
        tabloBaslik: "Komisyon türüne göre",
        basliklar: ["Komisyon türü", "Anlaşma", "Hak ediş", "Ödenen"],
        satirlar: liste(v.modeller).map((m) => [KOMISYON_MODELI[String(m.model)] ?? String(m.model), n(m.anlasma), n(m.hak_edis), tl(n(m.odenen))]),
      };
    }
  }
}

export default async function RaporSayfasi({ searchParams }: { searchParams: Promise<{ rapor?: string; donem?: string; bas?: string; bit?: string }> }) {
  const p = await searchParams;
  const profil = await oturumProfili();
  if (!PERSONEL_ROLLERI.includes(profil.rol)) redirect("/");
  // Herkes raporları görür; veriler veritabanında kişinin kendi kayıtlarıyla sınırlanır.
  // İş ortağı ve komisyon raporları tüm kliniğe ait olduğu için yalnızca Ana Yönetici'ye açıktır.
  const turler = RAPOR_TURLERI.map((r) => r.kod).filter((k) => yoneticiMi(profil) || !YONETICI_RAPORLARI.includes(k));

  const tur = (turler.find((k) => k === p.rapor) ?? "genel") as RaporTuru;
  const donem = (DONEMLER.find((d) => d.kod === p.donem)?.kod ?? "bu-ay") as Donem;
  const [bas, bit] = donemAraligi(donem, gunKodu(suAn()), p.bas, p.bit);

  const supabase = await supabaseSunucu();
  const { data, error } = await supabase.rpc("rapor", { p_tur: tur, p_bas: bas, p_bit: bit });
  if (error) return <HataDurum baslik="Rapor yüklenemedi" aciklama="Bağlantınızı kontrol edip yeniden deneyin." />;

  const donemAdi = donem === "ozel" ? `${bas.split("-").reverse().join(".")} – ${bit.split("-").reverse().join(".")}` : DONEMLER.find((d) => d.kod === donem)!.ad.toLocaleLowerCase("tr-TR");
  return <Raporlar tur={tur} donem={donem} bas={bas} bit={bit} model={modelKur(tur, (data ?? {}) as J, donemAdi)} turler={turler} />;
}
