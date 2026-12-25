-- Partner (iş ortağı) adayları ve broşür QR başvuru formu testleri.
\set ON_ERROR_STOP 1
\set QUIET 1

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000001', 'ana@test.local', '{"ad_soyad":"Ana Yönetici"}');
insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data) values
  ('00000000-0000-0000-0000-000000000002', 'satis1@test.local', '{"ad_soyad":"Satışçı Bir"}', '{"rol":"satis_yoneticisi","aktif":true}'),
  ('00000000-0000-0000-0000-000000000003', 'satis2@test.local', '{"ad_soyad":"Satışçı İki"}', '{"rol":"satis_yoneticisi","aktif":true}');

create or replace function pg_temp.ol(uid text) returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claim.sub', uid, false);
  execute 'set role authenticated';
end $$;
grant execute on function pg_temp.ol(text) to public;

-- Anonim ve oturumlu kullanıcı başvuru fonksiyonunu doğrudan çağıramaz, tabloyu okuyamaz.
set role anon;
do $$
begin
  begin
    perform public.ortak_basvuru('berber', 'Makas', 'Ali Usta', '05420000001', p_kvkk => true);
    raise exception 'GEÇMEMELİYDİ';
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from public.ortak_adaylari;
    raise exception 'GEÇMEMELİYDİ';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
select pg_temp.ol('00000000-0000-0000-0000-000000000002');
do $$
begin
  perform public.ortak_basvuru('berber', 'Makas', 'Ali Usta', '05420000001', p_kvkk => true);
  raise exception 'GEÇMEMELİYDİ';
exception when insufficient_privilege then null;
end $$;
reset role;

-- Sunucu (service_role) başvurusu
set role service_role;
do $$
declare r jsonb;
begin
  begin
    perform public.ortak_basvuru('berber', 'Makas', 'Ali Usta', '05420000001');
    raise exception 'kvkk onaysız kabul edildi';
  exception when raise_exception then
    if sqlerrm not like 'Kişisel verilerin%' then raise; end if;
  end;
  begin
    perform public.ortak_basvuru('berber', 'Makas', 'Ali Usta', '123', p_kvkk => true);
    raise exception 'geçersiz telefon kabul edildi';
  exception when raise_exception then
    if sqlerrm not like 'Ad soyad%' then raise; end if;
  end;
  r := public.ortak_basvuru('berber', '  Makas   Kuaför ', 'Ali Usta', '0542 000 00 01', 'tr', 'İstanbul', 'Akşam arayın',
                            'Kadıköy Aralık!', true, '1.1.1.1', 'tr');
  assert r ->> 'durum' = 'alindi', 'başvuru alınmalı';
  r := public.ortak_basvuru('guzellik_merkezi', 'Bella Beauty', 'Maria Rossi', '+39 333 123 4567', 'IT', 'Milano',
                            p_kvkk => true, p_ip => '2.2.2.2', p_dil => 'de');
  assert r ->> 'durum' = 'alindi';
  r := public.ortak_basvuru('bilinmeyen', 'Gülüş', 'Dt. Ayşe', '05420000003', p_kvkk => true, p_ip => '3.3.3.3', p_dil => 'uz');
  assert r ->> 'durum' = 'alindi';
end $$;
reset role;
do $$
begin
  assert (select count(*) from ortak_adaylari) = 3, '3 aday olmalı';
  assert (select isletme_adi from ortak_adaylari where telefon_norm = '5420000001') = 'Makas Kuaför', 'boşluklar düzeltilmeli';
  assert (select kaynak from ortak_adaylari where telefon_norm = '5420000001') = 'kadkyaralk', 'kaynak etiketi süzülmeli';
  assert (select ulke from ortak_adaylari where telefon_norm = '5420000001') = 'TR', 'ülke büyük harf';
  assert (select dil from ortak_adaylari where isletme_adi = 'Bella Beauty') = 'de', 'Almanca dil kodu kaydedilmeli';
  assert (select dil from ortak_adaylari where isletme_adi = 'Gülüş') = 'uz', 'Özbekçe dil kodu kaydedilmeli';
  assert (select isletme_turu from ortak_adaylari where isletme_adi = 'Gülüş') = 'diger', 'bilinmeyen tür diğer olmalı';
  assert (select asama from ortak_adaylari where isletme_adi = 'Gülüş') = 'yeni';
  assert (select count(*) from bildirimler where baslik = 'Yeni partner adayı havuza düştü') = 9, 'her başvuru 3 personele bildirim';
  assert (select count(*) from ortak_adayi_gecmisi) = 3;
