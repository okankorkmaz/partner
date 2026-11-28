-- Rol bazlı erişim testleri. Her blok bir kullanıcı gibi davranır.
\set ON_ERROR_STOP 1
\set QUIET 1

-- Kullanıcılar (ilk kullanıcı otomatik Ana Yönetici olur)
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000001', 'ana@test.local', '{"ad_soyad":"Ana Yönetici"}');
insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data) values
  ('00000000-0000-0000-0000-000000000002', 'satis1@test.local', '{"ad_soyad":"Satışçı Bir"}', '{"rol":"satis_yoneticisi","aktif":true}'),
  ('00000000-0000-0000-0000-000000000003', 'satis2@test.local', '{"ad_soyad":"Satışçı İki"}', '{"rol":"satis_yoneticisi","aktif":true}'),
  ('00000000-0000-0000-0000-000000000004', 'berber@test.local', '{"ad_soyad":"Berber Ali"}', '{"rol":"berber","aktif":true}'),
  ('00000000-0000-0000-0000-000000000005', 'musteri@test.local', '{"ad_soyad":"Müşteri"}', '{}'),
  ('00000000-0000-0000-0000-000000000006', 'yonetici@test.local', '{"ad_soyad":"Yönetici"}', '{"rol":"yonetici","aktif":true}');

do $$ begin
  assert (select rol from profiller where e_posta='ana@test.local') = 'ana_yonetici', 'ilk kullanıcı ana yönetici olmalı';
  assert (select not aktif from profiller where e_posta='musteri@test.local'), 'varsayılan hesap pasif olmalı';
end $$;

