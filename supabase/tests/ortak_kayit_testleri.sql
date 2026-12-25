-- 031: broşür QR koduyla iş ortağı üyeliği ve ilk anlaşmayla geriye dönük komisyon.
\set ON_ERROR_STOP 1
\set QUIET 1

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000001', 'ana@test.local', '{"ad_soyad":"Ana Yönetici"}');
insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data) values
  ('00000000-0000-0000-0000-000000000002', 'satis@test.local', '{"ad_soyad":"Satışçı"}', '{"rol":"satis_yoneticisi","aktif":true}');
create or replace function pg_temp.ol(uid text) returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claim.sub', uid, false);
  if uid <> '' then execute 'set role authenticated'; end if;
end $$;
grant execute on function pg_temp.ol(text) to public;
-- Sunucunun yaptığı: etkin olmayan hesap aç, ortak_kayit çağır.
create or replace function pg_temp.uye(n int, tel text, isletme text, ip text, tur text default 'berber', klinik text default null) returns jsonb language plpgsql as $$
declare u uuid := ('00000000-0000-0000-0000-0000000001' || lpad(n::text, 2, '0'))::uuid;
begin
  insert into auth.users (id, email, raw_app_meta_data) values (u, telefon_normallestir(tel) || '-' || n || '@proje1.local', '{"rol":"berber","aktif":false}');
  return public.ortak_kayit(u, tur, isletme, 'Ali Usta', tel, 'TR', 'İstanbul', 'kadikoy', true, ip, 'uz', klinik);
end $$;

-- Dışarıdan çağrılamaz
do $$
declare r text;
begin
  foreach r in array array['anon', 'authenticated'] loop
    assert not has_function_privilege(r, 'public.ortak_kayit(uuid,text,text,text,text,text,text,text,boolean,text,text,text)', 'execute');
    assert not has_function_privilege(r, 'public.ortak_kayit_ic(uuid,text,text,text,text,text,text,text,text,text)', 'execute');
  end loop;
  assert not has_function_privilege('service_role', 'public.ortak_kayit_ic(uuid,text,text,text,text,text,text,text,text,text)', 'execute');
end $$;

-- Üyelik: hesap hemen aktif, telefonla giriş adı, aday kaydı sonuçlanmış, yalnızca ana yöneticiye bildirim
do $$
declare r jsonb; o is_ortaklari; p profiller;
begin
  r := pg_temp.uye(1, '0542 000 00 01', ' Makas  Kuaför ', '1.1.1.1');
  assert r ->> 'durum' = 'olusturuldu', r::text;
  select * into o from is_ortaklari where id = (r ->> 'id')::uuid;
  assert o.isletme_adi = 'Makas Kuaför' and o.durum = 'aktif' and o.isletme_turu = 'Berber' and o.sehir = 'İstanbul';
  select * into p from profiller where id = o.kullanici_id;
  assert p.aktif and p.rol = 'berber' and p.kullanici_adi = '5420000001' and p.klinik_id = o.klinik_id;
  assert kullanici_adi_eposta('5420000001') = '5420000001-1@proje1.local', 'telefonla giriş auth adresini bulmalı';
  assert (select asama = 'donustu' and dil = 'uz' and kaynak = 'kadikoy' and kvkk_onay_tarihi is not null and is_ortagi_id = o.id from ortak_adaylari);
  assert (select count(*) from bildirimler where baslik = 'Yeni iş ortağı üye oldu') = 1;
  assert (select count(*) from is_ortagi_subeleri where is_ortagi_id = o.id) = 1;
  assert (select count(*) from komisyon_anlasmalari where is_ortagi_id = o.id) = 0;
  perform set_config('test.ortak', o.id::text, false);
  perform set_config('test.kod', o.yonlendirme_kodu, false);
end $$;

-- Aynı telefon: kayda bağlanmaz, hesap etkinleşmez. Etkin hesap yeniden kullanılamaz.
do $$
declare r jsonb;
begin
  begin
    r := pg_temp.uye(2, '+90 542 000 00 01', 'Sahte', '2.2.2.2');
    raise exception 'aynı telefonla ikinci hesap açıldı: %', r;
  exception when unique_violation then null;
  end;
  begin
    perform ortak_kayit('00000000-0000-0000-0000-000000000002', 'berber', 'X Y', 'Ali Usta', '05420000009', p_kvkk => true);
    raise exception 'GEÇMEMELİYDİ';
  exception when raise_exception then if sqlerrm <> 'Hesap bulunamadı.' then raise; end if;
  end;
end $$;
-- Hesabı olmayan mevcut iş ortağının telefonuyla kayıt: bağlanmaz
insert into is_ortaklari (ad_soyad, isletme_adi, telefon, durum) values ('Eski Ortak', 'Eski Berber', '0542 000 00 02', 'aktif');
do $$
begin
  assert pg_temp.uye(3, '05420000002', 'Sahte', '3.3.3.3') ->> 'durum' = 'kayitli';
  assert (select kullanici_id is null from is_ortaklari where isletme_adi = 'Eski Berber');
  assert not (select aktif from profiller where id = '00000000-0000-0000-0000-000000000103');
  assert (select count(*) from bildirimler where baslik = 'Partner başvurusu: mevcut iş ortağı') = 1;
  delete from auth.users where id = '00000000-0000-0000-0000-000000000103';
  assert not exists (select 1 from profiller where id = '00000000-0000-0000-0000-000000000103'), 'geri alma';