end $$;

-- Aynı telefon tekrar: yeni kayıt açılmaz, geçmişe eklenir
set role service_role;
select public.ortak_basvuru('berber', 'Makas 2', 'Ali Usta', '+90 542 000 00 01', p_kvkk => true, p_ip => '4.4.4.4');
reset role;
do $$
begin
  assert (select count(*) from ortak_adaylari) = 3, 'mükerrer kayıt açılmamalı';
  assert (select count(*) from ortak_adayi_gecmisi where metin like 'Broşür QR formundan yeniden%') = 1;
end $$;

-- IP sınırı: aynı IP saatte 5
set role service_role;
do $$
declare r jsonb; i int;
begin
  for i in 1..4 loop
    r := public.ortak_basvuru('berber', 'Sınır ' || i, 'Deneme Kişi', '0543000000' || i, p_kvkk => true, p_ip => '9.9.9.9');
    assert r ->> 'durum' = 'alindi';
  end loop;
  r := public.ortak_basvuru('berber', 'Sınır 5', 'Deneme Kişi', '05430000005', p_kvkk => true, p_ip => '9.9.9.9');
  assert r ->> 'durum' = 'alindi';
  r := public.ortak_basvuru('berber', 'Sınır 6', 'Deneme Kişi', '05430000006', p_kvkk => true, p_ip => '9.9.9.9');
  assert r ->> 'durum' = 'cok_fazla', 'altıncı başvuru sınıra takılmalı';
end $$;
reset role;

-- Satışçı: havuzu görür, sahiplenir; başkasının adayını göremez/değiştiremez
select set_config('test.makas', (select id::text from ortak_adaylari where telefon_norm = '5420000001'), false);
select set_config('test.bella', (select id::text from ortak_adaylari where isletme_adi = 'Bella Beauty'), false);
select pg_temp.ol('00000000-0000-0000-0000-000000000002');
do $$
begin
  assert (select count(*) from ortak_adayi_listesi) = 8, 'havuzun tamamı görünmeli';
  begin
    perform public.ortak_adayi_asama(current_setting('test.makas')::uuid, 'iletisim');
    raise exception 'sahiplenmeden aşama değişti';
  exception when raise_exception then
    if sqlerrm not like 'Aşamayı yalnızca%' then raise; end if;
  end;
  perform public.ortak_adayi_sahiplen(current_setting('test.makas')::uuid);
  perform public.ortak_adayi_asama(current_setting('test.makas')::uuid, 'iletisim');
  perform public.ortak_adayi_not(current_setting('test.makas')::uuid, 'Salı ziyaret edilecek');
  begin
    perform public.ortak_adayi_asama(current_setting('test.makas')::uuid, 'olumsuz');
    raise exception 'nedensiz olumsuz kabul edildi';
  exception when raise_exception then
    if sqlerrm not like 'Olumsuz sonuç%' then raise; end if;
  end;
  begin
    perform public.ortak_adayi_asama(current_setting('test.makas')::uuid, 'donustu');
    raise exception 'dönüştü elle seçildi';
  exception when raise_exception then
    if sqlerrm <> 'Geçersiz aşama.' then raise; end if;
  end;
  perform public.ortak_adayi_asama(current_setting('test.makas')::uuid, 'onay');
  begin
    perform public.ortak_adayi_ata(current_setting('test.makas')::uuid, null);
    raise exception 'satışçı atama yaptı';
  exception when raise_exception then null;
  end;
  begin
    perform public.ortak_adayi_donustur(current_setting('test.makas')::uuid, gen_random_uuid());
    raise exception 'satışçı dönüştürdü';
  exception when raise_exception then null;
  end;
  begin
    update public.ortak_adaylari set asama = 'donustu';
    raise exception 'doğrudan güncelleme yapıldı';
  exception when insufficient_privilege then null;
  end;
end $$;
select pg_temp.ol('00000000-0000-0000-0000-000000000003');
do $$
begin
  assert (select count(*) from ortak_adayi_listesi) = 7, 'başkasının adayı görünmemeli';
  assert (select count(*) from ortak_adayi_gecmisi where aday_id = current_setting('test.makas')::uuid) = 0;
  begin
    perform public.ortak_adayi_sahiplen(current_setting('test.makas')::uuid);
    raise exception 'ikinci sahiplenme kabul edildi';
  exception when raise_exception then
    if sqlerrm not like 'Bu aday başka biri%' then raise; end if;
  end;