create or replace function pg_temp.ol(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', uid, false);
  execute 'set role authenticated';
end $$;

-- Ana yönetici berberi tanımlar
select pg_temp.ol('00000000-0000-0000-0000-000000000001');
insert into is_ortaklari (kullanici_id, ad_soyad, isletme_adi, durum)
values ('00000000-0000-0000-0000-000000000004', 'Berber Ali', 'Ali Kuaför', 'aktif');
reset role;

-- Berber müşteri kaydı oluşturur
select pg_temp.ol('00000000-0000-0000-0000-000000000004');
do $$ declare r jsonb; begin
  r := musteri_olustur('Ayşe Kaya', '0532 111 22 33');
  assert r->>'durum' = 'olusturuldu', 'berber kayıt açabilmeli';
  r := musteri_olustur('Ayşe K', '+90 (532) 111 22 33'::text);
  assert r->>'durum' = 'olusturuldu' or r->>'durum' = 'mukerrer', 'beklenmeyen';
  assert (select count(*) from musteriler) = 0, 'berber müşteri tablosunu doğrudan görememeli';
  assert (select count(*) from yonlendirmelerim()) >= 1, 'berber yönlendirmesini görmeli';
end $$;
reset role;

-- Mükerrer kontrolü: aynı telefon (farklı biçim) tek kayıt
do $$ begin
  assert (select count(*) from musteriler where telefon_norm = '5321112233') = 1, 'mükerrer engellenmeli: '
    || (select string_agg(telefon_norm, ',') from musteriler);
end $$;

-- Satışçı 1: havuzda görür ama telefon göremez, sahiplenince görür
select pg_temp.ol('00000000-0000-0000-0000-000000000002');
do $$ declare v uuid; begin
  assert (select count(*) from musteriler) = 0, 'sahiplenmeden müşteri görmemeli';
  select id into v from lead_havuzu() limit 1;
  assert (select ad_kisa from lead_havuzu() limit 1) = 'Ayşe K.', 'ad kısmi olmalı';
  perform musteri_sahiplen(v);
  assert (select telefon from musteriler where id = v) is not null, 'sahiplenince telefon açılmalı';
  assert (select count(*) from lead_havuzu()) = 0, 'havuz boşalmalı';
end $$;
reset role;

-- Satışçı 2: sahiplenilmiş müşterinin detayını göremez, sahiplenemez
select pg_temp.ol('00000000-0000-0000-0000-000000000003');
do $$ declare v uuid; begin
  assert (select count(*) from musteriler) = 0, 'başkasının müşterisini görmemeli';
  assert (select count(*) from musteri_rehberi()) = 1, 'sınırlı rehber görünümü olmalı';
  select id into v from musteri_rehberi() limit 1;
  begin
    perform musteri_sahiplen(v);
    raise exception 'GEÇMEMELİYDİ';
  exception when others then
    assert sqlerrm like '%sahiplenilmiş%', sqlerrm;
  end;
  assert (select count(*) from satis_surecleri) = 0, 'süreç görmemeli';
end $$;
reset role;

-- Satışçı 1: randevu çakışması ve tahsilat kendi onayı
select pg_temp.ol('00000000-0000-0000-0000-000000000002');
do $$ declare v uuid; t uuid; tk uuid; begin
  select id into v from musteriler limit 1;
  insert into randevular (musteri_id, tur_id, baslangic, bitis)
  values (v, 1, now() + interval '1 day', now() + interval '1 day 30 minutes');
  begin
    insert into randevular (musteri_id, tur_id, baslangic, bitis)
    values (v, 2, now() + interval '1 day 15 minutes', now() + interval '1 day 45 minutes');
    raise exception 'GEÇMEMELİYDİ';
  exception when others then
    assert sqlerrm like '%başka bir randevusu%', sqlerrm;
  end;
  insert into teklifler (musteri_id, paket, normal_fiyat, indirim, durum)
  values (v, 'FUE 4000 greft', 160000, 10000, 'kabul') returning id into tk;
  assert (select son_fiyat from teklifler where id = tk) = 150000, 'son fiyat hesabı';
  insert into tahsilatlar (musteri_id, tutar) values (v, 50000) returning id into t;
  begin
    update tahsilatlar set durum = 'onaylandi' where id = t;
    if found then raise exception 'GEÇMEMELİYDİ'; end if;
  exception when others then
    assert sqlerrm not like 'GEÇMEMELİYDİ', 'satışçı tahsilat onaylayamamalı';
  end;
  -- aşama: kayıpta neden zorunlu
  begin
    update satis_surecleri set asama_id = 14 where musteri_id = v;
    raise exception 'GEÇMEMELİYDİ';
  exception when others then
    assert sqlerrm like '%neden zorunludur%', sqlerrm;
  end;
  update satis_surecleri set asama_id = 7 where musteri_id = v;
  assert (select count(*) from asama_gecmisi) = 2, 'aşama geçmişi tutulmalı';
end $$;
select (ana_sayfa_ozeti()->'kartlar'->>'toplam_musteri')::int as satisci_musteri;
reset role;

-- Yönetici tahsilatı onaylar
select pg_temp.ol('00000000-0000-0000-0000-000000000006');
update tahsilatlar set durum = 'onaylandi';
do $$ begin
  assert (select onaylayan_id from tahsilatlar limit 1) = '00000000-0000-0000-0000-000000000006', 'onaylayan kaydedilmeli';
  assert (select count(*) from denetim_kayitlari) = 0, 'yönetici denetim kaydını okuyamamalı (yalnızca ana yönetici)';
  begin
    update profiller set rol = 'ana_yonetici' where id = '00000000-0000-0000-0000-000000000002';
    raise exception 'GEÇMEMELİYDİ';
  exception when others then
    assert sqlerrm like '%Ana Yönetici%', sqlerrm;
  end;
end $$;
select ana_sayfa_ozeti()->'kartlar' as yonetici_kartlar;
reset role;

-- Berber: komisyon ve özet; finansal veriye erişemez
select pg_temp.ol('00000000-0000-0000-0000-000000000004');
do $$ begin
  assert (select count(*) from teklifler) = 0, 'berber teklif görmemeli';
  assert (select count(*) from tahsilatlar) = 0, 'berber tahsilat görmemeli';
  assert (select count(*) from randevular) = 0, 'berber randevu görmemeli';
  assert (select count(*) from aktiviteler) = 0, 'berber aktivite görmemeli';
  assert (select count(*) from lead_havuzu()) = 0, 'berber havuz görmemeli';
  assert (select count(*) from musteri_rehberi()) = 0, 'berber rehber görmemeli';
end $$;
select ana_sayfa_ozeti() as berber_ozet;
reset role;

-- Pasif kullanıcı hiçbir şey göremez
select pg_temp.ol('00000000-0000-0000-0000-000000000005');
do $$ begin
  assert (select count(*) from satis_asamalari) = 0, 'pasif kullanıcı veri görmemeli';
  begin
    perform ana_sayfa_ozeti();
    raise exception 'GEÇMEMELİYDİ';
  exception when others then
    assert sqlerrm like '%Yetkisiz%', sqlerrm;
  end;
end $$;
reset role;

-- Denetim kaydı değiştirilemez
do $$ begin
  assert (select count(*) from denetim_kayitlari) > 0, 'denetim kaydı oluşmalı';
  begin
    delete from denetim_kayitlari;
    raise exception 'GEÇMEMELİYDİ';
  exception when others then
    assert sqlerrm like '%değiştirilemez%', sqlerrm;
  end;
end $$;

\echo 'TÜM TESTLER GEÇTİ'
