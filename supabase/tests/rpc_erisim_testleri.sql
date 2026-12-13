-- Yardımcı fonksiyonlara doğrudan erişim testleri (20261213000023)
\set ON_ERROR_STOP 1
\set QUIET 1

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000001', 'ana@test.local', '{"ad_soyad":"Ana Yönetici"}');
insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data) values
  ('00000000-0000-0000-0000-000000000004', 'b1@test.local', '{"ad_soyad":"Berber Bir"}', '{"rol":"berber","aktif":true}'),
  ('00000000-0000-0000-0000-000000000005', 'b2@test.local', '{"ad_soyad":"Berber İki"}', '{"rol":"berber","aktif":true}');
update profiller set rol = 'berber', aktif = true where id in ('00000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000005');

create or replace function pg_temp.ol(uid text) returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claim.sub', uid, false);
  execute 'set role authenticated';
end $$;
grant execute on function pg_temp.ol(text) to public;

select pg_temp.ol('00000000-0000-0000-0000-000000000001');
select is_ortagi_olustur('Makas Berber', 'Ali Usta', '0542 000 00 01', p_sehir => 'İstanbul', p_model => 'sabit', p_tutar => 1000);
select is_ortagi_olustur('Usta Berber', 'Veli Usta', '0542 000 00 02', p_sehir => 'İstanbul', p_model => 'sabit', p_tutar => 2000);
select musteri_olustur('Ayşe Kaya', '0532 111 22 33');
select teklif_kaydet(null, (select id from musteriler limit 1), 'FUE', 100000, 0, null, 'Peşin',
                     (now() at time zone 'Europe/Istanbul')::date + 10, null, false, 'TRY', 1, '[]'::jsonb, null);
reset role;
update is_ortaklari set kullanici_id = '00000000-0000-0000-0000-000000000004' where isletme_adi = 'Makas Berber';
update is_ortaklari set kullanici_id = '00000000-0000-0000-0000-000000000005' where isletme_adi = 'Usta Berber';

-- 1) Yönetici her iki anlaşmayı ve kalan tutarı görür
select pg_temp.ol('00000000-0000-0000-0000-000000000001');
do $$
begin
  if (select count(*) from is_ortaklari o where (public.gecerli_anlasma(o.id)).id is not null) <> 2 then
    raise exception 'yönetici anlaşmaları görmeliydi';
  end if;
  if (select public.teklif_kalan(id) from teklifler limit 1) is null then
    raise exception 'yönetici kalan tutarı görmeliydi';
  end if;
  if (select count(*) from is_ortagi_listesi where komisyon_tutari is not null) <> 2 then
    raise exception 'iş ortağı listesinde anlaşma bilgisi eksik';
  end if;
end $$;

-- 2) Berber yalnızca kendi anlaşmasını görür; teklif kalanı ve ayarlar kapalı
reset role;
create temp table kimlikler as
  select (select id from is_ortaklari where isletme_adi = 'Makas Berber') as kendi,
         (select id from is_ortaklari where isletme_adi = 'Usta Berber') as baska,
         (select id from teklifler limit 1) as teklif;
grant select on kimlikler to public;
select pg_temp.ol('00000000-0000-0000-0000-000000000004');
do $$
begin
  if (public.gecerli_anlasma((select kendi from kimlikler))).id is null then
    raise exception 'berber kendi anlaşmasını görmeliydi';
  end if;
  if (public.gecerli_anlasma((select baska from kimlikler))).id is not null then
    raise exception 'berber başka iş ortağının anlaşmasını görmemeliydi';
  end if;
  if public.teklif_kalan((select teklif from kimlikler)) is not null then
    raise exception 'berber teklif kalanını görmemeliydi';
  end if;
  begin
    perform public.ayar_sayi('genel', 'indirim_esigi', 1);
    raise exception 'ayar_sayi istemciden çağrılamamalı';
  exception when insufficient_privilege then null;
  end;
  if public.is_ortagi_paneli() is null then
    raise exception 'iş ortağı paneli çalışmalı';
  end if;
end $$;
reset role;

-- 3) Sunucu anahtarı (oturum yok) etkilenmez
select set_config('request.jwt.claim.sub', '', false);
do $$
begin
  if (public.gecerli_anlasma((select baska from kimlikler))).id is null then
    raise exception 'sunucu tarafı anlaşmayı görmeliydi';
  end if;
end $$;

\echo 'rpc_erisim_testleri: tamam'
