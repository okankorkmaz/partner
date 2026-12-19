-- Çok klinikli yapı testleri (20261219000029): klinikler birbirinin verisini göremez,
-- klinik içindeki mevcut kurallar aynen çalışır, platform yöneticisi hasta verisi görmez.
\set ON_ERROR_STOP 1
\set QUIET 1

-- Klinik A (Fynda, 1 numara): ilk kullanıcı ana yönetici olur
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'ana-a@test.local', '{"ad_soyad":"Ana A"}');
insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data) values
  ('00000000-0000-0000-0000-0000000000a2', 'satis-a@test.local', '{"ad_soyad":"Satış A"}', '{"rol":"satis_yoneticisi","aktif":true}');
update profiller set platform_yoneticisi = true where id = '00000000-0000-0000-0000-00000000000a';

-- Klinik B: servis anahtarıyla açılır, kullanıcıları app_metadata ile o kliniğe bağlanır
set role service_role;
select set_config('test.klinik_b', klinik_olustur('Klinik B', 'klinik-b', 'aktif')::text, false);
reset role;
insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data)
select '00000000-0000-0000-0000-00000000000b'::uuid, 'ana-b@test.local', '{"ad_soyad":"Ana B"}'::jsonb,
       jsonb_build_object('rol', 'ana_yonetici', 'aktif', true, 'klinik_id', current_setting('test.klinik_b'))
union all
select '00000000-0000-0000-0000-0000000000b2', 'satis-b@test.local', '{"ad_soyad":"Satış B"}',
       jsonb_build_object('rol', 'satis_yoneticisi', 'aktif', true, 'klinik_id', current_setting('test.klinik_b'));
-- Klinik belirtilmeden açılan hesap (iki klinik varken): kliniksiz kalır, hiçbir şey görmez
insert into auth.users (id, email, raw_app_meta_data) values
  ('00000000-0000-0000-0000-0000000000c1', 'kliniksiz@test.local', '{"rol":"ana_yonetici","aktif":true}');

do $$ begin
  assert (select klinik_id from profiller where id = '00000000-0000-0000-0000-00000000000b')::text = current_setting('test.klinik_b'), 'B kullanıcısı B kliniğinde';
  assert (select klinik_id from profiller where id = '00000000-0000-0000-0000-0000000000a2') = '00000000-0000-4000-8000-000000000001', 'tek klinik varken açılan hesap 1 numaraya';
  assert (select klinik_id from profiller where id = '00000000-0000-0000-0000-0000000000c1') is null, 'iki klinik varken kliniksiz';
  assert (select count(*) from satis_asamalari where klinik_id::text = current_setting('test.klinik_b')) = 14, 'aşamalar kopyalandı';
  assert (select count(*) from ayarlar where klinik_id::text = current_setting('test.klinik_b')) = 3, 'ayarlar açıldı';
end $$;

create or replace function pg_temp.ol(uid text) returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claim.sub', uid, false);
  execute 'set role authenticated';
end $$;
grant execute on function pg_temp.ol(text) to public;

-- Klinik A verisi
select pg_temp.ol('00000000-0000-0000-0000-00000000000a');
select musteri_olustur('A Hastası', '0532 111 00 01', p_sorumlu_id => '00000000-0000-0000-0000-0000000000a2');
select musteri_olustur('A Havuz', '0532 111 00 02');
select is_ortagi_olustur('A Berber', 'Ali Usta', '0542 111 00 01', p_model => 'sabit', p_tutar => 1000);
reset role;
select set_config('test.a_hasta', (select id::text from musteriler where ad_soyad = 'A Hastası'), false);

