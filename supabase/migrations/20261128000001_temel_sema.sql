-- =====================================================================
-- Proje 1 – Saç Ekimi CRM
-- 1. aşama: temel veri modeli, rol bazlı erişim (RLS) ve iş kuralları
--
-- Not: Veritabanındaki anahtar değerler (enum) ASCII tutulur; arayüzde
-- her değer Türkçe etiketiyle gösterilir (src/lib/etiketler.ts).
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Enum tipleri
-- ---------------------------------------------------------------------
create type public.kullanici_rolu as enum (
  'ana_yonetici', 'yonetici', 'satis_yoneticisi', 'berber', 'musteri'
);

create type public.musteri_durumu as enum ('aktif', 'pasif', 'arsiv', 'birlesik');
create type public.musteri_kaynagi as enum ('berber', 'form', 'manuel');

create type public.berber_durumu as enum (
  'davet_bekliyor', 'aktif', 'beklemede', 'askiya_alindi', 'sonlandirildi'
);
create type public.komisyon_modeli as enum ('sabit', 'yuzde', 'ozel', 'komisyonsuz');
create type public.para_birimi as enum ('TRY', 'EUR', 'USD');

create type public.asama_grubu as enum ('gorusme', 'teklif', 'satis', 'kapanis', 'kayip');

create type public.gorusme_sonucu as enum ('basarili', 'cevap_bekleniyor', 'ulasilamadi');

create type public.randevu_durumu as enum ('talep_edildi', 'onaylandi', 'tamamlandi', 'iptal');
create type public.randevu_sonucu as enum (
  'gorusme_yapildi', 'yeni_randevu', 'teklif_asamasi', 'devam_etmiyor'
);

create type public.gorev_onceligi as enum ('yuksek', 'normal', 'dusuk');
create type public.gorev_durumu as enum (
  'yapilacak', 'devam_ediyor', 'beklemede', 'tamamlandi', 'iptal'
);

create type public.teklif_durumu as enum ('taslak', 'sunuldu', 'kabul', 'ret', 'gecersiz');
create type public.odeme_durumu as enum ('bekliyor', 'kismen_odendi', 'odendi', 'gecikti', 'iptal');
create type public.tahsilat_durumu as enum ('onay_bekliyor', 'onaylandi', 'reddedildi');
create type public.komisyon_durumu as enum ('bekleyen', 'hak_edildi', 'odendi', 'iptal');

-- ---------------------------------------------------------------------
-- Ortak yardımcılar
-- ---------------------------------------------------------------------
create or replace function public.guncellenme_zamani()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- Telefonu karşılaştırılabilir biçime indirger; mükerrer kontrolü bunun üzerinden yapılır.
-- Türkiye numaraları "0532…", "+90 532…", "532…" biçimlerinde aynı sonucu verir.
create or replace function public.telefon_normallestir(p text)
returns text language sql immutable as $$
  select nullif(
    case
      when d ~ '^90\d{10}$' then substr(d, 3)
      when d ~ '^0\d{10}$'  then substr(d, 2)
      when d ~ '^00'        then substr(d, 3)
      else d
    end, '')
  from (select regexp_replace(coalesce(p, ''), '\D', '', 'g') as d) x
$$;

-- ---------------------------------------------------------------------
-- Kullanıcı profilleri
-- ---------------------------------------------------------------------
create table public.profiller (
  id          uuid primary key references auth.users (id) on delete cascade,
  ad_soyad    text not null default '',
  e_posta     text,
  kullanici_adi text unique,
  telefon     text,
  rol         public.kullanici_rolu not null default 'musteri',
  aktif       boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create trigger profiller_guncellenme before update on public.profiller
  for each row execute function public.guncellenme_zamani();

-- Oturumdaki kullanıcının rolü (aktif değilse null döner → hiçbir yetki yok).
create or replace function public.aktif_rol()
returns public.kullanici_rolu
language sql stable security definer set search_path = public as $$
  select rol from public.profiller where id = auth.uid() and aktif
$$;

create or replace function public.yonetici_mi()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.aktif_rol() in ('ana_yonetici', 'yonetici'), false)
$$;

create or replace function public.ana_yonetici_mi()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.aktif_rol() = 'ana_yonetici', false)
$$;

create or replace function public.satisci_mi()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.aktif_rol() = 'satis_yoneticisi', false)
$$;

-- Yeni auth kullanıcısı → profil. İlk kullanıcı Ana Yönetici olur;
-- diğerleri pasif oluşturulur ve yönetici tarafından etkinleştirilir.
-- Rol yalnızca sunucu tarafında ayarlanabilen app_metadata'dan okunur.
create or replace function public.yeni_kullanici_profili()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  ilk boolean;
  istenen_rol public.kullanici_rolu;
begin
  select not exists (select 1 from public.profiller) into ilk;
  begin
    istenen_rol := (new.raw_app_meta_data ->> 'rol')::public.kullanici_rolu;
  exception when others then
    istenen_rol := null;
  end;

  insert into public.profiller (id, ad_soyad, e_posta, rol, aktif)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'ad_soyad', split_part(coalesce(new.email, ''), '@', 1)),
    new.email,
    case when ilk then 'ana_yonetici' else coalesce(istenen_rol, 'musteri') end,
    ilk or coalesce((new.raw_app_meta_data ->> 'aktif')::boolean, false)
  );
  return new;
end $$;

create trigger auth_yeni_kullanici
  after insert on auth.users
  for each row execute function public.yeni_kullanici_profili();

-- Profil değişikliklerinde rol/aktiflik yalnızca yöneticiler tarafından değiştirilebilir;
-- Yönetici, Ana Yönetici hesabına dokunamaz ve kimseyi Ana Yönetici yapamaz.
create or replace function public.profil_koruma()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then
    return new; -- servis anahtarı / SQL konsolu
  end if;
  if (new.rol is distinct from old.rol or new.aktif is distinct from old.aktif) then
    if not public.yonetici_mi() then
      raise exception 'Rol veya hesap durumu değiştirme yetkiniz yok.';
    end if;
    if not public.ana_yonetici_mi()
       and (old.rol = 'ana_yonetici' or new.rol = 'ana_yonetici') then
      raise exception 'Ana Yönetici hesapları yalnızca Ana Yönetici tarafından yönetilebilir.';
    end if;
    if new.id = auth.uid() then
      raise exception 'Kendi rolünüzü veya hesap durumunuzu değiştiremezsiniz.';
    end if;
  end if;
  return new;
end $$;
create trigger profiller_koruma before update on public.profiller
  for each row execute function public.profil_koruma();

-- Kullanıcı adıyla girişte e-postayı bulur (yalnızca aktif hesaplar).
create or replace function public.kullanici_adi_eposta(p_kullanici_adi text)
returns text language sql stable security definer set search_path = public as $$
  select e_posta from public.profiller
  where lower(kullanici_adi) = lower(trim(p_kullanici_adi)) and aktif
  limit 1
