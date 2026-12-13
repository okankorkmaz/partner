-- Güvenlik sertleştirmesi testleri (20261206000015)
\set ON_ERROR_STOP 1
\set QUIET 1

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000001', 'ana@test.local', '{"ad_soyad":"Ana Yönetici"}');
insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data) values
  ('00000000-0000-0000-0000-000000000002', 'yon@test.local', '{"ad_soyad":"Yönetici Bir"}', '{"rol":"yonetici","aktif":true}'),
  ('00000000-0000-0000-0000-000000000003', 'satis@test.local', '{"ad_soyad":"Satışçı Bir"}', '{"rol":"satis_yoneticisi","aktif":true}');
update profiller set rol = 'yonetici', aktif = true where id = '00000000-0000-0000-0000-000000000002';
update profiller set rol = 'satis_yoneticisi', aktif = true, kullanici_adi = 'satis' where id = '00000000-0000-0000-0000-000000000003';
update profiller set kullanici_adi = 'ana' where id = '00000000-0000-0000-0000-000000000001';

create or replace function pg_temp.ol(uid text) returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claim.sub', uid, false);
  execute 'set role authenticated';
end $$;
grant execute on function pg_temp.ol(text) to public;

-- 1) Anonim: kullanıcı adı -> e-posta, kilit ve talep fonksiyonları kapalı
set role anon;
do $$
declare f text;
begin
  foreach f in array array[
    'select public.kullanici_adi_eposta(''ana'')',
    'select public.giris_basarisiz(''ana@test.local'')',
    'select public.giris_durumu(''ana@test.local'')',
    'select public.sifre_talebi_olustur(''ana'')',
    'select public.hiz_siniri_kontrol(''x'', 1, 60)',
    'select public.kullanici_oturumlarini_kapat(''00000000-0000-0000-0000-000000000001'')',
    'select public.kullanici_listesi()',
    'select public.ayar_sayi(''genel'', ''x'', 1)'] loop
    begin
      execute f;
      raise exception 'anon çağırabilmemeliydi: %', f;
    exception when insufficient_privilege then null;
    end;
  end loop;
  -- Herkese açık sayfaların fonksiyonları açık kalmalı
  perform public.davet_bilgisi(repeat('a', 40));
  perform public.sifre_baglantisi_bilgisi(repeat('a', 40));
  perform public.qr_ortak_bilgisi('yok');
end $$;
reset role;

-- 2) Girişli kullanıcı da giriş/kilit fonksiyonlarını doğrudan çağıramaz
select pg_temp.ol('00000000-0000-0000-0000-000000000003');
do $$
begin
  begin
    perform public.giris_basarisiz('ana@test.local');
    raise exception 'GEÇMEMELİYDİ';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.kullanici_adi_eposta('ana');
    raise exception 'GEÇMEMELİYDİ';
  exception when insufficient_privilege then null;
  end;
  -- Normal iş fonksiyonları çalışmaya devam eder
  assert public.aktif_rol() = 'satis_yoneticisi';
  perform public.giris_basarili();
end $$;

-- 3) Kullanıcı kendi e-postasını / kullanıcı adını değiştiremez; ad soyadını değiştirebilir
do $$
begin
  update public.profiller set ad_soyad = 'Satışçı İki' where id = auth.uid();
  begin
    update public.profiller set e_posta = 'ana@test.local' where id = auth.uid();
    raise exception 'GEÇMEMELİYDİ';
  exception when raise_exception then
    if sqlerrm = 'GEÇMEMELİYDİ' then raise; end if;
  end;
  begin
    update public.profiller set kullanici_adi = 'baska' where id = auth.uid();
    raise exception 'GEÇMEMELİYDİ';
  exception when raise_exception then
    if sqlerrm = 'GEÇMEMELİYDİ' then raise; end if;
  end;
end $$;

-- 4) Yönetici, Ana Yönetici hesabını düzenleyemez
select pg_temp.ol('00000000-0000-0000-0000-000000000002');
do $$
begin
  update public.profiller set kullanici_adi = 'ele-gecir' where id = '00000000-0000-0000-0000-000000000001';
  if found then raise exception 'GEÇMEMELİYDİ'; end if;
exception when raise_exception then
  if sqlerrm = 'GEÇMEMELİYDİ' then raise; end if;
end $$;
-- Satış yöneticisinin kullanıcı adını yalnızca Ana Yönetici düzenler (20261213000024)
select pg_temp.ol('00000000-0000-0000-0000-000000000001');
update public.profiller set kullanici_adi = 'satis1' where id = '00000000-0000-0000-0000-000000000003';
reset role;

-- 5) Sunucu (service_role): talep kullanıcı adıyla da açılır, varlık bilgisi sızmaz
set role service_role;
select public.sifre_talebi_olustur('SATIS1');
select public.sifre_talebi_olustur('olmayan-kullanici');
reset role;
do $$
begin
  assert (select count(*) from public.sifre_talepleri where kullanici_id = '00000000-0000-0000-0000-000000000003') = 1, 'kullanıcı adıyla talep açılmalı';
  assert (select count(*) from public.sifre_talepleri) = 1, 'olmayan kullanıcı için talep açılmamalı';
end $$;

-- 6) Hız sınırı
set role service_role;
do $$
begin
  assert public.hiz_siniri_kontrol('test:ip', 2, 60);
  assert public.hiz_siniri_kontrol('test:ip', 2, 60);
  assert not public.hiz_siniri_kontrol('test:ip', 2, 60), 'üçüncü deneme engellenmeli';
  assert public.hiz_siniri_kontrol('test:baska-ip', 2, 60), 'farklı anahtar etkilenmemeli';
end $$;

-- 7) Oturum kapatma
reset role;
insert into auth.sessions (id, user_id) values ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000003');
insert into auth.refresh_tokens (user_id, session_id) values ('00000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000001');
set role service_role;
select public.kullanici_oturumlarini_kapat('00000000-0000-0000-0000-000000000003');
reset role;
do $$
begin
  assert (select count(*) from auth.sessions) = 0 and (select count(*) from auth.refresh_tokens) = 0, 'oturumlar silinmeli';
end $$;

-- 8) Tetikleyici fonksiyonları hiçbir istemci rolü doğrudan çağıramaz; yeni fonksiyonlar anon'a kapalı
do $$
begin
  assert not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prorettype = 'trigger'::regtype
       and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))),
    'tetikleyici fonksiyonu çağrılabiliyor';
end $$;
create function public.yeni_test_fonksiyonu() returns int language sql as $$ select 1 $$;
do $$
begin
  assert not has_function_privilege('anon', 'public.yeni_test_fonksiyonu()', 'execute'), 'yeni fonksiyon anon''a açık olmamalı';
end $$;

\echo 'güvenlik testleri: tamam'
