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
grant execute on function pg_temp.ol(text) to public;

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
  assert (select ad_maskeli from lead_havuzu() limit 1) = 'Ay•• Ka••', 'ad maskeli olmalı: ' || (select ad_maskeli from lead_havuzu() limit 1);
  assert (select telefon_maskeli from lead_havuzu() limit 1) = '05•• ••• •• 33', 'telefon maskeli olmalı';
  assert (select count(*) from musteri_listesi) = 0, 'liste görünümü RLS uygulamalı';
  assert musteri_sahiplen(v)->>'durum' = 'sahiplenildi', 'sahiplenme';
  assert (select asama_adi from musteri_listesi where id = v) = 'İletişim Bekliyor', 'sahiplenince İletişim Bekliyor';
  assert (select iletisim_son_tarih from musteriler where id = v) > now(), '24 saat süresi başlamalı';
  assert (select telefon from musteriler where id = v) is not null, 'sahiplenince telefon açılmalı';
  assert (select count(*) from lead_havuzu()) = 0, 'havuz boşalmalı';
end $$;
reset role;

-- Satışçı 2: sahiplenilmiş müşterinin detayını göremez, sahiplenemez
select pg_temp.ol('00000000-0000-0000-0000-000000000003');
do $$ declare v uuid; begin
  assert (select count(*) from musteriler) = 0, 'başkasının müşterisini görmemeli';
  assert (select count(*) from musteri_rehberi()) = 0, 'rehber başkasının müşterisini göstermemeli';
  v := (telefon_kontrol('0532 111 22 33')->>'id')::uuid;
  assert (telefon_kontrol('0532 111 22 33')->>'erisim')::boolean = false, 'erişim olmamalı';
  assert musteri_sahiplen(v)->>'durum' = 'alinmis', 'başkasının müşterisi sahiplenilememeli';
  assert musteri_sahiplen(v)->>'sahip' = 'Satışçı Bir', 'sahibi bildirilmeli';
  assert (select count(*) from satis_surecleri) = 0, 'süreç görmemeli';
  assert (select count(*) from satis_panosu) = 0, 'pano görünümü RLS uygulamalı';
  assert (select count(*) from musteri_notlari) = 0, 'not görmemeli';
  begin
    insert into davetler (e_posta, rol) values ('yeni@test.local', 'satis_yoneticisi');
    raise exception 'GEÇMEMELİYDİ';
  exception when others then
    assert sqlerrm not like 'GEÇMEMELİYDİ', 'satışçı davet oluşturamamalı';
  end;
end $$;
reset role;

-- Satışçı 1: randevu çakışması ve tahsilat kendi onayı
select pg_temp.ol('00000000-0000-0000-0000-000000000002');
do $$ declare v uuid; t uuid; tk uuid; onceki_asama_kaydi int; begin
  select id into v from musteriler limit 1;
  -- görüşme: ilk iletişim kaydı ve İletişim Kuruldu'ya geçiş
  insert into gorusmeler (musteri_id, tur, sonuc, notlar) values (v, 'Telefon', 'basarili', 'İlk temas');
  assert (select ilk_iletisim_tarihi from musteriler where id = v) is not null, 'ilk iletişim yazılmalı';
  assert (select iletisim_son_tarih from musteriler where id = v) is null, '24 saat kuralı kapanmalı';
  assert (select asama_adi from musteri_listesi where id = v) = 'İletişim Kuruldu', 'iletişim kuruldu aşaması: ' || coalesce((select asama_adi from musteri_listesi where id = v), '<boş>');
  insert into randevular (musteri_id, tur_id, baslangic, bitis)
  values (v, 1, now() + interval '1 day', now() + interval '1 day 30 minutes');
  begin
    insert into randevular (musteri_id, tur_id, baslangic, bitis)
    values (v, 2, now() + interval '1 day 15 minutes', now() + interval '1 day 45 minutes');
    raise exception 'GEÇMEMELİYDİ';
  exception when others then
    assert sqlerrm like '%başka bir randevu%', sqlerrm;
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
  insert into musteri_notlari (musteri_id, metin) values (v, 'Fiyat konusunda hassas');
  select count(*) into onceki_asama_kaydi from asama_gecmisi_listesi;
  update satis_surecleri set asama_id = 7 where musteri_id = v;
  assert (select count(*) from asama_gecmisi_listesi) = onceki_asama_kaydi + 1, 'aşama değişikliği bir geçmiş kaydı eklemeli';
  -- pasife alma gerekçe ister; arşiv yalnızca yönetici
  begin
    update musteriler set durum = 'pasif' where id = v;
    raise exception 'GEÇMEMELİYDİ';
  exception when others then
    assert sqlerrm like '%gerekçe%', sqlerrm;
  end;
  begin
    update musteriler set durum = 'arsiv', durum_gerekcesi = 'test' where id = v;
    raise exception 'GEÇMEMELİYDİ';
  exception when others then
    assert sqlerrm like '%Arşiv%', sqlerrm;
  end;
