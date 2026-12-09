import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LogoIsaret } from "@/components/Logo";
import { KATEGORILER, type Kategori } from "@/lib/estetik";
import { sirketBilgisi } from "@/lib/sirket";
import type { SirketAyari } from "@/lib/eylemler/ayar";
import {
  SITE_ADI,
  SITE_URL,
  basvuruAdresi,
  dilKarsiliklari,
  sayfaYolu,
  slugdanKategori,
  KATEGORI_SLUG,
  type SiteDili,
} from "@/lib/site/ayar";
import { TR } from "@/lib/site/icerik-tr";
import { EN } from "@/lib/site/icerik-en";
import type { Bolum, SiteMetinleri } from "@/lib/site/tipler";

/**
 * Herkese açık tanıtım sitesinin ortak parçaları: üst menü, alt bilgi, sayfa gövdeleri, meta etiketleri ve
 * schema.org yapılandırılmış verisi. Sayfa dosyaları (src/app/tr, src/app/en) yalnızca bunları çağırır.
 * Metinler cevir() ile çevrilmez; her dilin içeriği kendi dosyasındadır (src/lib/site/icerik-*.ts).
 */

export const metinler = (dil: SiteDili): SiteMetinleri => (dil === "en" ? EN : TR);
const OG_YEREL: Record<SiteDili, string> = { tr: "tr_TR", en: "en_GB" };

type Iletisim = { adres?: string; telefon?: string; telHref?: string; eposta?: string; saatler?: string };

async function iletisimBilgisi(): Promise<Iletisim> {
  const s: Partial<SirketAyari> = await sirketBilgisi().catch(() => ({}));
  const rakam = (s.telefon ?? "").replace(/[^\d+]/g, "");
  const telHref = rakam ? (rakam.startsWith("+") ? rakam : rakam.startsWith("0") ? "+90" + rakam.slice(1) : "+" + rakam) : undefined;
  return {
    adres: s.adres?.trim() || undefined,
    telefon: s.telefon?.trim() || undefined,
    telHref,
    eposta: s.e_posta?.trim() || undefined,
    saatler: s.klinikler?.find((k) => k.aktif && k.saatler)?.saatler || undefined,
  };
}

// ---------------------------------------------------------------------------
// Meta etiketleri
// ---------------------------------------------------------------------------

export function siteMetadata(dil: SiteDili, kategori?: Kategori): Metadata {
  const m = metinler(dil);
  const k = kategori ? m.kategoriler[kategori] : null;
  const baslik = k ? k.baslik : m.anaSayfa.baslik;
  const aciklama = k ? k.aciklama : m.anaSayfa.aciklama;
  const yol = sayfaYolu(dil, kategori);
  return {
    metadataBase: new URL(SITE_URL),
    title: { absolute: `${baslik} | ${SITE_ADI}` },
    description: aciklama,
    alternates: { canonical: SITE_URL + yol, languages: dilKarsiliklari(kategori) },
    robots: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 },
    openGraph: {
      type: "website",
      url: SITE_URL + yol,
      siteName: SITE_ADI,
      title: baslik,
      description: aciklama,
      locale: OG_YEREL[dil],
      alternateLocale: Object.entries(OG_YEREL).filter(([d]) => d !== dil).map(([, l]) => l),
    },
    twitter: { card: "summary", title: baslik, description: aciklama },
    formatDetection: { telephone: false },
  };
}

export function kategoriMetadata(dil: SiteDili, slug: string): Metadata {
  const kategori = slugdanKategori(dil, slug);
  return kategori ? siteMetadata(dil, kategori) : {};
}

export const kategoriParametreleri = (dil: SiteDili) => KATEGORILER.map((k) => ({ sayfa: KATEGORI_SLUG[k][dil] }));

// ---------------------------------------------------------------------------
// Yapılandırılmış veri (schema.org)
// ---------------------------------------------------------------------------

function JsonLd({ veri }: { veri: unknown }) {
  // "<" kaçırılır: metin içindeki </script> etiketi betiği kapatamaz.
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(veri).replace(/</g, "\\u003c") }} />;
}

function klinikVerisi(dil: SiteDili, i: Iletisim) {
  const m = metinler(dil);
  return {
    "@type": "MedicalClinic",
    "@id": `${SITE_URL}/#klinik`,
    name: SITE_ADI,
    url: SITE_URL + sayfaYolu(dil),
    logo: `${SITE_URL}/favicon.ico`,
    ...(i.telHref ? { telephone: i.telHref } : {}),
    ...(i.eposta ? { email: i.eposta } : {}),
    address: {
      "@type": "PostalAddress",
      ...(i.adres && i.adres.length > 20 ? { streetAddress: i.adres } : {}),
      addressLocality: "İstanbul",
      addressCountry: "TR",
    },
    areaServed: ["TR", "Europe", "Middle East"],
    availableLanguage: ["tr", "en"],
    medicalSpecialty: ["PlasticSurgery", "Dermatology", "Dentistry"],
    availableService: KATEGORILER.map((k) => ({
      "@type": "MedicalProcedure",
      name: m.kategoriler[k].islemAdi,
      url: SITE_URL + sayfaYolu(dil, k),
    })),
  };
}