$$;

-- ---------------------------------------------------------------------
-- Denetim kaydı (değiştirilemez)
-- ---------------------------------------------------------------------
create table public.denetim_kayitlari (
  id          bigint generated always as identity primary key,
  kullanici_id uuid references public.profiller (id),
  islem       text not null,
  tablo       text not null,
  kayit_id    text,
  onceki      jsonb,
  yeni        jsonb,
  gerekce     text,
  created_at  timestamptz not null default now()
);
create index denetim_tablo_kayit on public.denetim_kayitlari (tablo, kayit_id);

create or replace function public.denetim_yaz()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_id text;
begin
  v_id := case when tg_op = 'DELETE' then (to_jsonb(old) ->> 'id') else (to_jsonb(new) ->> 'id') end;
  insert into public.denetim_kayitlari (kullanici_id, islem, tablo, kayit_id, onceki, yeni)
  values (
    auth.uid(),
    lower(tg_op),
    tg_table_name,
    v_id,
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end
  );
  return coalesce(new, old);
end $$;

create or replace function public.denetim_degistirilemez()
returns trigger language plpgsql as $$
begin
  raise exception 'Denetim kayıtları değiştirilemez veya silinemez.';
end $$;
create trigger denetim_koruma before update or delete on public.denetim_kayitlari
  for each row execute function public.denetim_degistirilemez();

create trigger profiller_denetim after update on public.profiller
  for each row execute function public.denetim_yaz();

