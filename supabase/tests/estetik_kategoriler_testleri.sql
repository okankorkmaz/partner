-- Yeni estetik kategorileri (burun, göğüs, diş, obezite) QR başvuru testleri.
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
select set_config('test.kod', (select yonlendirme_kodu from is_ortaklari limit 1), false);

-- Anonim: kategoriler ve AI durumu görünür; AI izni ve başvuru kapalı
set role anon;
do $$
declare b jsonb := public.qr_ortak_bilgisi(current_setting('test.kod'));
begin
  assert b -> 'kategoriler' ? 'burun' and b -> 'kategoriler' ? 'obezite', b::text;
  assert (b ->> 'ai')::boolean = false, 'AI varsayılan kapalı olmalı';
  begin
    perform public.ai_gorsel_izni(current_setting('test.kod'), '1.1.1.1');
    raise exception 'GEÇMEMELİYDİ';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

set role service_role;
do $$
declare k text := current_setting('test.kod'); r jsonb; m musteriler;
begin
  -- Saç ekimi: kategori parametresi olmadan eskisi gibi çalışır, rıza kaydı tutulur
  r := qr_basvuru(k, 'Saç Hasta', '05320000001', 'Saç ekimi', 'hemen', null, true, '1.1.1.1',
                  p_cinsiyet => 'erkek', p_derece => '5', p_sure => 4::smallint);
  assert r ->> 'durum' = 'alindi', r::text;
  select * into m from musteriler where id = (r ->> 'id')::uuid;
  assert m.kategori = 'sac' and m.sac_dokulme_derecesi = '5' and m.kategori_detay = '{}'::jsonb;
  assert (select count(*) from riza_kayitlari where musteri_id = m.id and tur = 'kvkk_aydinlatma') = 1;

  -- Saç dışı: sağlık verisi rızası ve 18 yaş beyanı zorunlu
  begin
    perform qr_basvuru(k, 'Burun Hasta', '05320000002', p_kvkk => true, p_ip => '2.2.2.2', p_kategori => 'burun');
    raise exception 'GEÇMEMELİYDİ';
  exception when others then assert sqlerrm like '%açık rıza%', sqlerrm;
  end;
  begin
    perform qr_basvuru(k, 'Yanlış Kat', '05320000002', p_kvkk => true, p_ip => '2.2.2.2', p_kategori => 'kalca');
    raise exception 'GEÇMEMELİYDİ';
  exception when others then assert sqlerrm like '%kategori%', sqlerrm;
  end;

  -- Burun: beyaz liste dışı alanlar atılır, saç alanları yok sayılır
  r := qr_basvuru(k, 'Burun Hasta', '05320000002', p_kvkk => true, p_ip => '2.2.2.2',
                  p_derece => '4', p_kategori => 'burun',
                  p_detay => '{"islem":"estetik","profil":"kalkik","nefes_sorunu":"evet","kotu":"<script>","profil2":"x","ai_gorsel":"evet"}',
                  p_rizalar => array['saglik_verisi', 'yas_18', 'ai_isleme', 'yurt_disi_aktarim', 'uydurma'],
                  p_riza_surumu => '2026-12', p_dil => 'de', p_saat_dilimi => 'Europe/Berlin');
  select * into m from musteriler where id = (r ->> 'id')::uuid;
  assert m.kategori = 'burun' and m.talep = 'Burun estetiği' and m.sac_dokulme_derecesi is null, row_to_json(m)::text;
  assert m.kategori_detay = '{"islem":"estetik","profil":"kalkik","nefes_sorunu":"evet","ai_gorsel":"evet"}'::jsonb, m.kategori_detay::text;
  assert m.saat_dilimi = 'Europe/Berlin' and m.dil = 'Almanca' and m.is_ortagi_id is not null and m.sorumlu_id is null and m.kaynak = 'berber';
  assert (select count(*) from riza_kayitlari where musteri_id = m.id) = 5, 'kvkk + 4 rıza';
  assert (select count(*) from riza_kayitlari where musteri_id = m.id and dil = 'tr' and metin_surumu = '2026-12') = 5, 'arayüz Almanca olsa da resmî rıza metni Türkçe';
  assert (select count(*) from satis_surecleri where musteri_id = m.id and hizmet = 'Burun estetiği') = 1, 'süreç açılmalı';
  assert (select metin from musteri_notlari where musteri_id = m.id) like '%Beğendiği burun profili: Hafif kalkık%';
  assert (select count(*) from bildirimler where icerik like '%(Burun estetiği)%') >= 1;

  -- AI rızası yoksa ai_gorsel bilgisi saklanmaz
  r := qr_basvuru(k, 'Göğüs Hasta', '05320000003', p_kvkk => true, p_ip => '3.3.3.3', p_kategori => 'gogus',
                  p_detay => '{"islem":"buyutme","sekil":"damla","boyut":"orta","ai_gorsel":"evet"}',
                  p_rizalar => array['saglik_verisi', 'yas_18'], p_dil => 'en');
  assert (select count(*) from riza_kayitlari where musteri_id = (r ->> 'id')::uuid and dil = 'en') = 3;
  assert (select kategori_detay from musteriler where id = (r ->> 'id')::uuid)
         = '{"islem":"buyutme","sekil":"damla","boyut":"orta"}'::jsonb;

  -- Obezite: VKİ hesaplanır, geçersiz boy atılır, hastalık listesi süzülür
  r := qr_basvuru(k, 'Obez Hasta', '05320000004', p_kvkk => true, p_ip => '4.4.4.4', p_kategori => 'obezite',
                  p_detay => '{"islem":"tup_mide","boy_cm":"175","kilo_kg":"130","hastaliklar":["diyabet","kanser","reflu"]}',
                  p_rizalar => array['saglik_verisi', 'yas_18'], p_dil => 'uz', p_saat_dilimi => 'kötü; drop');
  select * into m from musteriler where id = (r ->> 'id')::uuid;
  assert m.dil = 'Özbekçe', m.dil;
  assert (select count(*) from riza_kayitlari where musteri_id = m.id and dil = 'tr') = 3, 'arayüz Özbekçe olsa da resmî rıza metni Türkçe';
  assert (m.kategori_detay ->> 'vki')::numeric = 42.4, m.kategori_detay::text;
  assert m.kategori_detay -> 'hastaliklar' = '["diyabet","reflu"]'::jsonb, m.kategori_detay::text;
  assert m.saat_dilimi is null;

  -- Diş
  r := qr_basvuru(k, 'Diş Hasta', '05320000005', p_kvkk => true, p_ip => '5.5.5.5', p_kategori => 'dis',
                  p_detay => '{"tedavi":"zirkonyum","dis_sayisi":"10_ustu"}', p_rizalar => array['saglik_verisi', 'yas_18']);
  assert (select kategori from musteriler where id = (r ->> 'id')::uuid) = 'dis';

  -- AI izni: varsayılan kapalı
  assert ai_gorsel_izni(k, '1.1.1.1') = 'kapali';