// ---------------------------------------------------------------------------
// Kabuk
// ---------------------------------------------------------------------------

function Ust({ dil, kategori }: { dil: SiteDili; kategori?: Kategori }) {
  const m = metinler(dil);
  const diger: SiteDili = dil === "tr" ? "en" : "tr";
  return (
    <header className="sticky top-0 z-20 border-b border-lacivert-800 bg-lacivert-900 text-white">
      <div className="mx-auto flex max-w-[1120px] items-center justify-between gap-4 px-4 py-3">
        <Link href={sayfaYolu(dil)} className="flex items-center gap-2.5 text-white no-underline">
          <LogoIsaret boyut={34} />
          <span className="h-baslik text-[17px] font-extrabold">{SITE_ADI}</span>
        </Link>
        <nav aria-label={m.menu.tedaviler} className="hidden items-center gap-5 text-sm lg:flex">
          {KATEGORILER.map((k) => (
            <Link
              key={k}
              href={sayfaYolu(dil, k)}
              className={`no-underline hover:text-altin-400 ${k === kategori ? "text-altin-400" : "text-yan-metin"}`}
            >
              {m.kategoriler[k].ad}
            </Link>
          ))}
        </nav>
        <Link
          href={sayfaYolu(diger, kategori)}
          hrefLang={diger}
          lang={diger}
          className="rounded-lg border border-lacivert-700 px-3 py-1.5 text-[13px] font-semibold text-white no-underline hover:border-altin-500"
        >
          {m.digerDil}
        </Link>
      </div>
      <nav aria-label={m.menu.tedaviler} className="flex gap-4 overflow-x-auto px-4 pb-3 text-[13px] lg:hidden">
        {KATEGORILER.map((k) => (
          <Link key={k} href={sayfaYolu(dil, k)} className={`whitespace-nowrap no-underline ${k === kategori ? "text-altin-400" : "text-yan-metin"}`}>
            {m.kategoriler[k].ad}
          </Link>
        ))}
      </nav>
    </header>
  );
}

