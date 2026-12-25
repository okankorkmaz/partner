# Proje 1 – Saç Ekimi CRM ve İş Ortağı Yönetim Platformu

Saç ekimi klinikleri için müşteri, lead, satış, berber/iş ortağı, randevu, görev, teklif, ödeme ve komisyon süreçlerini tek yerden yöneten web tabanlı CRM.

**Teknoloji:** Next.js 16 (App Router) · Supabase (PostgreSQL, Auth, RLS) · Tailwind CSS 4 · Vercel

## Geliştirme aşamaları

| Aşama | Kapsam | Durum |
|---|---|---|
| 1 | Proje iskeleti, veritabanı şeması ve RLS, giriş, rol bazlı menü, ana sayfa | ✅ |
| 2 | Müşteriler, lead havuzu ve sahiplenme, müşteri kartı, görüşmeler | ⏳ |
| 3 | Satış aşamaları (Kanban/liste), berber yönetimi ve komisyon anlaşmaları | ⏳ |
| 4 | Randevular (günlük/haftalık takvim) ve görevler (liste/Kanban, alt görev) | ⏳ |
| 5 | Teklif, ödeme planı, tahsilat onayı, komisyonlar | ⏳ |
| 6 | Raporlar, Excel dışa aktarma, bildirimler, kullanıcı ve yetki ayarları, müşteri portalı | ⏳ |

## Roller

Ana Yönetici · Yönetici · Satış Yöneticisi · Berber / İş Ortağı · Müşteri. Her rol yalnızca kendi menüsünü görür; veri erişimi veritabanında **satır düzeyi güvenlik (RLS)** ile sınırlandırılır (arayüz atlatılsa bile).

Önemli iş kuralları veritabanında uygulanır:

- Sahiplenilmemiş lead'de telefon gizli, ad kısaltılmış (`lead_havuzu()`); aynı anda tek sorumlu (`musteri_sahiplen()`).
- Telefon üzerinden mükerrer kontrolü (`0532…`, `+90 532…` aynı kabul edilir); mükerrerde yeni kayıt açılmaz, sorumlu ve yöneticiler uyarılır.
- Berber müşterinin telefonunu, notlarını, teklif ve finans bilgisini göremez (`yonlendirmelerim()`).
- Diğer satış yöneticileri başkasının müşterisini yalnızca sınırlı görür (`musteri_rehberi()`).
- Randevu çakışması engellenir; iptalde, kayıpta, pasife almada neden zorunlu.
- Tahsilatı oluşturan kişi onaylayamaz; onay yalnızca yöneticide.
- Alt görevler bitmeden ana görev tamamlanamaz (yönetici istisnası hariç).
- Kritik tablolarda değiştirilemez denetim kaydı (`denetim_kayitlari`).

## Kurulum

```bash
npm install
cp .env.example .env.local   # Supabase URL ve publishable key girin
npm run dev
```

### Supabase

1. Supabase projesinde `supabase/migrations/` altındaki SQL dosyasını çalıştırın (CLI ile: `npx supabase link` ardından `npx supabase db push`).
2. **Authentication → Sign In / Providers** altında yeni kayıtları (sign-ups) kapatın; kullanıcılar yönetici tarafından eklenir.
3. **Authentication → URL Configuration**: Site URL'yi canlı adres yapın, Redirect URL'lere `https://<alan-adı>/auth/callback` ekleyin.
4. İlk eklenen kullanıcı otomatik olarak **Ana Yönetici** olur. Sonrakiler pasif oluşturulur; rol ve aktiflik yönetici tarafından verilir (Ayarlar modülü gelene kadar Supabase panelinden `profiller` tablosunda).

### Yerel geliştirme (Docker ile)

```bash
npx supabase start      # yerel Supabase + şema + demo verisi
npx supabase db reset   # veritabanını sıfırlayıp demo verisini yeniden yükler
```

Demo hesapları (yalnızca yerel `supabase/seed.sql`, şifre `Demo12345!`): `yonetici`, `satis`, `satis2`, `berber`, `musteri` (kullanıcı adı veya `@demo.local` e-postası ile).

### Testler

```bash
supabase/tests/calistir.sh   # yerel PostgreSQL üzerinde şemayı kurar ve RLS/iş kuralı testlerini çalıştırır
npm run lint && npm test && npm run build
```

## Vercel

Depo Vercel'e bağlandıktan sonra ortam değişkenleri: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`; isteğe bağlı `DEMO_EPOSTA` / `DEMO_SIFRE` (giriş ekranında “Demo Girişi” düğmesi) ve `NEXT_PUBLIC_DESTEK_EPOSTA` (alt bilgide destek adresi).

## Arayüz dili (Türkçe / English / Italiano / Français / Polski / Deutsch / Oʻzbekcha)

Arayüz Türkçe yazılır; karşılıklar `src/lib/i18n/sozluk-en.ts`, `sozluk-it.ts`, `sozluk-fr.ts`, `sozluk-pl.ts`, `sozluk-de.ts` ve `sozluk-uz.ts` sözlüklerindedir
(anahtarlar Türkçe kaynak metindir, altı sözlükte aynıdır). Sözlükler istemci paketine girmez: sunucu hepsini yükler,
tarayıcıya yalnızca etkin dilin sözlüğü sayfaya gömülü olarak gelir (Türkçede hiç gelmez).

- Ekrandaki metinler `cevir("Kaydet")` ile çevrilir. Değişkenli metinler yer tutucuyla yazılır: `cevir("{0} kayıt", n)`.
  Sözlükte olmayan metin (müşteri adı, telefon…) olduğu gibi kalır; `"12 gün önce"` gibi çalışma anında oluşan
  metinler sözlükteki `"{0} gün önce"` deseniyle eşleştirilir.
- Etkin dil: kullanıcının seçimi (`dil` çerezi + hesabın kendi tercihi), yoksa Ayarlar → Genel Ayarlar → Arayüz dili.
  Kullanıcı dili profil menüsünden, giriş ve QR başvuru ekranında sağ üstteki TR / EN / IT / FR / PL / DE / UZ düğmesinden değiştirir.
- Tarih, sayı ve para biçimleri `yerel()` ile (tr-TR / en-GB / it-IT / fr-FR / pl-PL / de-DE) biçimlenir; `"tr-TR"` sabit yazılmaz.
  Özbekçede `yerel()` ru-RU döner, çünkü Chrome'da Özbekçe yerel verisi yoktur; ay, gün ve ülke adları Intl ile değil sözlükten üretilir.
- Yeni ekran ekledikten sonra: `npm run ceviri:sar` JSX metinlerini `cevir()` ile sarar, `npm run ceviri:kontrol`
  sözlükte karşılığı olmayan metinleri listeler (`--dil it` / `--dil fr` / `--dil pl` / `--dil de` / `--dil uz` ile diğer sözlükler, `--sql` ile veritabanı
  metinleri de taranır). Yeni metin altı sözlüğe de eklenmelidir.
- Veritabanı anahtarları, karşılaştırılan değerler ve kaydedilen veriler Türkçe kalır; çeviri yalnızca gösterimde yapılır.

## İlk sürüm sınırları

Harici entegrasyon yoktur (SMS, WhatsApp, e-posta servisi, sanal POS, banka, takvim). Bildirimler CRM içidir. Şifre yenileme talebi Ana Yöneticiye CRM içinden bildirilir; Ana Yönetici oluşturduğu tek kullanımlık bağlantıyı kullanıcıya iletir.