end $$;

-- Daha önce havuza düşmüş aday üye olursa aynı kayıt kapanır
select ortak_basvuru('guzellik_merkezi', 'Bella', 'Ayşe Yılmaz', '05420000003', p_kvkk => true, p_ip => '4.4.4.4');
do $$
begin
  assert pg_temp.uye(4, '05420000003', 'Bella', '4.4.4.4', 'guzellik_merkezi') ->> 'durum' = 'olusturuldu';
  assert (select count(*) from ortak_adaylari where telefon_norm = '5420000003') = 1;
  assert (select asama from ortak_adaylari where telefon_norm = '5420000003') = 'donustu';
end $$;

-- IP sınırı
do $$
declare i int;
begin
  for i in 1..5 loop
    assert pg_temp.uye(10 + i, '0543000000' || i, 'Sınır ' || i, '9.9.9.9') ->> 'durum' = 'olusturuldu';
  end loop;
  assert pg_temp.uye(16, '05430000006', 'Sınır 6', '9.9.9.9') ->> 'durum' = 'cok_fazla';
  assert not (select aktif from profiller where id = '00000000-0000-0000-0000-000000000116');
end $$;

-- Başka klinik: aynı telefonlu ortak öbür kliniği etkilemez, kayıt doğru kliniğe düşer
select klinik_olustur('Öbür Klinik', 'obur', 'aktif');
do $$
declare r jsonb;
begin
  r := pg_temp.uye(20, '05420000002', 'Öbür Berber', '7.7.7.7', 'berber', 'obur');
  assert r ->> 'durum' = 'olusturuldu', r::text;
  assert (select k.kod from is_ortaklari o join klinikler k on k.id = o.klinik_id where o.id = (r ->> 'id')::uuid) = 'obur';
  assert (select k.kod from profiller p join klinikler k on k.id = p.klinik_id where p.kullanici_adi = '5420000002') = 'obur';
end $$;
select set_config('crm.klinik', '00000000-0000-4000-8000-000000000001', false);

-- Yeni üye panelini açar, kendi QR kodunu alır; hasta bu kodla havuza düşer
select pg_temp.ol('00000000-0000-0000-0000-000000000101');
do $$
declare p jsonb := is_ortagi_paneli();
begin
  assert p -> 'ortak' ->> 'kod' = current_setting('test.kod') and p -> 'ortak' ->> 'durum' = 'aktif';
  assert jsonb_typeof(p -> 'anlasma') = 'null';
  assert (select count(*) from is_ortaklari) = 1, 'yalnızca kendi kaydını görür';
end $$;
select pg_temp.ol('');
do $$
declare i int; r jsonb;
begin
  for i in 1..4 loop
    r := qr_basvuru(current_setting('test.kod'), 'Hasta ' || (array['Bir','İki','Üç','Dört'])[i], '0555000000' || i, p_kvkk => true, p_ip => '6.6.6.' || i);
    assert r ->> 'durum' = 'alindi', r::text;
  end loop;
  assert (select count(*) from musteriler where is_ortagi_id = current_setting('test.ortak')::uuid and sorumlu_id is null) = 4, 'sahipsiz havuza düşmeli';
end $$;

-- Anlaşma yokken satış: 1 onaylandı, 2 işlem tamamlandı, 3 kayıp, 4 yeni.
insert into satis_surecleri (musteri_id) select id from musteriler m where not exists (select 1 from satis_surecleri s where s.musteri_id = m.id);
set session_replication_role = replica;
update satis_surecleri s set asama_id = a.id
  from musteriler m, satis_asamalari a
 where m.id = s.musteri_id and a.klinik_id = s.klinik_id
   and a.sira = case m.telefon_norm when '5550000001' then 9 when '5550000002' then 11
                  when '5550000003' then (select max(sira) from satis_asamalari where grup = 'kayip') else 1 end;
set session_replication_role = origin;
do $$ begin assert (select count(*) from komisyonlar) = 0; end $$;

select pg_temp.ol('00000000-0000-0000-0000-000000000001');
select komisyon_anlasmasi_olustur(current_setting('test.ortak')::uuid, 'sabit', 1000);
select pg_temp.ol('');
do $$
declare v jsonb;
begin
  select jsonb_object_agg(m.telefon_norm, k.durum || ':' || k.tutar) into v from komisyonlar k join musteriler m on m.id = k.musteri_id;
  assert v = '{"5550000001":"bekleyen:1000.00","5550000002":"hak_edildi:1000.00"}', v::text;
end $$;
-- Sonraki anlaşma geçmişi değiştirmez
select pg_temp.ol('00000000-0000-0000-0000-000000000001');
select komisyon_anlasmasi_olustur(current_setting('test.ortak')::uuid, 'sabit', 2000);
select pg_temp.ol('');
do $$ begin assert (select count(*) from komisyonlar) = 2 and (select sum(tutar) from komisyonlar) = 2000; end $$;

select 'ortak_kayit: tamam';
