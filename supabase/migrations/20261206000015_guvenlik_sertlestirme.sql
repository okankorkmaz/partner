-- Güvenlik sertleştirmesi (2026-12-06)
--
-- 1. Giriş yapmamış ziyaretçiler (anon) yalnızca herkese açık üç fonksiyonu çağırabilir:
--    davet_bilgisi, sifre_baglantisi_bilgisi, qr_ortak_bilgisi. Diğer bütün fonksiyonların
--    anon yetkisi kaldırılır. Tetikleyici fonksiyonları kimse doğrudan çağıramaz.
-- 2. Giriş/kilit ve şifre talebi fonksiyonları yalnızca sunucu anahtarıyla (service_role)
--    çağrılır. Böylece dışarıdan doğrudan API çağrısıyla:
--      - kullanıcı adından e-posta adresi öğrenilemez,
--      - başkasının hesabı bilerek kilitlenemez,
--      - hız sınırı atlatılamaz.
-- 3. Sunucu tarafı hız sınırı (IP başına) için hiz_siniri tablosu ve fonksiyonu.
-- 4. Profil koruması: e-posta ve kullanıcı adını yalnızca yöneticiler değiştirebilir;
--    Ana Yönetici hesabını yalnızca Ana Yönetici düzenleyebilir.
-- 5. Şifre talebi kullanıcı adıyla da oluşturulabilir (yer tutucu e-postalı hesaplar için).
-- 6. Yeni oluşturulan fonksiyon ve tablolar varsayılan olarak anon'a açılmaz.
-- 7. Şifre değiştiğinde kullanıcının tüm oturumlarını kapatan sunucu fonksiyonu.
--
-- ÖNEMLİ: Bu dosya, aynı adlı PR canlıya alındıktan SONRA çalıştırılmalıdır. Eski kod
-- kullanıcı adı aramasını anon olarak yapıyordu; önce çalıştırılırsa kullanıcı adıyla
-- giriş, yeni kod yayına girene kadar çalışmaz.

begin;

-- ---------------------------------------------------------------------------
-- 1) Fonksiyon yetkileri
-- ---------------------------------------------------------------------------
do $$
declare
  f record;
begin
  for f in
    select p.oid, p.oid::regprocedure as imza,
           p.prorettype = 'trigger'::regtype as tetik,
           has_function_privilege('authenticated', p.oid, 'execute') as girisli
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prokind = 'f'
       and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
  loop
    -- Önce mevcut erişimi açık yetkiye çevir, sonra PUBLIC ve anon'u kaldır.
    if f.girisli and not f.tetik then
      execute format('grant execute on function %s to authenticated', f.imza);
    end if;
    execute format('grant execute on function %s to service_role', f.imza);
    execute format('revoke execute on function %s from public, anon', f.imza);
    if f.tetik then
      execute format('revoke execute on function %s from authenticated', f.imza);
    end if;
  end loop;
end $$;

-- Herkese açık sayfaların ihtiyaç duyduğu fonksiyonlar (token / QR kodu bilinmeden sonuç vermez)
grant execute on function public.davet_bilgisi(text) to anon;
grant execute on function public.sifre_baglantisi_bilgisi(text) to anon;
grant execute on function public.qr_ortak_bilgisi(text) to anon;

-- Yalnızca sunucu (service_role) çağırır
revoke execute on function public.kullanici_adi_eposta(text) from authenticated;
revoke execute on function public.giris_durumu(text) from authenticated;
revoke execute on function public.giris_basarisiz(text) from authenticated;
revoke execute on function public.sifre_talebi_olustur(text) from authenticated;

-- Danışman uyarısı: search_path sabit değil
alter function public.gorev_yorum_kontrol() set search_path = public;

-- ---------------------------------------------------------------------------
-- 2) Bundan sonra oluşturulan nesneler anon'a otomatik açılmasın
-- ---------------------------------------------------------------------------
-- PUBLIC için varsayılan yetki şemaya göre değil, genel olarak kaldırılabilir (PostgreSQL kuralı).
alter default privileges for role postgres revoke execute on functions from public;
alter default privileges for role postgres in schema public revoke execute on functions from anon;
alter default privileges for role postgres in schema public revoke all on tables from anon;
alter default privileges for role postgres in schema public revoke all on sequences from anon;

-- ---------------------------------------------------------------------------
-- 3) IP başına hız sınırı
-- ---------------------------------------------------------------------------
create table if not exists public.hiz_siniri (
  id bigint generated always as identity primary key,
  anahtar text not null,
  zaman timestamptz not null default now()
);
create index if not exists hiz_siniri_anahtar_zaman on public.hiz_siniri (anahtar, zaman);
alter table public.hiz_siniri enable row level security;
revoke all on public.hiz_siniri from anon, authenticated;
grant all on public.hiz_siniri to service_role;