function Alt({ dil, i }: { dil: SiteDili; i: Iletisim }) {
  const m = metinler(dil);
  return (
    <footer className="bg-lacivert-950 text-yan-metin">
      <div className="mx-auto grid max-w-[1120px] gap-8 px-4 py-10 text-sm sm:grid-cols-3">
        <div>
          <p className="h-baslik m-0 mb-2 text-base font-extrabold text-white">{SITE_ADI}</p>
          <p className="m-0 leading-relaxed">{m.uyari}</p>
        </div>
        <nav aria-label={m.menu.tedaviler}>
          <p className="m-0 mb-2 font-semibold text-white">{m.menu.tedaviler}</p>
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
            {KATEGORILER.map((k) => (
              <li key={k}>
                <Link href={sayfaYolu(dil, k)} className="text-yan-metin no-underline hover:text-altin-400">
                  {m.kategoriler[k].ad}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div id="iletisim">
          {(i.adres || i.telefon || i.eposta) && <p className="m-0 mb-2 font-semibold text-white">{m.iletisimBaslik}</p>}
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
            {i.adres && <li>{i.adres}</li>}
            {i.telefon && i.telHref && (
              <li>
                <a href={`tel:${i.telHref}`} className="text-yan-metin no-underline hover:text-altin-400">{i.telefon}</a>
              </li>
            )}
            {i.eposta && (
              <li>
                <a href={`mailto:${i.eposta}`} className="text-yan-metin no-underline hover:text-altin-400">{i.eposta}</a>
              </li>
            )}
            {i.saatler && <li>{m.calismaSaatleri}: {i.saatler}</li>}
          </ul>
        </div>
      </div>
      <div className="border-t border-lacivert-800">
        <div className="mx-auto flex max-w-[1120px] flex-wrap items-center justify-between gap-3 px-4 py-4 text-xs">
          <span>© {new Date().getFullYear()} {SITE_ADI}. {m.haklar}</span>
          <span className="flex gap-4">
            <Link href="/gizlilik" className="text-yan-metin no-underline hover:text-altin-400">{m.gizlilik}</Link>
            <Link href="/giris" rel="nofollow" className="text-yan-metin no-underline hover:text-altin-400">{m.menu.personel}</Link>
          </span>
        </div>
      </div>
    </footer>
  );
}

function BasvuruKutusu({ dil, kategori, i }: { dil: SiteDili; kategori?: Kategori; i: Iletisim }) {
  const m = metinler(dil);
  const adres = basvuruAdresi(kategori);
  return (
    <section className="rounded-2xl bg-lacivert-900 px-6 py-7 text-white sm:px-8">
      <h2 className="h-baslik m-0 text-xl font-extrabold">{m.basvuru}</h2>
      <p className="m-0 mt-2 max-w-[640px] text-[15px] leading-relaxed text-yan-metin">{m.basvuruAciklama}</p>
      <div className="mt-5 flex flex-wrap gap-3">
        {adres && (
          <a href={adres} rel="nofollow" className="rounded-xl bg-altin-500 px-5 py-3 font-semibold text-lacivert-950 no-underline hover:bg-altin-400">
            {m.basvuru}
          </a>
        )}
        {i.telHref && (
          <a href={`tel:${i.telHref}`} className="rounded-xl border border-lacivert-700 px-5 py-3 font-semibold text-white no-underline hover:border-altin-500">
            {m.ara}{i.telefon ? `: ${i.telefon}` : ""}
          </a>
        )}
      </div>
    </section>
  );
}

function Bolumler({ bolumler }: { bolumler: Bolum[] }) {
  return (
    <>
      {bolumler.map((b) => (
        <section key={b.baslik} className="mt-9">
          <h2 className="h-baslik m-0 mb-3 text-[22px] font-extrabold text-lacivert-900">{b.baslik}</h2>
          {b.liste && (
            <ul className="m-0 mb-3 flex list-disc flex-col gap-1.5 pl-5 text-[16px] leading-[1.7] text-govde">
              {b.liste.map((l) => <li key={l}>{l}</li>)}
            </ul>
          )}
          {b.paragraflar?.map((p) => (
            <p key={p.slice(0, 40)} className="m-0 mb-3 text-[16px] leading-[1.75] text-govde">{p}</p>
          ))}
        </section>
      ))}
    </>
  );
}

function Kabuk({ dil, kategori, i, children }: { dil: SiteDili; kategori?: Kategori; i: Iletisim; children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-white text-metin">
      <Ust dil={dil} kategori={kategori} />
      <main className="flex-1">{children}</main>
      <Alt dil={dil} i={i} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sayfalar
// ---------------------------------------------------------------------------

export async function AnaSayfa({ dil }: { dil: SiteDili }) {
  const m = metinler(dil);
  const i = await iletisimBilgisi();
  const veri = {
    "@context": "https://schema.org",
    "@graph": [
      klinikVerisi(dil, i),
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#site`,
        url: SITE_URL,
        name: SITE_ADI,
        inLanguage: ["tr", "en"],
        publisher: { "@id": `${SITE_URL}/#klinik` },
      },
    ],
  };
  return (
    <Kabuk dil={dil} i={i}>
      <JsonLd veri={veri} />
      <section className="bg-lacivert-900 text-white">
        <div className="mx-auto max-w-[1120px] px-4 pb-14 pt-12 sm:pt-16">
          <h1 className="h-baslik m-0 max-w-[760px] text-[32px] font-extrabold leading-tight sm:text-[44px]">{m.anaSayfa.h1}</h1>
          <p className="m-0 mt-4 max-w-[720px] text-[17px] leading-relaxed text-yan-metin">{m.anaSayfa.giris}</p>
        </div>
      </section>
      <div className="mx-auto max-w-[1120px] px-4 py-12">
        <h2 className="h-baslik m-0 mb-5 text-[24px] font-extrabold text-lacivert-900">{m.menu.tedaviler}</h2>
        <ul className="m-0 grid list-none gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3">
          {KATEGORILER.map((k) => {
            const ki = m.kategoriler[k];
            return (
              <li key={k} className="flex flex-col rounded-2xl border border-cizgi p-5 shadow-kart">
                <h3 className="h-baslik m-0 text-lg font-extrabold text-lacivert-900">
                  <Link href={sayfaYolu(dil, k)} className="text-lacivert-900 no-underline hover:text-altin-metin">{ki.ad}</Link>
                </h3>
                <p className="m-0 mt-2 flex-1 text-[15px] leading-relaxed text-ikincil">{ki.aciklama}</p>
                <Link href={sayfaYolu(dil, k)} className="mt-4 text-sm font-semibold text-altin-metin">
                  {m.detayliBilgi} <span aria-hidden="true">→</span>
                </Link>
              </li>
            );
          })}
        </ul>
        <div className="max-w-[780px]">
          <Bolumler bolumler={m.anaSayfa.bolumler} />
        </div>
        <div className="mt-10">
          <BasvuruKutusu dil={dil} i={i} />
        </div>
      </div>
    </Kabuk>
  );
}

export async function KategoriSayfasi({ dil, slug }: { dil: SiteDili; slug: string }) {
  const kategori = slugdanKategori(dil, slug);
  if (!kategori) notFound();
  const m = metinler(dil);
  const k = m.kategoriler[kategori];
  const i = await iletisimBilgisi();
  const url = SITE_URL + sayfaYolu(dil, kategori);
  const veri = {
    "@context": "https://schema.org",
    "@graph": [
      klinikVerisi(dil, i),
      {
        "@type": "MedicalWebPage",
        "@id": `${url}#sayfa`,
        url,
        name: k.baslik,
        description: k.aciklama,
        inLanguage: dil,
        audience: { "@type": "Patient" },
        about: { "@id": `${url}#islem` },
        publisher: { "@id": `${SITE_URL}/#klinik` },
        breadcrumb: {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: m.menu.anaSayfa, item: SITE_URL + sayfaYolu(dil) },
            { "@type": "ListItem", position: 2, name: k.ad, item: url },
          ],
        },
      },
      {
        "@type": k.islemTuru,
        "@id": `${url}#islem`,
        name: k.islemAdi,
        description: k.giris,
        bodyLocation: k.vucutBolgesi,
        url,
      },
      {
        "@type": "FAQPage",
        "@id": `${url}#sss`,
        mainEntity: k.sorular.map((s) => ({
          "@type": "Question",
          name: s.soru,
          acceptedAnswer: { "@type": "Answer", text: s.cevap },
        })),
      },
    ],
  };

  return (
    <Kabuk dil={dil} kategori={kategori} i={i}>
      <JsonLd veri={veri} />
      <section className="bg-lacivert-900 text-white">
        <div className="mx-auto max-w-[1120px] px-4 pb-12 pt-8">
          <nav aria-label="breadcrumb" className="mb-5 text-[13px] text-yan-ikon">
            <Link href={sayfaYolu(dil)} className="text-yan-ikon no-underline hover:text-altin-400">{m.menu.anaSayfa}</Link>
            <span aria-hidden="true"> / </span>
            <span className="text-yan-metin">{k.ad}</span>
          </nav>
          <h1 className="h-baslik m-0 max-w-[760px] text-[30px] font-extrabold leading-tight sm:text-[40px]">{k.h1}</h1>
          <p className="m-0 mt-4 max-w-[760px] text-[17px] leading-relaxed text-yan-metin">{k.giris}</p>
        </div>
      </section>
      <div className="mx-auto grid max-w-[1120px] gap-10 px-4 py-10 lg:grid-cols-[minmax(0,1fr)_300px]">
        <article className="min-w-0">
          <Bolumler bolumler={k.bolumler} />
          <section className="mt-10">
            <h2 className="h-baslik m-0 mb-4 text-[22px] font-extrabold text-lacivert-900">{m.sssBaslik}</h2>
            <div className="flex flex-col gap-3">
              {k.sorular.map((s) => (
                <details key={s.soru} className="rounded-xl border border-cizgi px-5 py-4 open:bg-zemin">
                  <summary className="cursor-pointer font-semibold text-lacivert-900">
                    <h3 className="m-0 inline text-[16px]">{s.soru}</h3>
                  </summary>
                  <p className="m-0 mt-3 text-[15px] leading-[1.7] text-govde">{s.cevap}</p>
                </details>
              ))}
            </div>
          </section>
          <p className="m-0 mt-8 rounded-xl bg-altin-100 px-5 py-4 text-[14px] leading-relaxed text-altin-metin">{m.uyari}</p>
          <div className="mt-8">
            <BasvuruKutusu dil={dil} kategori={kategori} i={i} />
          </div>
        </article>
        <aside>
          <nav aria-label={m.digerTedaviler} className="rounded-2xl border border-cizgi p-5 lg:sticky lg:top-24">
            <p className="h-baslik m-0 mb-3 font-extrabold text-lacivert-900">{m.digerTedaviler}</p>
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {KATEGORILER.filter((x) => x !== kategori).map((x) => (
                <li key={x}>
                  <Link href={sayfaYolu(dil, x)} className="text-[15px] text-baglanti no-underline hover:underline">{m.kategoriler[x].ad}</Link>
                </li>
              ))}
            </ul>
          </nav>
        </aside>
      </div>
    </Kabuk>
  );
}