-- Klinik B verisi: A'daki bir hastayla aynı telefon B'de mükerrer sayılmaz
select pg_temp.ol('00000000-0000-0000-0000-00000000000b');
do $$
declare r jsonb;
begin
  assert (select count(*) from musteriler) = 0, 'B, A hastalarını görmemeli';
  assert (select count(*) from is_ortaklari) = 0, 'B, A iş ortaklarını görmemeli';
  assert (select count(*) from lead_havuzu()) = 0, 'B havuzu boş olmalı';
  assert (select count(*) from aktiviteler) = 0 and (select count(*) from satis_surecleri) = 0, 'B, A geçmişini görmemeli';
  assert not exists (select 1 from denetim_kayitlari where tablo in ('musteriler', 'is_ortaklari')), 'B, A denetim kayıtlarını görmemeli';
  assert (select count(*) from bildirimler) = 0, 'B, A bildirimlerini görmemeli';
  assert (select count(*) from profiller) = 2, 'B yalnızca kendi personelini görmeli';
  assert (select count(*) from kullanici_listesi()) = 2, 'kullanıcı listesi yalnızca B';
  assert (select count(*) from ayarlar) = 3 and (select deger ->> 'marka' from ayarlar where anahtar = 'sirket') = 'Klinik B', 'B kendi ayarları';
  assert (select count(*) from klinikler) = 1, 'B yalnızca kendi kliniğini görür';
  assert (select count(*) from satis_asamalari) = 14, 'B kendi aşamaları';
  assert not musteri_tam_erisim(current_setting('test.a_hasta')::uuid), 'A hastasına erişim yok';
  assert not aday_duzenleyebilir(current_setting('test.a_hasta')::uuid), 'A hastasının fotoğraflarına erişim yok';
  assert (ana_sayfa_ozeti() -> 'kartlar' ->> 'toplam_musteri')::int = 0, 'ana sayfa A verisini saymamalı';

  r := telefon_kontrol('0532 111 00 01');
  assert (r ->> 'var')::boolean = false, 'A hastasının telefonu B içinde görünmemeli: ' || r::text;
  r := musteri_olustur('B Hastası', '0532 111 00 01', p_sorumlu_id => '00000000-0000-0000-0000-0000000000b2');
  assert r ->> 'durum' = 'olusturuldu', 'aynı telefon başka klinikte yeni kayıt: ' || r::text;
  assert (select count(*) from musteriler) = 1;
  assert (select count(*) from satis_surecleri) = 1, 'süreç B içinde açıldı';

  -- A kaydını değiştiremez, A kliniğine kayıt yazamaz
  update musteriler set ad_soyad = 'ele geçirildi' where id = current_setting('test.a_hasta')::uuid;
  begin
    insert into musteriler (ad_soyad, telefon, klinik_id) values ('Sızma', '0532 999 99 99', '00000000-0000-4000-8000-000000000001');
    raise exception 'GEÇMEMELİYDİ';
  exception when insufficient_privilege then null;
  end;
  begin
    perform musteri_sahiplen(current_setting('test.a_hasta')::uuid);
    raise exception 'GEÇMEMELİYDİ';
  exception when others then
    if sqlerrm = 'GEÇMEMELİYDİ' then raise; end if;
  end;
  begin
    update profiller set platform_yoneticisi = true where id = auth.uid();
    raise exception 'GEÇMEMELİYDİ';
  exception when others then
    if sqlerrm = 'GEÇMEMELİYDİ' then raise; end if;
  end;
  begin
    update profiller set klinik_id = '00000000-0000-4000-8000-000000000001' where id = '00000000-0000-0000-0000-0000000000b2';
    raise exception 'GEÇMEMELİYDİ';
  exception when others then
    if sqlerrm = 'GEÇMEMELİYDİ' then raise; end if;
  end;
  perform is_ortagi_olustur('B Berber', 'Veli Usta', '0542 222 00 01', p_model => 'sabit', p_tutar => 500);
end $$;
reset role;
select set_config('test.kod_b', (select yonlendirme_kodu from is_ortaklari where isletme_adi = 'B Berber'), false);

do $$ begin
  assert (select ad_soyad from musteriler where id = current_setting('test.a_hasta')::uuid) = 'A Hastası', 'A kaydı değişmemeli';
  assert (select count(*) from musteriler where klinik_id = '00000000-0000-4000-8000-000000000001') = 2;
end $$;

-- Klinik içi kurallar: B satışçısı yalnızca kendi hastasını görür
select pg_temp.ol('00000000-0000-0000-0000-0000000000b2');
do $$ begin
  assert (select count(*) from musteriler) = 1 and (select ad_soyad from musteriler) = 'B Hastası', 'B satışçı kendi hastası';
  assert (select count(*) from profiller) = 2 and not exists (select 1 from profiller where klinik_id <> aktif_klinik()), 'satışçı: kendisi + B ana yöneticisi';
end $$;

-- Kliniksiz kullanıcı hiçbir şey görmez
select pg_temp.ol('00000000-0000-0000-0000-0000000000c1');
do $$ begin
  assert (select count(*) from musteriler) = 0 and (select count(*) from profiller) = 0
     and (select count(*) from ayarlar) = 0 and (select count(*) from klinikler) = 0, 'kliniksiz kullanıcı boş';
end $$;