end $$;
select (ana_sayfa_ozeti()->'kartlar'->>'toplam_musteri')::int as satisci_musteri;
reset role;

-- Yönetici başkasının tahsilatını, denetim kayıtlarını ve kullanıcı rolleri değişikliklerini yönetemez.
select pg_temp.ol('00000000-0000-0000-0000-000000000006');
do $$ begin
  update tahsilatlar set durum = 'onaylandi';
  assert not found, 'yönetici başkasının tahsilatını onaylayamamalı';
  assert (select count(*) from denetim_kayitlari) = 0, 'yönetici denetim kaydını okuyamamalı';
  update profiller set rol = 'ana_yonetici' where id = '00000000-0000-0000-0000-000000000002';
  assert not found, 'yönetici başka bir hesabın rolünü değiştirememeli';
end $$;
select ana_sayfa_ozeti()->'kartlar' as yonetici_kartlar;
reset role;

-- Ana Yönetici tahsilatı onaylar ve onaylayan hesabı kaydedilir.
select pg_temp.ol('00000000-0000-0000-0000-000000000001');
update tahsilatlar set durum = 'onaylandi';
do $$ begin
  assert (select onaylayan_id from tahsilatlar limit 1) = '00000000-0000-0000-0000-000000000001', 'onaylayan kaydedilmeli';
end $$;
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

-- Yeni müşteri: Ana Yönetici sorumlu atar; satışçı başkasına atayamaz.
select pg_temp.ol('00000000-0000-0000-0000-000000000001');
do $$ declare r jsonb; begin
  r := musteri_olustur('Kerem Aksoy', '0538 127 50 44', null, 'tavsiye', null,
                       '00000000-0000-0000-0000-000000000003', 'İlk not');
  assert r->>'durum' = 'olusturuldu', 'yönetici kayıt açabilmeli: ' || r::text;
  assert (r->>'musteri_no')::int >= 1001, 'müşteri no';
  assert (select sorumlu_adi from musteri_listesi where id = (r->>'id')::uuid) = 'Satışçı İki', 'sorumlu atanmalı';
  r := musteri_olustur('Kerem A', '05381275044');
  assert r->>'durum' = 'mukerrer' and r ? 'musteri_no', 'mükerrer bilgisi dönmeli';
  assert (telefon_kontrol('0538 127 50 44')->>'var')::boolean, 'telefon kontrolü';
  begin
    r := musteri_olustur('Hatalı', '0530 000 00 01', null, 'berber');
    raise exception 'GEÇMEMELİYDİ';
  exception when others then
    assert sqlerrm like '%iş ortağı seçilmelidir%', sqlerrm;
  end;
  insert into davetler (e_posta, rol, hitap) values ('Yeni.Satis@Test.local', 'satis_yoneticisi', 'Hanım');
  assert (select e_posta from davetler) = 'yeni.satis@test.local', 'e-posta küçük harfe çevrilmeli';
  begin
    insert into davetler (e_posta, rol) values ('satis1@test.local', 'satis_yoneticisi');
    raise exception 'GEÇMEMELİYDİ';
  exception when others then
    assert sqlerrm like '%zaten var%', sqlerrm;
  end;
  assert jsonb_array_length(ana_sayfa_ozeti()->'satis_yoneticileri') = 3, 'Ana Yönetici kapsamındaki satış tablosu';
end $$;
reset role;

select pg_temp.ol('00000000-0000-0000-0000-000000000002');
do $$ declare r jsonb; begin
  begin
    r := musteri_olustur('Başkası', '0530 000 00 02', null, 'telefon', null, '00000000-0000-0000-0000-000000000003');
    raise exception 'GEÇMEMELİYDİ';
  exception when others then
    assert sqlerrm like '%yalnızca kendinize%', sqlerrm;
  end;
  assert ana_sayfa_ozeti()->'satis_yoneticileri' = 'null'::jsonb, 'satışçı ekip tablosunu görmemeli';