end $$;
reset role;
do $$
begin
  assert (select count(*) from bildirimler where baslik = 'Partner adayı onay bekliyor') = 1, 'onay bekliyor yöneticiye bildirilmeli';
end $$;

-- Yönetici: iş ortağı kaydını açar ve adayı dönüştürür; ata/geri bırak
select pg_temp.ol('00000000-0000-0000-0000-000000000001');
do $$
declare r jsonb;
begin
  r := public.is_ortagi_olustur('Makas Kuaför', 'Ali Usta', '0542 000 00 01', p_sehir => 'İstanbul', p_ilce => 'Kadıköy', p_model => 'sabit', p_tutar => 1000);
  perform public.ortak_adayi_donustur(current_setting('test.makas')::uuid, (r ->> 'id')::uuid);
  assert (select asama from ortak_adaylari where id = current_setting('test.makas')::uuid) = 'donustu';
  assert (select isletme_turu from is_ortaklari where id = (r ->> 'id')::uuid) = 'Berber', 'işletme türü aktarılmalı';
  assert (select ortak_no from ortak_adayi_listesi where id = current_setting('test.makas')::uuid) is not null;
  begin
    perform public.ortak_adayi_asama(current_setting('test.makas')::uuid, 'yeni');
    raise exception 'dönüşen adayın aşaması değişti';
  exception when raise_exception then
    if sqlerrm not like 'Bu aday iş ortağına%' then raise; end if;
  end;
  perform public.ortak_adayi_ata(current_setting('test.bella')::uuid, '00000000-0000-0000-0000-000000000003');
  assert (select sorumlu_id from ortak_adaylari where id = current_setting('test.bella')::uuid) = '00000000-0000-0000-0000-000000000003';
  perform public.ortak_adayi_asama(current_setting('test.bella')::uuid, 'olumsuz', 'İlgilenmiyor');
  perform public.ortak_adayi_ata(current_setting('test.bella')::uuid, null);
  assert (select sorumlu_id from ortak_adaylari where id = current_setting('test.bella')::uuid) is null;
end $$;
reset role;
do $$
begin
  assert (select count(*) from bildirimler where baslik = 'Partner adayınız iş ortağı oldu'
           and kullanici_id = '00000000-0000-0000-0000-000000000002') = 1;
  assert (select count(*) from bildirimler where baslik = 'Size partner adayı atandı') = 1;
end $$;

-- Mevcut iş ortağı formdan başvurursa aday açılmaz; olumsuz aday yeniden başvurursa havuza döner
set role service_role;
select public.ortak_basvuru('berber', 'Makas', 'Ali Usta', '05420000001', p_kvkk => true, p_ip => '5.5.5.5');
select public.ortak_basvuru('guzellik_merkezi', 'Bella', 'Maria Rossi', '00393331234567', p_kvkk => true, p_ip => '5.5.5.5');
reset role;
do $$
begin
  assert (select count(*) from ortak_adaylari) = 8, 'yeni aday açılmamalı';
  assert (select count(*) from bildirimler where baslik = 'Partner başvurusu: mevcut iş ortağı') = 1;
  assert (select asama from ortak_adaylari where id = current_setting('test.bella')::uuid) = 'yeni', 'olumsuz aday havuza dönmeli';
end $$;

select 'partner_adaylari: tamam';

-- 021: İnfluencer / YouTuber türü
set role service_role;
select public.ortak_basvuru('influencer', 'Saç Rehberi TV', 'Can Demir', '05447778899', p_kvkk => true, p_ip => '8.8.8.8');
reset role;
do $$
declare r jsonb;
begin
  assert (select isletme_turu from ortak_adaylari where telefon_norm = '5447778899') = 'influencer', 'influencer türü kaydedilmeli';
  perform pg_temp.ol('00000000-0000-0000-0000-000000000001');
  r := public.is_ortagi_olustur('Saç Rehberi TV', 'Can Demir', '0544 777 88 99', p_sehir => 'İstanbul', p_ilce => 'Beşiktaş', p_model => 'sabit', p_tutar => 1000);
  perform public.ortak_adayi_donustur((select id from ortak_adaylari where telefon_norm = '5447778899'), (r ->> 'id')::uuid);
  reset role;
  assert (select isletme_turu from is_ortaklari where id = (r ->> 'id')::uuid) = 'İnfluencer / YouTuber';
end $$;
select 'partner_influencer: tamam';