-- QR başvurusu: kodun kliniğine düşer, yalnızca o kliniğin personeline bildirim gider
reset role;
select set_config('request.jwt.claim.sub', '', false);
set role service_role;
do $$
declare r jsonb; b jsonb;
begin
  b := qr_ortak_bilgisi(current_setting('test.kod_b'));
  assert b ->> 'klinik' = 'Klinik B' and (b ->> 'gecerli')::boolean and b -> 'kategoriler' = '["sac"]'::jsonb, b::text;
  -- A'daki hastanın telefonuyla B'nin QR kodundan başvuru: B'de yeni hasta (A'ya mükerrer bildirimi gitmez)
  r := qr_basvuru(current_setting('test.kod_b'), 'QR Hasta', '0532 111 00 02', p_kvkk => true, p_ip => '9.9.9.1');
  assert r ->> 'durum' = 'alindi' and r ? 'id', r::text;
  assert (select klinik_id::text from musteriler where id = (r ->> 'id')::uuid) = current_setting('test.klinik_b');
  assert (select count(*) from satis_surecleri where musteri_id = (r ->> 'id')::uuid and klinik_id::text = current_setting('test.klinik_b')) = 1;
  assert (select count(*) from riza_kayitlari where musteri_id = (r ->> 'id')::uuid and klinik_id::text = current_setting('test.klinik_b')) = 1;
  assert (select count(*) from bildirimler where icerik like '%QR kodu ile%'
           and kullanici_id in ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a2')) = 0, 'A personeline bildirim gitmemeli';
  assert (select count(*) from bildirimler where icerik like '%QR kodu ile%' and kullanici_id = '00000000-0000-0000-0000-0000000000b2') = 1, 'B satışçısına bildirim';
  assert (select count(*) from aktiviteler a join musteriler m on m.id = a.musteri_id
           where m.klinik_id::text = current_setting('test.klinik_b') and a.klinik_id <> m.klinik_id) = 0, 'aktiviteler hastanın kliniğinde';
  -- Bilinmeyen kod
  assert qr_basvuru('yok-boyle-kod', 'X Y', '0532 000 00 00', p_kvkk => true) ->> 'durum' = 'gecersiz_kod';
  assert ai_gorsel_izni(current_setting('test.kod_b'), '9.9.9.1') = 'kapali';

  -- Partner başvurusu: klinik kodu B'ye, kod yoksa 1 numaralı kliniğe
  r := ortak_basvuru('berber', 'B Aday Berber', 'Aday Bir', '0543 333 00 01', p_kvkk => true, p_ip => '9.9.9.2', p_klinik => 'klinik-b');
  assert r ->> 'durum' = 'alindi', r::text;
  r := ortak_basvuru('berber', 'A Aday Berber', 'Aday İki', '0543 333 00 02', p_kvkk => true, p_ip => '9.9.9.3');
  assert (select klinik_id::text from ortak_adaylari where isletme_adi = 'B Aday Berber') = current_setting('test.klinik_b');
  assert (select klinik_id from ortak_adaylari where isletme_adi = 'A Aday Berber') = '00000000-0000-4000-8000-000000000001';
  begin
    perform ortak_basvuru('berber', 'X', 'Aday Üç', '0543 333 00 03', p_kvkk => true, p_klinik => 'olmayan');
    raise exception 'GEÇMEMELİYDİ';
  exception when others then assert sqlerrm like '%geçersiz%', sqlerrm;
  end;

  -- Şifre talebi yalnızca kendi kliniğinin ana yöneticisine bildirilir
  perform sifre_talebi_olustur('satis-b@test.local');
  assert (select count(*) from bildirimler where baslik = 'Şifre yenileme talebi' and kullanici_id = '00000000-0000-0000-0000-00000000000b') = 1;
  assert (select count(*) from bildirimler where baslik = 'Şifre yenileme talebi' and kullanici_id = '00000000-0000-0000-0000-00000000000a') = 0;

  -- İç fonksiyonlar doğrudan çağrılamaz
  begin
    perform qr_basvuru_ic(current_setting('test.kod_b'), 'X Y', '0532 000 00 09', p_kvkk => true);
    raise exception 'GEÇMEMELİYDİ';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- Servis anahtarıyla doğrudan yazım: denetim ve tetikleyici kayıtları satırın kliniğine düşer
set role service_role;
update is_ortaklari set notlar = 'servis güncellemesi' where yonlendirme_kodu = current_setting('test.kod_b');
reset role;
do $$ begin
  assert (select klinik_id::text from denetim_kayitlari where tablo = 'is_ortaklari' and islem = 'update'
           order by id desc limit 1) = current_setting('test.klinik_b'), 'servis güncellemesinin denetimi B kliniğinde';
end $$;

-- B ana yöneticisi QR hastasını ve bildirimleri görür, A'nınkileri görmez
select pg_temp.ol('00000000-0000-0000-0000-00000000000b');
do $$ begin
  assert (select count(*) from musteriler) = 2, 'B: kendi + QR hastası';
  assert (select count(*) from ortak_adaylari) = 1, 'B yalnızca kendi partner adayını görür';
  assert not exists (select 1 from denetim_kayitlari where klinik_id is distinct from aktif_klinik());
end $$;

-- A ana yöneticisi (aynı zamanda platform yöneticisi): klinikleri görür, B'nin hasta verisini görmez
select pg_temp.ol('00000000-0000-0000-0000-00000000000a');
do $$ begin
  assert platform_yoneticisi_mi(), 'okan platform yöneticisi';
  assert (select count(*) from klinikler) = 2, 'platform yöneticisi tüm klinikleri görür';
  assert (select count(*) from musteriler) = 2, 'platform yöneticisi yalnızca kendi kliniğinin hastalarını görür';
  assert (select count(*) from ortak_adaylari) = 1 and (select count(*) from profiller) = 2;
  assert (select count(*) from kullanici_listesi()) = 2;
end $$;
reset role;

\echo ' cok_klinik: tamam'