end $$;
reset role;

-- Kategori kapatılınca başvuru alınmaz (saç ekimi her zaman açık)
update ayarlar set deger = jsonb_set(deger, '{kategoriler}', '["sac","burun"]') || '{"ai_gorsel":true,"ai_gunluk_sinir":4}'
 where anahtar = 'estetik';
set role service_role;
do $$
declare k text := current_setting('test.kod'); i int;
begin
  begin
    perform qr_basvuru(k, 'Diş İki', '05320000006', p_kvkk => true, p_ip => '6.6.6.6', p_kategori => 'dis',
                       p_rizalar => array['saglik_verisi', 'yas_18']);
    raise exception 'GEÇMEMELİYDİ';
  exception when others then assert sqlerrm like '%başvuru alınmıyor%', sqlerrm;
  end;
  -- AI: IP saatte 3, sistem günde 4
  assert ai_gorsel_izni('yanlis', '7.7.7.7') = 'gecersiz_kod';
  for i in 1..3 loop assert ai_gorsel_izni(k, '7.7.7.7') = 'tamam'; end loop;
  assert ai_gorsel_izni(k, '7.7.7.7') = 'cok_fazla';
  assert ai_gorsel_izni(k, '8.8.8.8') = 'tamam';
  assert ai_gorsel_izni(k, '9.9.9.9') = 'gunluk_sinir';
end $$;
reset role;

-- Rıza kayıtları: yönetici görür, satışçı yalnızca erişimi olduğu hastayı görür
select pg_temp.ol('00000000-0000-0000-0000-000000000001');
do $$ begin
  assert (select count(*) from riza_kayitlari) > 0, 'yönetici görmeli';
  perform musteri_kategori_kaydet((select id from musteriler where ad_soyad = 'Saç Hasta'), 'dis', '{"tedavi":"implant","x":"y"}');
  assert (select kategori_detay from musteriler where ad_soyad = 'Saç Hasta') = '{"tedavi":"implant"}'::jsonb;
end $$;
select pg_temp.ol('00000000-0000-0000-0000-000000000002');
do $$ begin
  assert (select count(*) from riza_kayitlari) = 0, 'havuzdaki adayın rızası satışçıya kapalı';
  begin
    insert into riza_kayitlari (musteri_id, tur, metin_surumu) values ((select id from musteriler limit 1), 'yas_18', 'x');
    raise exception 'GEÇMEMELİYDİ';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
\echo Estetik kategori testleri geçti