comment on table public.hiz_siniri is
  'Sunucu eylemlerinin IP başına hız sınırı kayıtları. Anahtar: işlem + IP özeti (SHA-256). 1 günden eski kayıtlar silinir.';

-- İzin verildiyse true döner ve denemeyi kaydeder; sınır aşıldıysa false döner.
create or replace function public.hiz_siniri_kontrol(p_anahtar text, p_limit integer, p_saniye integer)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sayi integer;
begin
  if coalesce(p_anahtar, '') = '' or length(p_anahtar) > 200 then
    return false;
  end if;
  -- Eski kayıtları ara sıra temizle
  if random() < 0.05 then
    delete from public.hiz_siniri where zaman < now() - interval '1 day';
  end if;
  select count(*) into v_sayi from public.hiz_siniri
   where anahtar = p_anahtar and zaman > now() - make_interval(secs => greatest(p_saniye, 1));
  if v_sayi >= p_limit then
    return false;
  end if;
  insert into public.hiz_siniri (anahtar) values (p_anahtar);
  return true;
end $$;

revoke execute on function public.hiz_siniri_kontrol(text, integer, integer) from public, anon, authenticated;
grant execute on function public.hiz_siniri_kontrol(text, integer, integer) to service_role;

-- ---------------------------------------------------------------------------
-- 4) Profil koruması
-- ---------------------------------------------------------------------------
create or replace function public.profil_koruma()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return new; -- servis anahtarı / SQL konsolu
  end if;
  if new.id is distinct from old.id then
    raise exception 'Kullanıcı kimliği değiştirilemez.';
  end if;
  -- Ana Yönetici hesabını yalnızca Ana Yönetici düzenleyebilir.
  if old.rol = 'ana_yonetici' and old.id <> auth.uid() and not public.ana_yonetici_mi() then
    raise exception 'Ana Yönetici hesapları yalnızca Ana Yönetici tarafından düzenlenebilir.';
  end if;
  -- Giriş bilgileri (e-posta, kullanıcı adı) yalnızca yöneticilerce değiştirilebilir.
  if (new.e_posta is distinct from old.e_posta or new.kullanici_adi is distinct from old.kullanici_adi)
     and not public.yonetici_mi() then
    raise exception 'E-posta ve kullanıcı adını yalnızca yöneticiler değiştirebilir.';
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
revoke execute on function public.profil_koruma() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 5) Şifre talebi: e-posta veya kullanıcı adı
-- ---------------------------------------------------------------------------
create or replace function public.sifre_talebi_olustur(p_e_posta text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profil public.profiller;
  v_kimlik text := lower(trim(coalesce(p_e_posta, '')));
begin
  if v_kimlik = '' or length(v_kimlik) > 254 then return; end if;
  select * into v_profil from public.profiller
   where aktif
     and (lower(e_posta) = v_kimlik or lower(kullanici_adi) = v_kimlik)
   limit 1;
  -- Hesabın varlığı dışarıya sızdırılmaz; sonuç her durumda aynıdır.
  if not found then return; end if;
  if (select count(*) from public.sifre_talepleri
       where kullanici_id = v_profil.id and created_at > now() - interval '1 hour') >= 3 then
    return;
  end if;
  update public.sifre_talepleri set durum = 'iptal'
   where kullanici_id = v_profil.id and durum in ('bekliyor', 'baglanti_hazir');
  insert into public.sifre_talepleri (kullanici_id, e_posta)
  values (v_profil.id, coalesce(v_profil.e_posta, v_profil.kullanici_adi));
  insert into public.bildirimler (kullanici_id, baslik, icerik, baglanti)
  select id, 'Şifre yenileme talebi', v_profil.ad_soyad || ' şifre yenileme bağlantısı istiyor.', '/kullanicilar'
  from public.profiller
  where aktif and rol in ('ana_yonetici', 'yonetici')
    and (v_profil.rol <> 'ana_yonetici' or rol = 'ana_yonetici')
    and id <> v_profil.id;
end $$;
revoke execute on function public.sifre_talebi_olustur(text) from public, anon, authenticated;
grant execute on function public.sifre_talebi_olustur(text) to service_role;

-- ---------------------------------------------------------------------------
-- 6) Şifre değişince kullanıcının tüm oturumlarını kapat (yalnızca sunucu)
-- ---------------------------------------------------------------------------
create or replace function public.kullanici_oturumlarini_kapat(p_kullanici uuid)
returns void
language sql
security definer
set search_path = public
as $$
  delete from auth.refresh_tokens where user_id = p_kullanici::text;
  delete from auth.sessions where user_id = p_kullanici;
$$;
revoke execute on function public.kullanici_oturumlarini_kapat(uuid) from public, anon, authenticated;
grant execute on function public.kullanici_oturumlarini_kapat(uuid) to service_role;

commit;
