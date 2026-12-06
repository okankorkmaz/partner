-- QR kodlu başvuru formu testleri.
\set ON_ERROR_STOP 1
\set QUIET 1

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000001', 'ana@test.local', '{"ad_soyad":"Ana Yönetici"}');
insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data) values
  ('00000000-0000-0000-0000-000000000002', 'satis1@test.local', '{"ad_soyad":"Satışçı Bir"}', '{"rol":"satis_yoneticisi","aktif":true}');

create or replace function pg_temp.ol(uid text) returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claim.sub', uid, false);
  execute 'set role authenticated';
end $$;
grant execute on function pg_temp.ol(text) to public;

select pg_temp.ol('00000000-0000-0000-0000-000000000001');
select is_ortagi_olustur('Makas Berber', 'Ali Usta', '0542 000 00 01', p_model => 'sabit', p_tutar => 1000);
reset role;

-- Anonim: yalnızca ad ve geçerlilik görülür; başvuru fonksiyonu kapalı
set role anon;
do $$
declare k text;
begin
  select yonlendirme_kodu into k from public.is_ortaklari limit 1;
  raise exception 'GEÇMEMELİYDİ';
exception when insufficient_privilege then null;
end $$;
reset role;
select set_config('test.kod', (select yonlendirme_kodu from is_ortaklari limit 1), false);
set role anon;
do $$
begin
  assert (public.qr_ortak_bilgisi(current_setting('test.kod')) ->> 'ad') = 'Makas Berber', 'ad görünmeli';
  assert public.qr_ortak_bilgisi('yok') is null, 'geçersiz kod boş dönmeli';
  begin
    perform public.qr_basvuru(current_setting('test.kod'), 'Deneme Kişi', '05321112233', p_kvkk => true);
    raise exception 'GEÇMEMELİYDİ';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

set role service_role;
do $$
declare k text := current_setting('test.kod'); r jsonb; m musteriler; i int;
begin
  -- KVKK onayı zorunlu
  begin
    perform qr_basvuru(k, 'Ayşe Kaya', '0532 111 22 33', p_kvkk => false, p_ip => '1.1.1.1');
    raise exception 'GEÇMEMELİYDİ';
  exception when others then assert sqlerrm like '%onay%', sqlerrm;
  end;
  assert (qr_basvuru('yanlis', 'Ayşe Kaya', '0532 111 22 33', p_kvkk => true) ->> 'durum') = 'gecersiz_kod';

  r := qr_basvuru(k, '  Ayşe   Kaya ', '0532 111 22 33', 'Saç ekimi', 'uc_ay', 'Akşam arayın', true, '1.1.1.1',
                  p_cinsiyet => 'erkek', p_derece => '4', p_sure => 3::smallint);
  assert r ->> 'durum' = 'alindi' and r ? 'id', r::text;
  select * into m from musteriler where telefon_norm = telefon_normallestir('05321112233');
  assert m.ad_soyad = 'Ayşe Kaya' and m.kaynak = 'berber' and m.qr_basvurusu and m.kvkk_onay_tarihi is not null;
  assert m.is_ortagi_id = (select id from is_ortaklari where yonlendirme_kodu = k), 'iş ortağına bağlı olmalı';
  assert m.sorumlu_id is null, 'havuza düşmeli';
  assert m.cinsiyet = 'erkek' and m.sac_dokulme_derecesi = '4' and m.dokulme_suresi_yil = 3 and m.islem_zamani = 'uc_ay', 'analiz alanları';
  assert (qr_basvuru(k, 'Kadın Aday', '05447770000', p_kvkk => true, p_ip => '5.5.5.5', p_cinsiyet => 'kadin', p_derece => 'Ludwig 2') ->> 'durum') = 'alindi';
  assert (select sac_dokulme_derecesi from musteriler where ad_soyad = 'Kadın Aday') = 'Ludwig 2';
  assert (qr_basvuru(k, 'Hatalı Derece', '05447770001', p_kvkk => true, p_ip => '5.5.5.5', p_derece => '<script>') ->> 'durum') = 'alindi';
  assert (select sac_dokulme_derecesi from musteriler where ad_soyad = 'Hatalı Derece') is null;
  assert (select count(*) from satis_surecleri where musteri_id = m.id) = 1, 'süreç açılmalı';
  assert (select count(*) from musteri_notlari where musteri_id = m.id and metin like '%Akşam arayın%') = 1;
  assert (select count(*) from bildirimler where baslik = 'Yeni müşteri adayı havuza düştü') = 3, 'satışçıya bildirim';

  -- Mükerrer: yeni kayıt açılmaz ama sonuç aynı görünür
  assert (qr_basvuru(k, 'Başka Ad', '05321112233', p_kvkk => true, p_ip => '2.2.2.2') ->> 'durum') = 'alindi';
  assert (select count(*) from musteriler) = 3, 'mükerrer kayıt açılmamalı';
  assert not ((qr_basvuru(k, 'Başka Ad', '05321112233', p_kvkk => true, p_ip => '2.2.2.2')) ? 'id'), 'mükerrerde kimlik dönmemeli';

  -- Aynı IP saatte 5 başvuru
  for i in 1..4 loop
    perform qr_basvuru(k, 'Kişi ' || i, '053300000' || lpad(i::text, 2, '0'), p_kvkk => true, p_ip => '1.1.1.1');
  end loop;
  assert (qr_basvuru(k, 'Kişi Altı', '05330000099', p_kvkk => true, p_ip => '1.1.1.1') ->> 'durum') = 'cok_fazla';
  assert (qr_basvuru(k, 'Kişi Yedi', '05330000098', p_kvkk => true, p_ip => '3.3.3.3') ->> 'durum') = 'alindi';