-- ---------------------------------------------------------------------
-- Berber / İş Ortağı
-- ---------------------------------------------------------------------
create table public.is_ortaklari (
  id              uuid primary key default gen_random_uuid(),
  kullanici_id    uuid unique references public.profiller (id),
  ad_soyad        text not null,
  isletme_adi     text,
  telefon         text,
  sehir           text,
  durum           public.berber_durumu not null default 'davet_bekliyor',
  yonlendirme_kodu text not null unique default substr(replace(gen_random_uuid()::text, '-', ''), 1, 10),
  notlar          text,
  olusturan_id    uuid references public.profiller (id) default auth.uid(),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create trigger is_ortaklari_guncellenme before update on public.is_ortaklari
  for each row execute function public.guncellenme_zamani();
create trigger is_ortaklari_denetim after insert or update or delete on public.is_ortaklari
  for each row execute function public.denetim_yaz();

-- Komisyon anlaşmaları tarihçeli tutulur: yeni anlaşma eklenir, eskisi kapanır.
create table public.komisyon_anlasmalari (
  id              uuid primary key default gen_random_uuid(),
  is_ortagi_id    uuid not null references public.is_ortaklari (id),
  model           public.komisyon_modeli not null,
  tutar           numeric(12, 2),
  yuzde           numeric(5, 2),
  para_birimi     public.para_birimi not null default 'TRY',
  hak_edis_kosulu text,
  odeme_periyodu  text,
  aciklama        text,
  baslangic       date not null default current_date,
  bitis           date,
  olusturan_id    uuid references public.profiller (id) default auth.uid(),
  created_at      timestamptz not null default now()
);
create trigger komisyon_anlasmalari_denetim after insert or update or delete on public.komisyon_anlasmalari
  for each row execute function public.denetim_yaz();

-- Oturumdaki berberin iş ortağı kaydı
create or replace function public.benim_is_ortagi_id()
returns uuid language sql stable security definer set search_path = public as $$
  select o.id from public.is_ortaklari o
  where o.kullanici_id = auth.uid() and public.aktif_rol() = 'berber'
$$;

-- ---------------------------------------------------------------------
-- Satış aşamaları (yönetilebilir)
-- ---------------------------------------------------------------------
create table public.satis_asamalari (
  id        smallint generated by default as identity primary key,
  ad        text not null unique,
  sira      smallint not null,
  grup      public.asama_grubu not null,
  aktif     boolean not null default true
);

insert into public.satis_asamalari (ad, sira, grup) values
  ('Yeni Talep', 1, 'gorusme'),
  ('İletişim Bekliyor', 2, 'gorusme'),
  ('İletişim Kuruldu', 3, 'gorusme'),
  ('Ön Değerlendirme', 4, 'gorusme'),
  ('Randevu Planlandı', 5, 'gorusme'),
  ('Randevu Gerçekleşti', 6, 'gorusme'),
  ('Teklif Sunuldu', 7, 'teklif'),
  ('Ödeme Bekleniyor', 8, 'teklif'),
  ('Onaylandı', 9, 'satis'),
  ('Operasyon Başladı', 10, 'satis'),
  ('İşlem Tamamlandı', 11, 'satis'),
  ('Takip / Kapatıldı', 12, 'kapanis'),
  ('İptal', 13, 'kayip'),
  ('Kaybedildi', 14, 'kayip');

-- ---------------------------------------------------------------------
-- Müşteriler (tek ana kayıt)
-- ---------------------------------------------------------------------
create table public.musteriler (
  id              uuid primary key default gen_random_uuid(),
  ad_soyad        text not null,
  telefon         text not null,
  telefon_norm    text generated always as (public.telefon_normallestir(telefon)) stored,
  e_posta         text,
  sehir           text,
  talep           text,
  dusunulen_tarih date,
  aciklama        text,
  durum           public.musteri_durumu not null default 'aktif',
  durum_gerekcesi text,
  kaynak          public.musteri_kaynagi not null default 'manuel',
  is_ortagi_id    uuid references public.is_ortaklari (id),
  sorumlu_id      uuid references public.profiller (id),
  sahiplenme_tarihi timestamptz,
  form_tamamlandi boolean not null default false,
  portal_kullanici_id uuid unique references public.profiller (id),
  birlesen_ana_id uuid references public.musteriler (id),
  olusturan_id    uuid references public.profiller (id) default auth.uid(),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create unique index musteriler_telefon_tekil on public.musteriler (telefon_norm)
  where durum <> 'birlesik';
create index musteriler_sorumlu on public.musteriler (sorumlu_id);
create index musteriler_is_ortagi on public.musteriler (is_ortagi_id);
create index musteriler_olusturma on public.musteriler (created_at desc);

create trigger musteriler_guncellenme before update on public.musteriler
  for each row execute function public.guncellenme_zamani();
create trigger musteriler_denetim after insert or update or delete on public.musteriler
  for each row execute function public.denetim_yaz();

-- Kaynak berber ve sorumlu değişikliği kuralları
create or replace function public.musteri_koruma()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;
  if new.is_ortagi_id is distinct from old.is_ortagi_id and not public.yonetici_mi() then
    raise exception 'Kaynak berber yalnızca yetkili yönetici tarafından değiştirilebilir.';
  end if;
  -- Sahiplenme (boştan kendine) serbest; devir yalnızca yönetici.
  if new.sorumlu_id is distinct from old.sorumlu_id and not public.yonetici_mi()
     and not (old.sorumlu_id is null and new.sorumlu_id = auth.uid() and public.satisci_mi()) then
    raise exception 'Müşteri devri yönetici onayına tabidir.';
  end if;
  if new.durum is distinct from old.durum and new.durum in ('pasif', 'arsiv')
     and coalesce(trim(new.durum_gerekcesi), '') = '' then
    raise exception 'Pasife alma ve arşivleme için gerekçe zorunludur.';
  end if;
  return new;
end $$;
create trigger musteriler_koruma before update on public.musteriler
  for each row execute function public.musteri_koruma();

-- Müşteri üzerinde tam (iletişim bilgisi dahil) erişim hakkı
create or replace function public.musteri_tam_erisim(p_musteri uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.yonetici_mi() or exists (
    select 1 from public.musteriler m
    where m.id = p_musteri and m.sorumlu_id = auth.uid() and public.satisci_mi()
  )
$$;

-- ---------------------------------------------------------------------
-- Etiketler
-- ---------------------------------------------------------------------
create table public.etiketler (
  id    smallint generated by default as identity primary key,
  ad    text not null unique,
  renk  text not null default '#1e3a6e'
);
insert into public.etiketler (ad, renk) values
  ('Yeni Başvuru', '#2563eb'),
  ('Yüksek Potansiyel', '#c9a24a'),
  ('Teklif Bekliyor', '#f59e0b'),
  ('Geri Dönüş Bekliyor', '#7c3aed'),
  ('İşlem Tamamlandı', '#16a34a');

create table public.musteri_etiketleri (
  musteri_id uuid references public.musteriler (id) on delete cascade,
  etiket_id  smallint references public.etiketler (id) on delete cascade,
  primary key (musteri_id, etiket_id)
);

-- ---------------------------------------------------------------------
-- Satış süreçleri ve aşama geçmişi
-- ---------------------------------------------------------------------
create table public.satis_surecleri (
  id            uuid primary key default gen_random_uuid(),
  musteri_id    uuid not null references public.musteriler (id),
  sorumlu_id    uuid references public.profiller (id),
  asama_id      smallint not null references public.satis_asamalari (id) default 1,
  kayip_nedeni  text,
  acik          boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index satis_surecleri_musteri on public.satis_surecleri (musteri_id);
create trigger satis_surecleri_guncellenme before update on public.satis_surecleri
  for each row execute function public.guncellenme_zamani();

create table public.asama_gecmisi (
  id          bigint generated always as identity primary key,
  surec_id    uuid not null references public.satis_surecleri (id) on delete cascade,
  onceki_asama_id smallint references public.satis_asamalari (id),
  yeni_asama_id   smallint not null references public.satis_asamalari (id),
  degistiren_id uuid references public.profiller (id) default auth.uid(),
  aciklama    text,
  created_at  timestamptz not null default now()
);

create or replace function public.asama_kaydet()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_grup public.asama_grubu;
begin
  select grup into v_grup from public.satis_asamalari where id = new.asama_id;
  if v_grup = 'kayip' and coalesce(trim(new.kayip_nedeni), '') = '' then
    raise exception 'İptal veya Kaybedildi durumunda neden zorunludur.';
  end if;
  new.acik := v_grup not in ('kayip', 'kapanis');
  return new;
end $$;
create trigger satis_surecleri_asama before insert or update on public.satis_surecleri
  for each row execute function public.asama_kaydet();

create or replace function public.asama_gecmisi_yaz()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.asama_id is distinct from old.asama_id then
    insert into public.asama_gecmisi (surec_id, onceki_asama_id, yeni_asama_id, aciklama)
    values (new.id, case when tg_op = 'UPDATE' then old.asama_id end, new.asama_id, new.kayip_nedeni);
  end if;
  return new;
end $$;
create trigger satis_surecleri_gecmis after insert or update on public.satis_surecleri
  for each row execute function public.asama_gecmisi_yaz();

-- ---------------------------------------------------------------------
-- Aktiviteler (müşteri zaman çizelgesi) ve görüşmeler
-- ---------------------------------------------------------------------
create table public.aktiviteler (
  id          bigint generated always as identity primary key,
  musteri_id  uuid references public.musteriler (id) on delete cascade,
  kullanici_id uuid references public.profiller (id) default auth.uid(),
  tur         text not null,   -- musteri, randevu, teklif, tahsilat, gorusme, gorev, asama, sahiplenme
  aciklama    text not null,
  created_at  timestamptz not null default now()
);
create index aktiviteler_musteri on public.aktiviteler (musteri_id, created_at desc);
create index aktiviteler_zaman on public.aktiviteler (created_at desc);

create table public.gorusmeler (
  id          uuid primary key default gen_random_uuid(),
  musteri_id  uuid not null references public.musteriler (id) on delete cascade,
  surec_id    uuid references public.satis_surecleri (id),
  kullanici_id uuid references public.profiller (id) default auth.uid(),
  tarih       timestamptz not null default now(),
  sure_dakika integer,
  sonuc       public.gorusme_sonucu not null,
  notlar      text,
  gizli       boolean not null default false,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Randevular
-- ---------------------------------------------------------------------
create table public.randevu_turleri (
  id          smallint generated by default as identity primary key,
  ad          text not null unique,
  sure_dakika integer not null,
  aktif       boolean not null default true
);
insert into public.randevu_turleri (ad, sure_dakika) values
  ('Ön Görüşme', 30), ('Doktor Muayenesi', 30), ('Saç Ekimi İşlemi', 360);

create table public.randevular (
  id          uuid primary key default gen_random_uuid(),
  musteri_id  uuid not null references public.musteriler (id),
  surec_id    uuid references public.satis_surecleri (id),
  sorumlu_id  uuid not null references public.profiller (id) default auth.uid(),
  tur_id      smallint not null references public.randevu_turleri (id),
  baslangic   timestamptz not null,
  bitis       timestamptz not null,
  durum       public.randevu_durumu not null default 'onaylandi',
  notlar      text,
  sonuc       public.randevu_sonucu,
  sonuc_aciklama text,
  iptal_nedeni text,
  olusturan_id uuid references public.profiller (id) default auth.uid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  check (bitis > baslangic)
);
create index randevular_zaman on public.randevular (baslangic);
create index randevular_musteri on public.randevular (musteri_id);
create trigger randevular_guncellenme before update on public.randevular
  for each row execute function public.guncellenme_zamani();
create trigger randevular_denetim after insert or update or delete on public.randevular
  for each row execute function public.denetim_yaz();

-- Aynı sorumluya çakışan randevu verilemez; iptalde neden zorunlu.
create or replace function public.randevu_kontrol()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.durum = 'iptal' and coalesce(trim(new.iptal_nedeni), '') = '' then
    raise exception 'Randevu iptalinde neden zorunludur.';
  end if;
  if new.durum <> 'iptal' and exists (
    select 1 from public.randevular r
    where r.sorumlu_id = new.sorumlu_id
      and r.id <> new.id
      and r.durum <> 'iptal'
      and tstzrange(r.baslangic, r.bitis) && tstzrange(new.baslangic, new.bitis)
  ) then
    raise exception 'Bu saat aralığında sorumlunun başka bir randevusu var. Lütfen başka bir saat seçin.';
  end if;
  return new;
end $$;
create trigger randevular_kontrol before insert or update on public.randevular
  for each row execute function public.randevu_kontrol();

-- ---------------------------------------------------------------------
-- Görevler
-- ---------------------------------------------------------------------
create table public.gorevler (
  id          uuid primary key default gen_random_uuid(),
  ust_gorev_id uuid references public.gorevler (id) on delete cascade,
  baslik      text not null,
  aciklama    text,
  sorumlu_id  uuid references public.profiller (id),
  kategori    text,
  oncelik     public.gorev_onceligi not null default 'normal',
  durum       public.gorev_durumu not null default 'yapilacak',
  durum_gerekcesi text,
  son_tarih   timestamptz,
  musteri_id  uuid references public.musteriler (id),
  surec_id    uuid references public.satis_surecleri (id),
  arsiv       boolean not null default false,
  olusturan_id uuid references public.profiller (id) default auth.uid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index gorevler_sorumlu on public.gorevler (sorumlu_id, durum);
create trigger gorevler_guncellenme before update on public.gorevler
  for each row execute function public.guncellenme_zamani();

create or replace function public.gorev_kontrol()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.ust_gorev_id is not null and exists (
    select 1 from public.gorevler where id = new.ust_gorev_id and ust_gorev_id is not null
  ) then
    raise exception 'Alt görevlerin alt görevi olamaz.';
  end if;
  if new.durum in ('beklemede', 'iptal') and coalesce(trim(new.durum_gerekcesi), '') = ''
     and (tg_op = 'INSERT' or new.durum is distinct from old.durum) then
    raise exception 'Beklemede ve iptal durumları için neden zorunludur.';
  end if;
  if new.durum = 'tamamlandi' and new.ust_gorev_id is null
     and (tg_op = 'INSERT' or old.durum is distinct from 'tamamlandi')
     and exists (
       select 1 from public.gorevler a
       where a.ust_gorev_id = new.id and a.durum not in ('tamamlandi', 'iptal')
     )
     and not public.yonetici_mi() then
    raise exception 'Tüm alt görevler tamamlanmadan ana görev tamamlanamaz.';
  end if;
  return new;
end $$;
create trigger gorevler_kontrol before insert or update on public.gorevler
  for each row execute function public.gorev_kontrol();

create table public.gorev_yorumlari (
  id          bigint generated always as identity primary key,
  gorev_id    uuid not null references public.gorevler (id) on delete cascade,
  kullanici_id uuid references public.profiller (id) default auth.uid(),
  yorum       text not null,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Teklif, ödeme planı ve tahsilat
-- ---------------------------------------------------------------------
create table public.teklifler (
  id            uuid primary key default gen_random_uuid(),
  musteri_id    uuid not null references public.musteriler (id),
  surec_id      uuid references public.satis_surecleri (id),
  versiyon      integer not null default 1,
  paket         text not null,
  normal_fiyat  numeric(12, 2) not null,
  indirim       numeric(12, 2) not null default 0,
  son_fiyat     numeric(12, 2) generated always as (normal_fiyat - indirim) stored,
  para_birimi   public.para_birimi not null default 'TRY',
  dahil_hizmetler text,
  odeme_secenekleri text,
  gecerlilik    date,
  durum         public.teklif_durumu not null default 'taslak',
  olusturan_id  uuid references public.profiller (id) default auth.uid(),
  created_at    timestamptz not null default now(),
  unique (surec_id, versiyon)
);
create trigger teklifler_denetim after insert or update or delete on public.teklifler
  for each row execute function public.denetim_yaz();

create table public.odeme_kalemleri (
  id          uuid primary key default gen_random_uuid(),
  teklif_id   uuid not null references public.teklifler (id),
  musteri_id  uuid not null references public.musteriler (id),
  aciklama    text not null,          -- Kapora, 1. Taksit, Kalan Bakiye…
  tutar       numeric(12, 2) not null check (tutar > 0),
  para_birimi public.para_birimi not null default 'TRY',
  vade        date not null,
  durum       public.odeme_durumu not null default 'bekliyor',
  created_at  timestamptz not null default now()
);

create table public.tahsilatlar (
  id            uuid primary key default gen_random_uuid(),
  musteri_id    uuid not null references public.musteriler (id),
  odeme_kalemi_id uuid references public.odeme_kalemleri (id),
  tutar         numeric(12, 2) not null check (tutar > 0),
  para_birimi   public.para_birimi not null default 'TRY',
  tarih         date not null default current_date,
  yontem        text not null default 'Nakit',
  durum         public.tahsilat_durumu not null default 'onay_bekliyor',
  ret_gerekcesi text,
  olusturan_id  uuid not null references public.profiller (id) default auth.uid(),
  onaylayan_id  uuid references public.profiller (id),
  onay_tarihi   timestamptz,
  created_at    timestamptz not null default now()
);
create trigger tahsilatlar_denetim after insert or update or delete on public.tahsilatlar
  for each row execute function public.denetim_yaz();

create or replace function public.tahsilat_kontrol()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and new.durum is distinct from old.durum then
    if auth.uid() is not null and not public.yonetici_mi() then
      raise exception 'Tahsilat onayı yalnızca yetkili yönetici tarafından verilebilir.';
    end if;
    if auth.uid() is not null and old.olusturan_id = auth.uid() then
      raise exception 'Kendi oluşturduğunuz tahsilatı onaylayamaz veya reddedemezsiniz.';
    end if;
    if new.durum = 'reddedildi' and coalesce(trim(new.ret_gerekcesi), '') = '' then
      raise exception 'Reddedilen tahsilat için gerekçe zorunludur.';
    end if;
    new.onaylayan_id := auth.uid();
    new.onay_tarihi := now();
  end if;
  if tg_op = 'UPDATE' and old.durum = 'onaylandi' and auth.uid() is not null
     and not public.yonetici_mi() then
    raise exception 'Onaylanmış tahsilat değiştirilemez.';
  end if;
  return new;
end $$;
create trigger tahsilatlar_kontrol before update on public.tahsilatlar
  for each row execute function public.tahsilat_kontrol();

-- ---------------------------------------------------------------------
-- Komisyonlar
-- ---------------------------------------------------------------------
create table public.komisyonlar (
  id            uuid primary key default gen_random_uuid(),
  is_ortagi_id  uuid not null references public.is_ortaklari (id),
  musteri_id    uuid not null references public.musteriler (id),
  anlasma_id    uuid references public.komisyon_anlasmalari (id),
  tutar         numeric(12, 2) not null,
  para_birimi   public.para_birimi not null default 'TRY',
  durum         public.komisyon_durumu not null default 'bekleyen',
  aciklama      text,
  odeme_tarihi  date,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create trigger komisyonlar_guncellenme before update on public.komisyonlar
  for each row execute function public.guncellenme_zamani();
create trigger komisyonlar_denetim after insert or update or delete on public.komisyonlar
  for each row execute function public.denetim_yaz();

-- ---------------------------------------------------------------------
-- Bildirimler (CRM içi)
-- ---------------------------------------------------------------------
create table public.bildirimler (
  id          bigint generated always as identity primary key,
  kullanici_id uuid not null references public.profiller (id) on delete cascade,
  baslik      text not null,
  icerik      text,
  baglanti    text,
  okundu      boolean not null default false,
  created_at  timestamptz not null default now()
);
create index bildirimler_kullanici on public.bildirimler (kullanici_id, okundu, created_at desc);

create or replace function public.yoneticilere_bildir(p_baslik text, p_icerik text, p_baglanti text)
returns void language sql security definer set search_path = public as $$
  insert into public.bildirimler (kullanici_id, baslik, icerik, baglanti)
  select id, p_baslik, p_icerik, p_baglanti from public.profiller
  where aktif and rol in ('ana_yonetici', 'yonetici')
$$;

-- =====================================================================
-- Satır düzeyi güvenlik (RLS)
-- Varsayılan: kapalı. Her tablo için yalnızca gerekli izinler açılır.
-- =====================================================================
alter table public.profiller            enable row level security;
alter table public.denetim_kayitlari    enable row level security;
alter table public.is_ortaklari         enable row level security;
alter table public.komisyon_anlasmalari enable row level security;
alter table public.satis_asamalari      enable row level security;
alter table public.musteriler           enable row level security;
alter table public.etiketler            enable row level security;
alter table public.musteri_etiketleri   enable row level security;
alter table public.satis_surecleri      enable row level security;
alter table public.asama_gecmisi        enable row level security;
alter table public.aktiviteler          enable row level security;
alter table public.gorusmeler           enable row level security;
alter table public.randevu_turleri      enable row level security;
alter table public.randevular           enable row level security;
alter table public.gorevler             enable row level security;
alter table public.gorev_yorumlari      enable row level security;
alter table public.teklifler            enable row level security;
alter table public.odeme_kalemleri      enable row level security;
alter table public.tahsilatlar          enable row level security;
alter table public.komisyonlar          enable row level security;
alter table public.bildirimler          enable row level security;

-- Profiller: herkes kendi profilini; personel diğer personelin adını görür.
create policy profil_kendi on public.profiller for select
  using (id = auth.uid());
create policy profil_personel on public.profiller for select
  using (public.aktif_rol() in ('ana_yonetici', 'yonetici', 'satis_yoneticisi')
         and rol in ('ana_yonetici', 'yonetici', 'satis_yoneticisi'));
create policy profil_yonetici_tumu on public.profiller for select
  using (public.yonetici_mi());
create policy profil_kendi_guncelle on public.profiller for update
  using (id = auth.uid()) with check (id = auth.uid());
create policy profil_yonetici_guncelle on public.profiller for update
  using (public.yonetici_mi()) with check (public.yonetici_mi());

-- Denetim kayıtları: yalnızca Ana Yönetici okur. Yazma yalnızca tetikleyicilerle.
create policy denetim_oku on public.denetim_kayitlari for select
  using (public.ana_yonetici_mi());

-- Sabit listeler: tüm aktif kullanıcılar okur, yöneticiler yönetir.
create policy asama_oku on public.satis_asamalari for select using (public.aktif_rol() is not null);
create policy asama_yonet on public.satis_asamalari for all
  using (public.yonetici_mi()) with check (public.yonetici_mi());
create policy randevu_turu_oku on public.randevu_turleri for select using (public.aktif_rol() is not null);
create policy randevu_turu_yonet on public.randevu_turleri for all
  using (public.yonetici_mi()) with check (public.yonetici_mi());
create policy etiket_oku on public.etiketler for select
  using (public.aktif_rol() in ('ana_yonetici', 'yonetici', 'satis_yoneticisi'));
create policy etiket_yonet on public.etiketler for all
  using (public.yonetici_mi()) with check (public.yonetici_mi());

-- İş ortakları: yöneticiler tümü; berber kendi kaydını görür.
-- Satış yöneticileri berber adını listeler için güvenli fonksiyonlardan alır.
create policy ortak_yonetici on public.is_ortaklari for all
  using (public.yonetici_mi()) with check (public.yonetici_mi());
create policy ortak_kendi on public.is_ortaklari for select
  using (kullanici_id = auth.uid());
create policy ortak_satisci on public.is_ortaklari for select
  using (public.satisci_mi());

create policy anlasma_yonetici on public.komisyon_anlasmalari for all
  using (public.yonetici_mi()) with check (public.yonetici_mi());
create policy anlasma_kendi on public.komisyon_anlasmalari for select
  using (is_ortagi_id = public.benim_is_ortagi_id());

-- Müşteriler (tam kayıt, iletişim bilgisi dahil):
--   yönetici → tümü, satış yöneticisi → yalnızca sahiplendiği,
--   müşteri → kendi kaydı. Berber ve diğer satışçılar tabloya doğrudan
--   erişemez; maskeli görünümü güvenli fonksiyonlardan alır.
create policy musteri_yonetici on public.musteriler for all
  using (public.yonetici_mi()) with check (public.yonetici_mi());
create policy musteri_sorumlu_oku on public.musteriler for select
  using (public.satisci_mi() and sorumlu_id = auth.uid());
create policy musteri_sorumlu_guncelle on public.musteriler for update
  using (public.satisci_mi() and sorumlu_id = auth.uid())
  with check (public.satisci_mi() and sorumlu_id = auth.uid());
create policy musteri_kendi on public.musteriler for select
  using (portal_kullanici_id = auth.uid() and public.aktif_rol() = 'musteri');

create policy musteri_etiket_oku on public.musteri_etiketleri for select
  using (public.musteri_tam_erisim(musteri_id));
create policy musteri_etiket_yaz on public.musteri_etiketleri for all
  using (public.musteri_tam_erisim(musteri_id)) with check (public.musteri_tam_erisim(musteri_id));

-- Satış süreçleri ve geçmiş
create policy surec_erisim on public.satis_surecleri for all
  using (public.musteri_tam_erisim(musteri_id)) with check (public.musteri_tam_erisim(musteri_id));
create policy asama_gecmisi_oku on public.asama_gecmisi for select
  using (exists (select 1 from public.satis_surecleri s
                 where s.id = surec_id and public.musteri_tam_erisim(s.musteri_id)));

-- Aktiviteler: müşteriye tam erişimi olanlar; müşteriye bağlı olmayan
-- genel aktiviteler yalnızca yöneticilere.
create policy aktivite_oku on public.aktiviteler for select
  using (case when musteri_id is null then public.yonetici_mi()
              else public.musteri_tam_erisim(musteri_id) end);
create policy aktivite_yaz on public.aktiviteler for insert
  with check (kullanici_id = auth.uid()
              and (musteri_id is null or public.musteri_tam_erisim(musteri_id)));

-- Görüşmeler: gizli notlar yalnızca yazan ve yöneticiler.
create policy gorusme_oku on public.gorusmeler for select
  using (public.musteri_tam_erisim(musteri_id)
         and (not gizli or kullanici_id = auth.uid() or public.yonetici_mi()));
create policy gorusme_yaz on public.gorusmeler for insert
  with check (kullanici_id = auth.uid() and public.musteri_tam_erisim(musteri_id));
create policy gorusme_duzenle on public.gorusmeler for update
  using (kullanici_id = auth.uid() or public.yonetici_mi());

-- Randevular: yönetici tümü, satışçı kendi randevuları, müşteri kendi randevuları.
create policy randevu_yonetici on public.randevular for all
  using (public.yonetici_mi()) with check (public.yonetici_mi());
create policy randevu_satisci on public.randevular for all
  using (public.satisci_mi() and sorumlu_id = auth.uid())
  with check (public.satisci_mi() and sorumlu_id = auth.uid()
              and public.musteri_tam_erisim(musteri_id));
create policy randevu_musteri on public.randevular for select
  using (public.aktif_rol() = 'musteri' and exists (
    select 1 from public.musteriler m where m.id = musteri_id and m.portal_kullanici_id = auth.uid()));

-- Görevler: yönetici tümü; personel kendisine atanan veya oluşturduğu görevler.
create policy gorev_yonetici on public.gorevler for all
  using (public.yonetici_mi()) with check (public.yonetici_mi());
create policy gorev_personel on public.gorevler for all
  using (public.satisci_mi() and (sorumlu_id = auth.uid() or olusturan_id = auth.uid()))
  with check (public.satisci_mi() and (sorumlu_id = auth.uid() or olusturan_id = auth.uid()));
create policy gorev_yorum_oku on public.gorev_yorumlari for select
  using (exists (select 1 from public.gorevler g where g.id = gorev_id));
create policy gorev_yorum_yaz on public.gorev_yorumlari for insert
  with check (kullanici_id = auth.uid() and exists (select 1 from public.gorevler g where g.id = gorev_id));

-- Teklif ve ödemeler: finans bilgisi yalnızca yetkili personel ve ilgili müşteri.
create policy teklif_erisim on public.teklifler for all
  using (public.musteri_tam_erisim(musteri_id)) with check (public.musteri_tam_erisim(musteri_id));
create policy teklif_musteri on public.teklifler for select
  using (public.aktif_rol() = 'musteri' and durum in ('sunuldu', 'kabul') and exists (
    select 1 from public.musteriler m where m.id = musteri_id and m.portal_kullanici_id = auth.uid()));

create policy odeme_erisim on public.odeme_kalemleri for all
  using (public.musteri_tam_erisim(musteri_id)) with check (public.musteri_tam_erisim(musteri_id));
create policy odeme_musteri on public.odeme_kalemleri for select
  using (public.aktif_rol() = 'musteri' and exists (
    select 1 from public.musteriler m where m.id = musteri_id and m.portal_kullanici_id = auth.uid()));

create policy tahsilat_oku on public.tahsilatlar for select
  using (public.musteri_tam_erisim(musteri_id));
create policy tahsilat_yaz on public.tahsilatlar for insert
  with check (olusturan_id = auth.uid() and durum = 'onay_bekliyor'
              and public.musteri_tam_erisim(musteri_id));
create policy tahsilat_onay on public.tahsilatlar for update
  using (public.yonetici_mi()) with check (public.yonetici_mi());

-- Komisyonlar: yönetici tümü; berber yalnızca kendi komisyonları.
create policy komisyon_yonetici on public.komisyonlar for all
  using (public.yonetici_mi()) with check (public.yonetici_mi());
create policy komisyon_kendi on public.komisyonlar for select
  using (is_ortagi_id = public.benim_is_ortagi_id());

-- Bildirimler: yalnızca kendi bildirimleri.
create policy bildirim_oku on public.bildirimler for select using (kullanici_id = auth.uid());
create policy bildirim_guncelle on public.bildirimler for update
  using (kullanici_id = auth.uid()) with check (kullanici_id = auth.uid());

-- =====================================================================
-- Güvenli iş fonksiyonları (RPC)
-- =====================================================================

-- Müşteri kaydı oluşturma: mükerrer telefon kontrolü yapar, yeni kayıt
-- ortak havuza düşer. Berber kendi adına kayıt açar.
create or replace function public.musteri_olustur(
  p_ad_soyad text,
  p_telefon text,
  p_e_posta text default null,
  p_sehir text default null,
  p_talep text default null,
  p_dusunulen_tarih date default null,
  p_aciklama text default null,
  p_is_ortagi_id uuid default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_rol public.kullanici_rolu := public.aktif_rol();
  v_ortak uuid;
  v_kaynak public.musteri_kaynagi;
  v_mevcut public.musteriler;
  v_yeni uuid;
begin
  if v_rol is null or v_rol = 'musteri' then
    raise exception 'Müşteri kaydı oluşturma yetkiniz yok.';
  end if;
  if coalesce(trim(p_ad_soyad), '') = '' or public.telefon_normallestir(p_telefon) is null then
    raise exception 'Ad soyad ve telefon zorunludur.';
  end if;

  if v_rol = 'berber' then
    select id into v_ortak from public.is_ortaklari
     where kullanici_id = auth.uid() and durum = 'aktif';
    if v_ortak is null then
      raise exception 'İş ortaklığı hesabınız aktif değil.';
    end if;
    v_kaynak := 'berber';
  else
    v_ortak := p_is_ortagi_id;
    v_kaynak := case when v_ortak is null then 'manuel' else 'berber' end;
  end if;

  select * into v_mevcut from public.musteriler
   where telefon_norm = public.telefon_normallestir(p_telefon) and durum <> 'birlesik'
   limit 1;

  if found then
    -- Yeni kayıt açılmaz; sorumluya / yöneticilere uyarı gider.
    if v_mevcut.sorumlu_id is not null then
      insert into public.bildirimler (kullanici_id, baslik, icerik, baglanti)
      values (v_mevcut.sorumlu_id, 'Mükerrer kayıt uyarısı',
              'Müşteriniz için aynı telefonla yeni bir kayıt denemesi yapıldı.',
              '/musteriler/' || v_mevcut.id);
    end if;
    perform public.yoneticilere_bildir('Mükerrer kayıt uyarısı',
      'Mevcut bir telefon numarasıyla yeni kayıt denemesi yapıldı.', '/musteriler/' || v_mevcut.id);
    return jsonb_build_object('durum', 'mukerrer');
  end if;

  insert into public.musteriler (ad_soyad, telefon, e_posta, sehir, talep, dusunulen_tarih,
                                 aciklama, kaynak, is_ortagi_id, olusturan_id)
  values (trim(p_ad_soyad), trim(p_telefon), nullif(trim(p_e_posta), ''), nullif(trim(p_sehir), ''),
          nullif(trim(p_talep), ''), p_dusunulen_tarih, nullif(trim(p_aciklama), ''),
          v_kaynak, v_ortak, auth.uid())
  returning id into v_yeni;

  insert into public.satis_surecleri (musteri_id) values (v_yeni);
  insert into public.aktiviteler (musteri_id, kullanici_id, tur, aciklama)
  values (v_yeni, auth.uid(), 'musteri', 'Yeni müşteri kaydı: ' || trim(p_ad_soyad));

  -- Satış ekibine "yeni lead" bildirimi
  insert into public.bildirimler (kullanici_id, baslik, icerik, baglanti)
  select id, 'Yeni müşteri adayı', 'Lead havuzuna yeni bir kayıt düştü.', '/lead-yonetimi'
  from public.profiller where aktif and rol = 'satis_yoneticisi';

  return jsonb_build_object('durum', 'olusturuldu', 'id', v_yeni);
end $$;

-- Lead havuzu: sahiplenilmemiş kayıtlar, telefon gizli, ad kısmi.
create or replace function public.lead_havuzu()
returns table (id uuid, ad_kisa text, is_ortagi text, kaynak public.musteri_kaynagi,
               form_tamamlandi boolean, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select m.id,
         -- "Ayşe Kaya" → "Ayşe K."
         split_part(m.ad_soyad, ' ', 1) ||
           case when position(' ' in m.ad_soyad) > 0
                then ' ' || left(split_part(m.ad_soyad, ' ', array_length(string_to_array(m.ad_soyad, ' '), 1)), 1) || '.'
                else '' end,
         coalesce(o.isletme_adi, o.ad_soyad),
         m.kaynak, m.form_tamamlandi, m.created_at
  from public.musteriler m
  left join public.is_ortaklari o on o.id = m.is_ortagi_id
  where m.sorumlu_id is null and m.durum = 'aktif'
    and public.aktif_rol() in ('ana_yonetici', 'yonetici', 'satis_yoneticisi')
  order by m.created_at desc
$$;

-- "Müşteriyi üzerime al": aynı anda yalnızca bir sorumlu.
create or replace function public.musteri_sahiplen(p_musteri uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_ad text;
begin
  if not public.satisci_mi() then
    raise exception 'Müşteri sahiplenme yalnızca satış yöneticilerine açıktır.';
  end if;
  update public.musteriler
     set sorumlu_id = auth.uid(), sahiplenme_tarihi = now()
   where id = p_musteri and sorumlu_id is null and durum = 'aktif'
  returning ad_soyad into v_ad;
  if v_ad is null then
    raise exception 'Bu müşteri başka bir satış yöneticisi tarafından sahiplenilmiş.';
  end if;
  update public.satis_surecleri set sorumlu_id = auth.uid()
   where musteri_id = p_musteri and acik and sorumlu_id is null;
  insert into public.aktiviteler (musteri_id, kullanici_id, tur, aciklama)
  values (p_musteri, auth.uid(), 'sahiplenme', 'Müşteri sahiplenildi: ' || v_ad);
end $$;

-- Berberin yönlendirdiği müşteriler: yalnızca izinli genel bilgi.
create or replace function public.yonlendirmelerim()
returns table (id uuid, ad_soyad text, asama text, durum public.musteri_durumu, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select m.id, m.ad_soyad,
         (select a.ad from public.satis_surecleri s
            join public.satis_asamalari a on a.id = s.asama_id
           where s.musteri_id = m.id order by s.created_at desc limit 1),
         m.durum, m.created_at
  from public.musteriler m
  where m.is_ortagi_id = public.benim_is_ortagi_id()
    and m.durum <> 'birlesik'
  order by m.created_at desc
$$;

-- Satış yöneticileri için başkasının müşterisinin sınırlı genel görünümü.
create or replace function public.musteri_rehberi(p_arama text default null)
returns table (id uuid, ad_soyad text, sorumlu text, asama text, benim boolean, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select m.id, m.ad_soyad, p.ad_soyad,
         (select a.ad from public.satis_surecleri s
            join public.satis_asamalari a on a.id = s.asama_id
           where s.musteri_id = m.id order by s.created_at desc limit 1),
         m.sorumlu_id = auth.uid(), m.created_at
  from public.musteriler m
  left join public.profiller p on p.id = m.sorumlu_id
  where public.aktif_rol() in ('ana_yonetici', 'yonetici', 'satis_yoneticisi')
    and m.sorumlu_id is not null and m.durum = 'aktif'
    and (p_arama is null or m.ad_soyad ilike '%' || p_arama || '%')
  order by m.created_at desc
  limit 200
$$;

-- ---------------------------------------------------------------------
-- Ana sayfa özeti: role göre hesaplanır, yalnızca yetkili verileri döner.
-- ---------------------------------------------------------------------
create or replace function public.ana_sayfa_ozeti()
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_rol public.kullanici_rolu := public.aktif_rol();
  v_uid uuid := auth.uid();
  v_ay date := date_trunc('month', current_date)::date;
  v_onceki_ay date := (date_trunc('month', current_date) - interval '1 month')::date;
  v_ortak uuid;
  sonuc jsonb;
begin
  if v_rol is null then
    raise exception 'Yetkisiz erişim.';
  end if;

  if v_rol in ('ana_yonetici', 'yonetici', 'satis_yoneticisi') then
    with kapsam as (
      select m.* from public.musteriler m
      where m.durum <> 'birlesik'
        and (v_rol <> 'satis_yoneticisi' or m.sorumlu_id = v_uid)
    ),
    surecler as (
      select s.*, a.grup from public.satis_surecleri s
      join public.satis_asamalari a on a.id = s.asama_id
      where s.musteri_id in (select id from kapsam)
    ),
    aylar as (
      select generate_series(date_trunc('month', current_date) - interval '5 months',
                             date_trunc('month', current_date), interval '1 month')::date as ay
    )
    select jsonb_build_object(
      'rol', v_rol,
      'kartlar', jsonb_build_object(
        'toplam_musteri', (select count(*) from kapsam where durum = 'aktif'),
        'toplam_musteri_onceki', (select count(*) from kapsam where durum = 'aktif' and created_at < v_ay),
        'yeni_lead', (select count(*) from public.musteriler
                       where durum <> 'birlesik' and created_at >= v_ay),
        'yeni_lead_onceki', (select count(*) from public.musteriler
                       where durum <> 'birlesik' and created_at >= v_onceki_ay and created_at < v_ay),
        'havuzdaki_lead', (select count(*) from public.musteriler where sorumlu_id is null and durum = 'aktif'),
        'bu_ay_randevu', (select count(*) from public.randevular r
                          where r.baslangic >= v_ay and r.durum <> 'iptal'
                            and (v_rol <> 'satis_yoneticisi' or r.sorumlu_id = v_uid)),
        'onceki_ay_randevu', (select count(*) from public.randevular r
                          where r.baslangic >= v_onceki_ay and r.baslangic < v_ay and r.durum <> 'iptal'
                            and (v_rol <> 'satis_yoneticisi' or r.sorumlu_id = v_uid)),
        'aktif_is_ortagi', (select count(*) from public.is_ortaklari where durum = 'aktif'),
        'aktif_is_ortagi_onceki', (select count(*) from public.is_ortaklari
                                    where durum = 'aktif' and created_at < v_ay),
        'bekleyen_gorev', (select count(*) from public.gorevler g
                           where g.durum in ('yapilacak', 'devam_ediyor', 'beklemede') and not g.arsiv
                             and g.ust_gorev_id is null
                             and (v_rol <> 'satis_yoneticisi' or g.sorumlu_id = v_uid)),
        'onay_bekleyen_tahsilat', (select count(*) from public.tahsilatlar t
                           where t.durum = 'onay_bekliyor' and t.musteri_id in (select id from kapsam))
      ),
      'aylik_trend', (
        select jsonb_agg(jsonb_build_object(
          'ay', to_char(ay, 'YYYY-MM'),
          'musteri', (select count(*) from kapsam k where date_trunc('month', k.created_at) = ay),
          'lead', (select count(*) from public.musteriler k
                    where date_trunc('month', k.created_at) = ay and k.durum <> 'birlesik'),
          'randevu', (select count(*) from public.randevular r
                      where date_trunc('month', r.baslangic) = ay and r.durum <> 'iptal'
                        and (v_rol <> 'satis_yoneticisi' or r.sorumlu_id = v_uid)),
          'is_ortagi', (select count(*) from public.is_ortaklari o where o.created_at < ay + interval '1 month'),
          'teklif', (select count(*) from public.teklifler t
                     where date_trunc('month', t.created_at) = ay and t.durum <> 'taslak'
                       and t.musteri_id in (select id from kapsam)),
          'satis', (select count(*) from public.teklifler t
                    where date_trunc('month', t.created_at) = ay and t.durum = 'kabul'
                      and t.musteri_id in (select id from kapsam))
        ) order by ay) from aylar
      ),
      'asama_dagilimi', jsonb_build_object(
        'gorusme', (select count(*) from surecler where grup = 'gorusme'),
        'teklif', (select count(*) from surecler where grup = 'teklif'),
        'satis', (select count(*) from surecler where grup in ('satis', 'kapanis')),
        'diger', (select count(*) from surecler where grup = 'kayip')
      ),
      'yaklasan_randevular', coalesce((
        select jsonb_agg(x order by x.baslangic) from (
          select r.id, m.ad_soyad, r.baslangic, r.durum, t.ad as tur
          from public.randevular r
          join public.musteriler m on m.id = r.musteri_id
          join public.randevu_turleri t on t.id = r.tur_id
          where r.baslangic >= date_trunc('day', now()) and r.durum in ('talep_edildi', 'onaylandi')
            and (v_rol <> 'satis_yoneticisi' or r.sorumlu_id = v_uid)
          order by r.baslangic limit 5
        ) x), '[]'::jsonb),
      'son_aktiviteler', coalesce((
        select jsonb_agg(x order by x.created_at desc) from (
          select a.id, a.tur, a.aciklama, a.created_at
          from public.aktiviteler a
          where v_rol <> 'satis_yoneticisi'
             or a.kullanici_id = v_uid
             or a.musteri_id in (select id from kapsam)
          order by a.created_at desc limit 6
        ) x), '[]'::jsonb)
    ) into sonuc;
    return sonuc;
  end if;

  if v_rol = 'berber' then
    v_ortak := public.benim_is_ortagi_id();
    select jsonb_build_object(
      'rol', v_rol,
      'kartlar', jsonb_build_object(
        'toplam_yonlendirme', (select count(*) from public.musteriler where is_ortagi_id = v_ortak and durum <> 'birlesik'),
        'bu_ay_yonlendirme', (select count(*) from public.musteriler
                               where is_ortagi_id = v_ortak and created_at >= v_ay and durum <> 'birlesik'),
        'satisa_donusen', (select count(distinct s.musteri_id) from public.satis_surecleri s
                            join public.satis_asamalari a on a.id = s.asama_id
                            join public.musteriler m on m.id = s.musteri_id
                           where m.is_ortagi_id = v_ortak and a.grup in ('satis', 'kapanis')),
        'komisyon', coalesce((
          select jsonb_object_agg(para_birimi || '_' || durum, toplam) from (
            select para_birimi, durum, sum(tutar) toplam from public.komisyonlar
             where is_ortagi_id = v_ortak and durum <> 'iptal'
             group by para_birimi, durum) k), '{}'::jsonb)
      ),
      'son_yonlendirmeler', coalesce((
        select jsonb_agg(x) from (select * from public.yonlendirmelerim() limit 6) x), '[]'::jsonb),
      'yonlendirme_kodu', (select yonlendirme_kodu from public.is_ortaklari where id = v_ortak)
    ) into sonuc;
    return sonuc;
  end if;

  -- Müşteri
  select jsonb_build_object(
    'rol', v_rol,
    'randevular', coalesce((
      select jsonb_agg(x order by x.baslangic) from (
        select r.id, r.baslangic, r.durum, t.ad as tur
        from public.randevular r
        join public.musteriler m on m.id = r.musteri_id
        join public.randevu_turleri t on t.id = r.tur_id
        where m.portal_kullanici_id = v_uid and r.baslangic >= date_trunc('day', now())
        order by r.baslangic limit 5) x), '[]'::jsonb),
    'asama', (select a.ad from public.satis_surecleri s
               join public.satis_asamalari a on a.id = s.asama_id
               join public.musteriler m on m.id = s.musteri_id
              where m.portal_kullanici_id = v_uid order by s.created_at desc limit 1),
    'odemeler', coalesce((
      select jsonb_agg(x order by x.vade) from (
        select o.aciklama, o.tutar, o.para_birimi, o.vade, o.durum
        from public.odeme_kalemleri o
        join public.musteriler m on m.id = o.musteri_id
        where m.portal_kullanici_id = v_uid and o.durum <> 'iptal') x), '[]'::jsonb)
  ) into sonuc;
  return sonuc;
end $$;

-- Okunmamış bildirim sayısı
create or replace function public.okunmamis_bildirim_sayisi()
returns integer language sql stable security definer set search_path = public as $$
  select count(*)::int from public.bildirimler where kullanici_id = auth.uid() and not okundu
$$;

-- ---------------------------------------------------------------------
-- Fonksiyon yetkileri: anonim kullanıcı yalnızca kullanıcı adı çözümleyebilir.
-- ---------------------------------------------------------------------
revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;
grant execute on function public.kullanici_adi_eposta(text) to anon;
