-- Veri izolasyonu testleri (20261213000024): yalnızca Ana Yönetici tüm veriyi görür
\set ON_ERROR_STOP 1
\set QUIET 1

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000001', 'ana@test.local', '{"ad_soyad":"Ana Yönetici"}');
insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data) values
  ('00000000-0000-0000-0000-000000000002', 'y@test.local', '{"ad_soyad":"Yönetici Bir"}', '{"rol":"yonetici","aktif":true}'),
  ('00000000-0000-0000-0000-000000000003', 's@test.local', '{"ad_soyad":"Satış Bir"}', '{"rol":"satis_yoneticisi","aktif":true}');
update profiller set rol = 'yonetici', aktif = true where id = '00000000-0000-0000-0000-000000000002';
update profiller set rol = 'satis_yoneticisi', aktif = true where id = '00000000-0000-0000-0000-000000000003';

create or replace function pg_temp.ol(uid text) returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claim.sub', uid, false);
  execute 'set role authenticated';
end $$;
grant execute on function pg_temp.ol(text) to public;

-- Ana Yönetici: biri yöneticiye, biri satışçıya atanmış, biri havuzda üç hasta
select pg_temp.ol('00000000-0000-0000-0000-000000000001');
select musteri_olustur('Yönetici Hastası', '0532 000 00 01', p_sorumlu_id => '00000000-0000-0000-0000-000000000002');
select musteri_olustur('Satış Hastası', '0532 000 00 02', p_sorumlu_id => '00000000-0000-0000-0000-000000000003');
select musteri_olustur('Havuz Hastası', '0532 000 00 03');

do $$
begin
  if (select count(*) from musteriler) <> 3 then raise exception 'ana yönetici tüm hastaları görmeli'; end if;
  if (select count(*) from profiller) <> 3 then raise exception 'ana yönetici tüm kullanıcıları görmeli'; end if;
  if public.rapor('genel', (now() at time zone 'Europe/Istanbul')::date - 30, (now() at time zone 'Europe/Istanbul')::date) is null then
    raise exception 'ana yönetici raporu görmeli';
  end if;
end $$;

-- Yönetici: yalnızca kendi hastası; diğer kullanıcılar, ayarlar ve raporlar kapalı
select pg_temp.ol('00000000-0000-0000-0000-000000000002');
do $$
begin
  if (select count(*) from musteriler) <> 1 or (select ad_soyad from musteriler) <> 'Yönetici Hastası' then
    raise exception 'yönetici yalnızca kendi hastasını görmeli';
  end if;
  if (select count(*) from satis_surecleri) <> 1 then raise exception 'yönetici yalnızca kendi sürecini görmeli'; end if;
  if (select count(*) from lead_havuzu()) <> 1 then raise exception 'yönetici ortak havuzu görmeli'; end if;
  if exists (select 1 from profiller where rol = 'satis_yoneticisi') then
    raise exception 'yönetici diğer personelin profilini görmemeli';
  end if;
  if (select count(*) from musteri_rehberi(null)) <> 1 then raise exception 'rehber yalnızca kendi hastası'; end if;
  if (ana_sayfa_ozeti() -> 'kartlar' ->> 'toplam_musteri')::int <> 1 then raise exception 'ana sayfa kapsamı yanlış'; end if;
  -- Raporlar açık ama yalnızca kendi verisiyle (20261213000025)
  if (public.rapor('musteri', (now() at time zone 'Europe/Istanbul')::date - 30, (now() at time zone 'Europe/Istanbul')::date) ->> 'toplam')::int <> 1 then
    raise exception 'yönetici raporu yalnızca kendi hastasını saymalı';
  end if;
  begin
    perform public.rapor('komisyon', (now() at time zone 'Europe/Istanbul')::date - 30, (now() at time zone 'Europe/Istanbul')::date);
    raise exception 'yönetici komisyon raporunu görmemeliydi';
  exception when others then
    if sqlerrm like '%görmemeliydi%' then raise; end if;
  end;
  begin
    update ayarlar set deger = deger where anahtar = 'genel';
    if found then raise exception 'yönetici ayarları değiştirmemeliydi'; end if;
  end;
end $$;

-- Yönetici havuzdan sahiplenebilir
select musteri_sahiplen((select id from lead_havuzu() limit 1));
do $$
begin
  if (select count(*) from musteriler) <> 2 then raise exception 'sahiplenme sonrası 2 hasta görmeli'; end if;
end $$;

-- Satış yöneticisi: yalnızca kendi hastası
select pg_temp.ol('00000000-0000-0000-0000-000000000003');
do $$
begin
  if (select count(*) from musteriler) <> 1 or (select ad_soyad from musteriler) <> 'Satış Hastası' then
    raise exception 'satışçı yalnızca kendi hastasını görmeli';
  end if;
  if exists (select 1 from profiller where rol = 'yonetici') then
    raise exception 'satışçı yöneticinin profilini görmemeli';
  end if;
end $$;

reset role;
select 'veri izolasyonu testleri geçti';


-- Profili pasife alınan personelin rapor çağrısı veri dönmeden reddedilir.
select pg_temp.ol('00000000-0000-0000-0000-000000000001');
update public.profiller set aktif = false where id = '00000000-0000-0000-0000-000000000003';
select pg_temp.ol('00000000-0000-0000-0000-000000000003');
do $$
begin
  perform public.rapor('musteri', current_date - 30, current_date);
  raise exception 'Pasif kullanıcı rapora erişmemeli';
exception when insufficient_privilege then
  null;
end $$;
reset role;