end $$;
reset role;

-- Satış onayında komisyon akışı QR kaydıyla da çalışır
update satis_surecleri set asama_id = (select id from satis_asamalari where sira = 9)
 where musteri_id = (select id from musteriler where ad_soyad = 'Ayşe Kaya');
do $$ begin
  assert (select count(*) from komisyonlar k join musteriler m on m.id = k.musteri_id where m.ad_soyad = 'Ayşe Kaya' and k.tutar = 1000) = 1, 'komisyon oluşmalı';
end $$;

-- Askıdaki iş ortağının kodu geçersiz
update is_ortaklari set durum = 'askiya_alindi', durum_gerekcesi = 'test';
set role service_role;
do $$ begin
  assert (qr_basvuru(current_setting('test.kod'), 'Yeni Kişi', '05350000000', p_kvkk => true, p_ip => '9.9.9.9') ->> 'durum') = 'gecersiz_kod';
end $$;
reset role;
update is_ortaklari set durum = 'aktif';

-- Yönetici: yönlendirme listesi ve kod yenileme; satışçı göremez
select pg_temp.ol('00000000-0000-0000-0000-000000000001');
do $$
declare r jsonb; eski text := current_setting('test.kod'); yeni text;
begin
  r := ortak_yonlendirmeleri(null);
  assert (r ->> 'toplam')::int = 8 and (r ->> 'qr')::int = 8, r::text;
  assert (r -> 'liste' -> 0 ->> 'ortak') = 'Makas Berber';
  yeni := yonlendirme_kodu_yenile((select id from is_ortaklari limit 1));
  assert yeni <> eski;
  assert qr_ortak_bilgisi(eski) is null;
end $$;
select pg_temp.ol('00000000-0000-0000-0000-000000000002');
do $$ begin
  perform ortak_yonlendirmeleri(null);
  raise exception 'GEÇMEMELİYDİ';
exception when others then assert sqlerrm like '%Yetkisiz%', sqlerrm;
end $$;
reset role;
\echo QR başvuru testleri geçti