end $$;
reset role;

-- 24 saat kuralı ve günlük sahiplenme sınırı
do $$ declare v uuid; begin
  perform set_config('request.jwt.claim.sub', '', false);
  insert into musteriler (ad_soyad, telefon) values ('Süre Dolan', '0530 111 11 11') returning id into v;
  insert into satis_surecleri (musteri_id) values (v);
  update musteriler set sorumlu_id = '00000000-0000-0000-0000-000000000003',
         sahiplenme_tarihi = now() - interval '25 hours', iletisim_son_tarih = now() - interval '1 hour'
   where id = v;
  insert into aktiviteler (kullanici_id, tur, aciklama)
  select '00000000-0000-0000-0000-000000000003', 'sahiplenme', 'test' from generate_series(1, 10);
end $$;
select pg_temp.ol('00000000-0000-0000-0000-000000000003');
do $$ declare v uuid; begin
  assert suresi_dolan_sahiplenmeleri_geri_al() = 1, 'süresi dolan aday havuza dönmeli';
  select id into v from lead_havuzu() where ad_maskeli like 'Sü%';
  assert v is not null, 'aday havuzda olmalı';
  begin
    perform musteri_sahiplen(v);
    raise exception 'GEÇMEMELİYDİ';
  exception when others then
    assert sqlerrm like '%Günlük sahiplenme sınırı%', sqlerrm;
  end;
  assert (aday_havuzu_ozeti()->>'bugun_sahiplenme')::int = 10, 'özet bugünkü sahiplenme';
end $$;
reset role;

-- Giriş kilidi ve şifre talebi yalnızca sunucu servis rolüyle işlenir.
select set_config('request.jwt.claim.sub', '', false);
set role service_role;
do $$ declare r jsonb; begin
  for i in 1..4 loop r := giris_basarisiz('Kilit@Test.local'); end loop;
  assert (r->>'kalan_hak')::int = 1, 'kalan hak: ' || r::text;
  r := giris_basarisiz('kilit@test.local');
  assert (r->>'kilitli')::boolean, '5. hatada kilitlenmeli';
  assert (giris_durumu('kilit@test.local')->>'kilitli')::boolean, 'kilit durumu';
  assert (davet_bilgisi('yok')) is null, 'geçersiz davet';
  perform sifre_talebi_olustur('satis1@test.local');
  perform sifre_talebi_olustur('olmayan@test.local');
end $$;
reset role;

-- Oturumsuz istek hassas sunucu işlevlerini çalıştıramaz.
set role anon;
do $$ begin
  assert not has_function_privilege(current_user, 'public.giris_basarisiz(text)', 'execute'), 'anon giriş sayacını değiştirememeli';
  assert not has_function_privilege(current_user, 'public.sifre_talebi_olustur(text)', 'execute'), 'anon doğrudan şifre talebi oluşturmamalı';
  begin
    perform musteri_sahiplen(gen_random_uuid());
    raise exception 'GEÇMEMELİYDİ';
  exception when others then
    assert sqlerrm not like 'GEÇMEMELİYDİ', 'anon iş fonksiyonu çağıramamalı';
  end;
end $$;
reset role;
do $$ declare t text; begin
  perform set_config('request.jwt.claim.sub', '', false);
  assert (select count(*) from sifre_talepleri) = 1, 'yalnızca var olan hesap için talep';
  assert (select count(*) from bildirimler where baslik = 'Şifre yenileme talebi') = 1, 'yalnızca Ana Yöneticiye bildirim';
  assert (select kullanici_id from bildirimler where baslik = 'Şifre yenileme talebi') =
    '00000000-0000-0000-0000-000000000001', 'bildirim doğru hesabı hedeflemeli';
  assert (davet_bilgisi((select token from davetler))->>'gecerli')::boolean, 'davet geçerli olmalı';
end $$;
select pg_temp.ol('00000000-0000-0000-0000-000000000001');
do $$ declare t text; begin
  t := sifre_baglantisi_olustur((select id from sifre_talepleri));
  assert (sifre_baglantisi_bilgisi(t)->>'gecerli')::boolean, 'şifre bağlantısı geçerli olmalı';
end $$;
reset role;

\echo 'TÜM TESTLER GEÇTİ'
