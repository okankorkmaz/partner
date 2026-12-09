-- =====================================================================
-- ÖRNEK (DUMMY) VERİ — canlı tanıtım verisi
-- ---------------------------------------------------------------------
-- * Önce 20261209000019_estetik_kategoriler.sql çalıştırılmış olmalı.
-- * Giriş yapılabilen hiçbir kullanıcı (şifre) OLUŞTURMAZ; hastalar mevcut
--   aktif personele dağıtılır.
-- * Her örnek kayıt işaretlidir:
--     hastalar ve iş ortakları : e-posta ...@ornek-veri.invalid
--     doktorlar                : adı "(Örnek)" ile biter
--   Hepsini silmek için: ornek_veri_sil.sql
-- * Tek bir işlem (transaction) olarak çalışır; hata olursa hiçbir şey yazılmaz.
-- * İkinci kez çalıştırılırsa durur (önce ornek_veri_sil.sql çalıştırın).
-- =====================================================================
do $$
declare
  v_personel uuid[];
  v_yonetici uuid;
  v_doktor uuid[];
  v_n int;
  v_ortak_say constant int := 80;
  v_hasta_say constant int := 640;
begin
  if not exists (select 1 from information_schema.columns
                  where table_schema = 'public' and table_name = 'musteriler' and column_name = 'kategori') then
    raise exception 'Önce 20261209000019_estetik_kategoriler.sql dosyasını çalıştırın.';
  end if;
  if exists (select 1 from public.musteriler where e_posta like '%@ornek-veri.invalid')
     or exists (select 1 from public.is_ortaklari where e_posta like '%@ornek-veri.invalid') then
    raise exception 'Örnek veri zaten yüklü. Yeniden yüklemek için önce ornek_veri_sil.sql dosyasını çalıştırın.';
  end if;

  select array_agg(id order by case rol when 'satis_yoneticisi' then 1 when 'yonetici' then 2 else 3 end, created_at)
    into v_personel
    from public.profiller where aktif and rol in ('satis_yoneticisi', 'yonetici', 'ana_yonetici');
  if v_personel is null then raise exception 'Aktif personel bulunamadı.'; end if;
  select id into v_yonetici from public.profiller where aktif and rol = 'ana_yonetici' order by created_at limit 1;
  v_yonetici := coalesce(v_yonetici, v_personel[1]);
  v_n := array_length(v_personel, 1);

  perform setseed(0.4242);

  -- ---------------------------------------------------------------- doktorlar
  insert into public.doktorlar (ad_soyad, unvan)
  values ('Selin Arslan (Örnek)', 'Op. Dr.'), ('Can Yıldız (Örnek)', 'Op. Dr.'),
         ('Ece Tunalı (Örnek)', 'Dt.'), ('Barış Öncel (Örnek)', 'Doç. Dr.');
  select array_agg(id order by ad_soyad) into v_doktor from public.doktorlar where ad_soyad like '%(Örnek)';

  -- ---------------------------------------------------------------- iş ortakları
  create temp table o_ortak on commit drop as
  select i,
         (array['TR','TR','TR','TR','TR','TR','TR','TR','TR','TR','TR','TR','DE','DE','GB','NL','IT','FR','AZ','GE'])[1 + (i * 7) % 20] as ulke
    from generate_series(1, v_ortak_say) i;

  insert into public.is_ortaklari (ad_soyad, isletme_adi, isletme_turu, telefon, e_posta, ulke, sehir, ilce,
                                   durum, durum_gerekcesi, notlar, sorumlu_id, created_at)
  select ad, isletme, tur, '+90 599 ' || lpad((100 + i)::text, 3, '0') || ' ' || lpad((i * 37 % 100)::text, 2, '0') || ' ' || lpad((i * 53 % 100)::text, 2, '0'),
         'ortak' || i || '@ornek-veri.invalid', ulke, sehir, ilce,
         case when i % 23 = 0 then 'askiya_alindi'::public.berber_durumu when i % 11 = 0 then 'beklemede' else 'aktif' end,
         case when i % 23 = 0 then 'Örnek: sözleşme yenileniyor' when i % 11 = 0 then 'Örnek: evrak bekleniyor' end,
         'Örnek (dummy) kayıt', v_personel[1 + i % v_n],
         now() - ((400 - i * 4) || ' days')::interval
    from (
      select o.i, o.ulke,
             case when o.ulke = 'TR' then
               (array['Hakan','Serkan','Emre','Burak','Onur','Cem','Kerem','Tolga','Volkan','Sinan','Gökhan','Erkan','Selin','Derya','Gizem','Seda'])[1 + o.i % 16] || ' ' ||
               (array['Yıldız','Arslan','Çelik','Şahin','Koç','Öztürk','Aksoy','Erdem','Polat','Güneş','Bulut','Kalkan','Tekin','Uçar'])[1 + (o.i * 5) % 14]
             else
               (array['Lukas','Thomas','James','Oliver','Daan','Marco','Luca','Julien','Elvin','Giorgi'])[1 + (o.i * 3) % 10] || ' ' ||
               (array['Müller','Schmidt','Smith','Brown','de Vries','Rossi','Bianchi','Martin','Aliyev','Beridze'])[1 + o.i % 10]
             end as ad,
             (array['Erkek berberi','Erkek berberi','Erkek berberi','Kuaför','Güzellik salonu','Spor salonu','Diş kliniği danışmanı','Diyetisyen','Eczane','Seyahat acentesi'])[1 + o.i % 10] as tur,
             (array['Usta','Stil','Atölye','Salon','Stüdyo','Merkez','Point','Club'])[1 + o.i % 8] || ' ' ||
               (array['Kuaför','Berber','Güzellik','Sağlık','Fit','Gülüş','Form','Bakım'])[1 + (o.i * 3) % 8] || ' ' || o.i as isletme,
             case o.ulke
               when 'TR' then (array['İstanbul','İstanbul','İstanbul','Ankara','İzmir','Bursa','Antalya','Adana','Konya','Gaziantep','Kayseri','Trabzon'])[1 + o.i % 12]
               when 'DE' then (array['Berlin','Köln','Hamburg','München'])[1 + o.i % 4]
               when 'GB' then 'London' when 'NL' then 'Amsterdam' when 'IT' then 'Milano'
               when 'FR' then 'Paris' when 'AZ' then 'Bakü' else 'Tiflis' end as sehir,
             case when o.ulke = 'TR' then (array['Merkez','Kadıköy','Beşiktaş','Çankaya','Karşıyaka','Nilüfer','Muratpaşa','Üsküdar','Şişli','Bornova'])[1 + (o.i * 7) % 10] end as ilce
        from o_ortak o
    ) x;

  insert into public.komisyon_anlasmalari (is_ortagi_id, model, tutar, yuzde, para_birimi, hak_edis_kosulu, odeme_periyodu, baslangic)
  select id,
         case when ulke <> 'TR' then 'sabit'::public.komisyon_modeli when ortak_no % 4 = 0 then 'yuzde' else 'sabit' end,
         case when ulke <> 'TR' then 150 + (ortak_no % 3) * 50 when ortak_no % 4 = 0 then null else 3000 + (ortak_no % 5) * 1000 end,
         case when ulke = 'TR' and ortak_no % 4 = 0 then 5 + ortak_no % 6 end,
         case when ulke <> 'TR' then 'EUR'::public.para_birimi else 'TRY' end,
         'islem_tamamlandi', (array['Aylık','Aylık','İki haftalık','Her işlem sonrası'])[1 + ortak_no % 4],
         (created_at at time zone 'Europe/Istanbul')::date
    from public.is_ortaklari where e_posta like '%@ornek-veri.invalid';

  insert into public.is_ortagi_subeleri (is_ortagi_id, ad, adres, sorumlu)
  select id, 'Merkez', concat_ws(', ', ilce, sehir), ad_soyad
    from public.is_ortaklari where e_posta like '%@ornek-veri.invalid';
  insert into public.is_ortagi_subeleri (is_ortagi_id, ad, adres, sorumlu)
  select id, '2. Şube', sehir, ad_soyad
    from public.is_ortaklari where e_posta like '%@ornek-veri.invalid' and ortak_no % 6 = 0;

  -- ---------------------------------------------------------------- hastalar
  create temp table o_hasta on commit drop as
  select i, r1, r2, r3, r4,
         case when r1 < 0.40 then 'sac' when r1 < 0.58 then 'burun' when r1 < 0.72 then 'gogus'
              when r1 < 0.90 then 'dis' else 'obezite' end as kategori,
         case when r2 < 0.74 then 'TR' else (array['DE','DE','GB','NL','IT','FR','AZ','US','SA','RU'])[1 + floor(r3 * 10)::int] end as ulke,
         -- son 12 aya yayılmış, yakın aylarda daha yoğun
         now() - make_interval(days => floor(365 * power(r4, 1.4))::int, hours => (i * 7) % 24, mins => (i * 13) % 60) as olusma
    from (select i, random() r1, random() r2, random() r3, random() r4 from generate_series(1, v_hasta_say) i) x;

  alter table o_hasta add column cinsiyet text, add column ad text, add column kaynak public.musteri_kaynagi,
    add column ortak uuid, add column sorumlu uuid, add column detay jsonb, add column talep text,
    add column hedef smallint, add column id uuid;

  update o_hasta set cinsiyet = case kategori when 'gogus' then 'kadin' when 'sac' then case when i % 6 = 0 then 'kadin' else 'erkek' end
                                              else case when i % 3 = 0 then 'erkek' else 'kadin' end end;
  update o_hasta set ad = case
      when ulke = 'TR' and cinsiyet = 'erkek' then
        (array['Ahmet','Mehmet','Mustafa','Ali','Hüseyin','Hasan','İbrahim','Murat','Ömer','Yusuf','Burak','Emre','Fatih','Kemal','Serdar','Can','Deniz','Barış','Onur','Kaan','Arda','Efe'])[1 + i % 22]
      when ulke = 'TR' then
        (array['Ayşe','Fatma','Zeynep','Elif','Merve','Büşra','Esra','Selin','Derya','Gamze','Ebru','İrem','Ceren','Melis','Sena','Aslı','Pınar','Damla'])[1 + i % 18]
      when ulke in ('DE','NL') then case when cinsiyet = 'erkek' then (array['Lukas','Jonas','Felix','Max','Daan','Sem'])[1 + i % 6] else (array['Anna','Lena','Sophie','Emma','Mila','Julia'])[1 + i % 6] end
      when ulke in ('GB','US') then case when cinsiyet = 'erkek' then (array['James','Oliver','Jack','Harry','Noah'])[1 + i % 5] else (array['Olivia','Amelia','Isla','Emily','Grace'])[1 + i % 5] end
      when ulke = 'IT' then case when cinsiyet = 'erkek' then (array['Marco','Luca','Matteo'])[1 + i % 3] else (array['Giulia','Chiara','Sofia'])[1 + i % 3] end
      when ulke = 'FR' then case when cinsiyet = 'erkek' then (array['Julien','Hugo','Louis'])[1 + i % 3] else (array['Camille','Léa','Chloé'])[1 + i % 3] end
      when ulke = 'AZ' then case when cinsiyet = 'erkek' then (array['Elvin','Rauf','Orxan'])[1 + i % 3] else (array['Aysel','Leyla','Nərmin'])[1 + i % 3] end
      when ulke = 'SA' then case when cinsiyet = 'erkek' then (array['Abdullah','Faisal','Khalid'])[1 + i % 3] else (array['Noura','Sara','Reem'])[1 + i % 3] end
      else case when cinsiyet = 'erkek' then (array['Dmitri','Ivan','Alexei'])[1 + i % 3] else (array['Anastasia','Olga','Daria'])[1 + i % 3] end
    end || ' ' || case
      when ulke = 'TR' then (array['Yılmaz','Kaya','Demir','Şahin','Çelik','Yıldız','Yıldırım','Öztürk','Aydın','Özdemir','Arslan','Doğan','Kılıç','Aslan','Çetin','Kara','Koç','Kurt','Özkan','Şimşek','Erdoğan','Acar','Bozkurt','Güler','Avcı'])[1 + (i * 7) % 25]
      when ulke = 'DE' then (array['Müller','Schmidt','Schneider','Fischer','Weber','Wagner'])[1 + (i * 5) % 6]
      when ulke = 'NL' then (array['de Jong','Jansen','Bakker','Visser'])[1 + (i * 5) % 4]
      when ulke in ('GB','US') then (array['Smith','Jones','Taylor','Brown','Wilson','Evans'])[1 + (i * 5) % 6]
      when ulke = 'IT' then (array['Rossi','Russo','Ferrari','Esposito'])[1 + (i * 5) % 4]
      when ulke = 'FR' then (array['Martin','Bernard','Dubois','Moreau'])[1 + (i * 5) % 4]
      when ulke = 'AZ' then (array['Məmmədov','Əliyev','Həsənov','Quliyev'])[1 + (i * 5) % 4]
      when ulke = 'SA' then (array['Al-Harbi','Al-Qahtani','Al-Otaibi'])[1 + (i * 5) % 3]
      else (array['Ivanov','Smirnov','Petrova','Volkova'])[1 + (i * 5) % 4] end;

  -- kaynak: %62 iş ortağı (QR), kalanı diğer kanallar
  update o_hasta set kaynak = case when r3 < 0.62 then 'berber'::public.musteri_kaynagi
                                   else (array['form','manuel','telefon','tavsiye','etkinlik','form','telefon'])[1 + i % 7]::public.musteri_kaynagi end;
  update o_hasta h set ortak = (select o.id from public.is_ortaklari o
                                  where o.e_posta = 'ortak' || (1 + ((h.i * 13) + case when h.ulke <> 'TR' then 0 else 0 end) % v_ortak_say) || '@ornek-veri.invalid')
   where kaynak = 'berber';

  -- yeni gelenlerin bir kısmı aday havuzunda (sorumlusuz)
  update o_hasta set sorumlu = case when olusma > now() - interval '21 days' and i % 3 <> 0 then null
                                    else v_personel[1 + (i * 11) % v_n] end;

  update o_hasta set detay = case kategori
      when 'burun' then jsonb_build_object(
        'islem', (array['estetik','estetik','fonksiyonel','ikisi','revizyon'])[1 + i % 5],
        'profil', (array['duz','kalkik','klasik','dogal_kavisli','ince_uc','kisa'])[1 + (i * 3) % 6],
        'nefes_sorunu', (i % 3 = 0), 'onceki_ameliyat', (i % 9 = 0))
      when 'gogus' then jsonb_build_object(
        'islem', (array['buyutme','buyutme','diklestirme','kucultme','buyutme_diklestirme'])[1 + i % 5],
        'sekil', (array['yuvarlak','damla'])[1 + i % 2],
        'boyut', (array['dogal','orta','dolgun'])[1 + (i * 7) % 3],
        'onceki_ameliyat', (i % 11 = 0))
      when 'dis' then jsonb_build_object(
        'tedavi', (array['gulus_tasarimi','zirkonyum','zirkonyum','lamina','implant','implant','beyazlatma','ortodonti','genel','bilmiyorum'])[1 + i % 10],
        'dis_sayisi', (array['1_3','4_9','10_ustu','tam_agiz','bilmiyorum'])[1 + (i * 3) % 5])
      when 'obezite' then jsonb_build_object(
        'islem', (array['tup_mide','tup_mide','bypass','balon','bilmiyorum'])[1 + i % 5],
        'boy_cm', 155 + (i * 7) % 35, 'kilo_kg', 95 + (i * 13) % 70,
        'onceki_ameliyat', (i % 13 = 0),
        'hastaliklar', case i % 5 when 0 then '["yok"]'::jsonb when 1 then '["diyabet","hipertansiyon"]'
                                  when 2 then '["uyku_apnesi"]' when 3 then '["reflu","eklem"]' else '["diyabet"]' end)
      else '{}'::jsonb end;
  update o_hasta set detay = public.kategori_detay_suz(kategori, detay);

  update o_hasta set talep = case kategori
      when 'sac' then (array['FUE saç ekimi','DHI saç ekimi','Safir FUE saç ekimi','Sakal ekimi','Kaş ekimi'])[1 + i % 5]
      else public.kategori_adi(kategori) end;

  -- hedef aşama: kayıt yaşına göre gerçekçi dağılım
  update o_hasta set hedef = case
      when sorumlu is null then 1
      when olusma > now() - interval '5 days' then (array[2,2,3,5])[1 + i % 4]
      when olusma > now() - interval '20 days' then (array[2,3,4,5,5,5,14])[1 + i % 7]
      when olusma > now() - interval '45 days' then (array[3,4,5,5,6,7,7,8,13,14])[1 + i % 10]
      else (array[4,6,7,8,9,10,11,11,12,12,12,13,14,14,7,9])[1 + i % 16] end;

  insert into public.musteriler (ad_soyad, telefon, e_posta, sehir, ulke, dil, saat_dilimi, cinsiyet, talep, aciklama,
                                 kaynak, is_ortagi_id, sorumlu_id, sahiplenme_tarihi, form_tamamlandi, qr_basvurusu,
                                 kvkk_onay_tarihi, kategori, kategori_detay, sac_dokulme_derecesi, dokulme_suresi_yil,
                                 islem_zamani, tercih_edilen_teknik, tercih_edilen_iletisim, dusunulen_tarih, created_at)
  select h.ad,
         case h.ulke when 'TR' then '0599 ' when 'DE' then '+49 1599 ' when 'GB' then '+44 7999 ' when 'NL' then '+31 6999 '
                     when 'IT' then '+39 399 ' when 'FR' then '+33 699 ' when 'AZ' then '+994 59 ' when 'US' then '+1 555 '
                     when 'SA' then '+966 59 ' else '+7 999 ' end
           || lpad((h.i * 7919 % 1000)::text, 3, '0') || ' ' || lpad(h.i::text, 4, '0'),
         'hasta' || h.i || '@ornek-veri.invalid',
         case h.ulke when 'TR' then (array['İstanbul','İstanbul','İstanbul','Ankara','İzmir','Bursa','Antalya','Adana','Konya','Kocaeli','Mersin','Eskişehir'])[1 + h.i % 12]
                     when 'DE' then (array['Berlin','Köln','Hamburg','München','Frankfurt'])[1 + h.i % 5]
                     when 'GB' then 'London' when 'NL' then (array['Amsterdam','Rotterdam'])[1 + h.i % 2]
                     when 'IT' then (array['Milano','Roma'])[1 + h.i % 2] when 'FR' then (array['Paris','Lyon'])[1 + h.i % 2]
                     when 'AZ' then 'Bakü' when 'US' then (array['New York','Chicago'])[1 + h.i % 2]
                     when 'SA' then 'Riyad' else 'Moskova' end,
         h.ulke,
         case h.ulke when 'TR' then 'Türkçe' when 'DE' then 'Almanca' when 'IT' then 'İtalyanca' when 'FR' then 'Fransızca'
                     when 'AZ' then 'Azerbaycan Türkçesi' when 'SA' then 'Arapça' when 'RU' then 'Rusça' else 'İngilizce' end,
         case h.ulke when 'TR' then 'Europe/Istanbul' when 'DE' then 'Europe/Berlin' when 'GB' then 'Europe/London'
                     when 'NL' then 'Europe/Amsterdam' when 'IT' then 'Europe/Rome' when 'FR' then 'Europe/Paris'
                     when 'AZ' then 'Asia/Baku' when 'US' then 'America/New_York' when 'SA' then 'Asia/Riyadh'
                     else 'Europe/Moscow' end,
         h.cinsiyet, h.talep, 'Örnek (dummy) kayıt',
         h.kaynak, h.ortak, h.sorumlu,
         case when h.sorumlu is not null then h.olusma + interval '3 hours' end,
         h.i % 5 <> 0,
         h.kaynak = 'berber',
         case when h.kaynak = 'berber' then h.olusma end,
         h.kategori, h.detay,
         case when h.kategori = 'sac' then (case when h.cinsiyet = 'kadin' then 1 + h.i % 3 else 2 + h.i % 6 end)::text end,
         case when h.kategori = 'sac' then (array[0,2,4,7,12])[1 + h.i % 5] end,
         (array['hemen','uc_ay','uc_ay','on_iki_ay','bilgi'])[1 + (h.i * 3) % 5],
         case when h.kategori = 'sac' then (array['fue','dhi','safir_fue','karar_verilmedi'])[1 + h.i % 4] end,
         (array['WhatsApp','Telefon','E-posta'])[1 + h.i % 3],
         case when h.i % 4 = 0 then ((h.olusma + interval '60 days') at time zone 'Europe/Istanbul')::date end,
         h.olusma
    from o_hasta h;

  update o_hasta h set id = m.id from public.musteriler m where m.e_posta = 'hasta' || h.i || '@ornek-veri.invalid';

  update public.musteriler m set sube_id = (select s.id from public.is_ortagi_subeleri s where s.is_ortagi_id = m.is_ortagi_id
                                             order by s.ad = 'Merkez' desc limit 1)
   where m.e_posta like '%@ornek-veri.invalid' and m.is_ortagi_id is not null;

  -- QR başvurularında açık rıza kayıtları
  insert into public.riza_kayitlari (musteri_id, tur, metin_surumu, dil, onay_tarihi)
  select h.id, t, '2026-12-v1', case h.ulke when 'TR' then 'tr' when 'IT' then 'it' when 'FR' then 'fr' else 'en' end, h.olusma
    from o_hasta h
   cross join lateral unnest(case when h.kategori = 'sac' then array['kvkk_aydinlatma']
                                  when h.ulke = 'TR' then array['kvkk_aydinlatma','saglik_verisi','yas_18']
                                  else array['kvkk_aydinlatma','saglik_verisi','yurt_disi_aktarim','yas_18'] end) t
   where h.kaynak = 'berber';

  -- ---------------------------------------------------------------- satış süreçleri
  insert into public.satis_surecleri (musteri_id, sorumlu_id, asama_id, kayip_nedeni, hizmet, created_at)
  select h.id, h.sorumlu,
         (select id from public.satis_asamalari
           where sira = case when h.hedef in (13, 14) then h.hedef else least(h.hedef, 7) end),
         case when h.hedef = 13 then (array['Hasta vazgeçti','Sağlık nedeniyle ertelendi','Başka şehirde tedavi oldu'])[1 + h.i % 3]
              when h.hedef = 14 then (array['Fiyat nedeniyle vazgeçti','Başka kliniği tercih etti','Ulaşılamadı','Tarih uymadı'])[1 + h.i % 4] end,
         h.talep, h.olusma
    from o_hasta h;

  -- teklifler (teklif aşamasına gelenler + kaybedilenlerin bir kısmı)
  insert into public.teklifler (musteri_id, surec_id, paket, normal_fiyat, indirim, para_birimi, doviz_kuru, kapora,
                                durum, gecerlilik, olusturan_id, created_at)
  select h.id, s.id, p.paket,
         case when h.ulke = 'TR' then p.fiyat else round(p.fiyat / 45 / 50) * 50 end,
         case when h.ulke = 'TR' then (h.i % 4) * 5000 else (h.i % 4) * 100 end,
         case when h.ulke = 'TR' then 'TRY'::public.para_birimi else 'EUR' end,
         case when h.ulke = 'TR' then 1 else 45 end,
         case when h.ulke = 'TR' then round(p.fiyat * 0.15 / 1000) * 1000 else round(p.fiyat / 45 * 0.15 / 50) * 50 end,
         case when h.hedef >= 9 and h.hedef <= 12 then 'kabul'::public.teklif_durumu when h.hedef in (13, 14) then 'ret' else 'sunuldu' end,
         ((h.olusma + interval '40 days') at time zone 'Europe/Istanbul')::date,
         h.sorumlu, h.olusma + interval '10 days'
    from o_hasta h
    join public.satis_surecleri s on s.musteri_id = h.id
   cross join lateral (select case h.kategori
       when 'sac' then (array['FUE 3000 greft','FUE 3500 greft','DHI 3000 greft','Safir FUE 4000 greft'])[1 + h.i % 4]
       when 'burun' then (array['Açık rinoplasti','Kapalı rinoplasti','Septorinoplasti','Revizyon rinoplasti'])[1 + h.i % 4]
       when 'gogus' then (array['Meme büyütme (silikon)','Meme dikleştirme','Meme küçültme','Dikleştirme + protez'])[1 + h.i % 4]
       when 'dis' then (array['Gülüş tasarımı (20 zirkonyum)','Lamina 10 diş','İmplant (4 adet)','All-on-4','Ofis beyazlatma'])[1 + h.i % 5]
       else (array['Tüp mide','Gastrik bypass','Mide balonu'])[1 + h.i % 3] end as paket,
     case h.kategori when 'sac' then 120000 + (h.i % 5) * 15000 when 'burun' then 180000 + (h.i % 4) * 20000
       when 'gogus' then 200000 + (h.i % 4) * 25000 when 'dis' then 90000 + (h.i % 6) * 30000
       else 220000 + (h.i % 3) * 40000 end as fiyat) p
   where (h.hedef between 7 and 12 or (h.hedef in (13, 14) and h.i % 2 = 0))
     and h.olusma + interval '10 days' < now();

  -- hedef aşamaya ilerlet (komisyonlar tetikleyiciyle oluşur)
  update public.satis_surecleri s set asama_id = (select id from public.satis_asamalari where sira = h.hedef)
    from o_hasta h
   where s.musteri_id = h.id and h.hedef between 8 and 12;

  -- aşama geçmişini gerçekçi tarihlerle yeniden yaz (raporlar bu tarihleri kullanır)
  delete from public.asama_gecmisi g using public.satis_surecleri s, o_hasta h
   where g.surec_id = s.id and s.musteri_id = h.id;
  insert into public.asama_gecmisi (surec_id, onceki_asama_id, yeni_asama_id, degistiren_id, aciklama, created_at)
  select s.id,
         (select id from public.satis_asamalari where sira = y.yol[y.j - 1]),
         (select id from public.satis_asamalari where sira = y.yol[y.j]),
         h.sorumlu, case when y.yol[y.j] in (13, 14) then s.kayip_nedeni end,
         h.olusma + (y.aralik * (y.j - 1) / greatest(array_length(y.yol, 1) - 1, 1))
    from o_hasta h join public.satis_surecleri s on s.musteri_id = h.id
   cross join lateral (
     select p.yol, j,
            least(now() - h.olusma - interval '1 hour', make_interval(days => 3 * array_length(p.yol, 1) + h.i % 9)) as aralik
       from (select case when h.hedef <= 12 then array(select generate_series(1, h.hedef))::int[]
                         when h.hedef = 13 then array[1,2,3,4,13]
                         else array[1,2,3,4,5,6,7,14] end as yol) p
      cross join generate_series(1, array_length(p.yol, 1)) j
   ) y;

  -- komisyon tarihlerini aşama tarihlerine çek
  update public.komisyonlar k
     set created_at = (select g.created_at from public.asama_gecmisi g join public.satis_asamalari a on a.id = g.yeni_asama_id
                        where g.surec_id = k.surec_id and a.sira = 9),
         hak_edis_tarihi = case when k.hak_edis_tarihi is not null then
                             (select g.created_at from public.asama_gecmisi g join public.satis_asamalari a on a.id = g.yeni_asama_id
                               where g.surec_id = k.surec_id and a.sira = 11) end
   where k.musteri_id in (select id from o_hasta);

  -- ---------------------------------------------------------------- randevular
  -- geçmiş ön görüşmeler (aşama 6 ve sonrası)
  insert into public.randevular (musteri_id, surec_id, sorumlu_id, tur_id, baslangic, bitis, durum, sonuc, yer, doktor_id,
                                 cakisma_onayli, olusturan_id, created_at)
  select h.id, s.id, h.sorumlu, 2,
         date_trunc('hour', h.olusma) + interval '4 days' + ((h.i % 6) || ' hours')::interval,
         date_trunc('hour', h.olusma) + interval '4 days' + ((h.i % 6) || ' hours')::interval + interval '45 minutes',
         'tamamlandi', 'teklif_asamasi',
         case when h.i % 4 = 0 then 'Görüntülü' else 'Muayene Odası ' || (1 + h.i % 2) end,
         v_doktor[1 + h.i % array_length(v_doktor, 1)], true, h.sorumlu, h.olusma + interval '1 day'
    from o_hasta h join public.satis_surecleri s on s.musteri_id = h.id
   where h.hedef between 6 and 12 or (h.hedef in (13, 14) and h.i % 2 = 0);

  -- operasyon randevuları (aşama 10–12)
  insert into public.randevular (musteri_id, surec_id, sorumlu_id, tur_id, baslangic, bitis, durum, yer, doktor_id,
                                 cakisma_onayli, olusturan_id, created_at)
  select h.id, s.id, h.sorumlu, case when h.kategori = 'sac' then 3 else 2 end,
         t.bas, t.bas + interval '4 hours',
         case when t.bas < now() then 'tamamlandi'::public.randevu_durumu else 'onaylandi' end,
         'Ameliyathane', v_doktor[1 + h.i % array_length(v_doktor, 1)], true, h.sorumlu, h.olusma + interval '12 days'
    from o_hasta h join public.satis_surecleri s on s.musteri_id = h.id
   cross join lateral (select least(date_trunc('day', h.olusma) + interval '25 days' + interval '9 hours',
                                    date_trunc('day', now()) + ((1 + h.i % 20) || ' days')::interval + interval '9 hours') as bas) t
   where h.hedef between 10 and 12;

  -- yaklaşan randevular (aşama 5: randevu planlandı) — takvimi doldurur
  insert into public.randevular (musteri_id, surec_id, sorumlu_id, tur_id, baslangic, bitis, durum, yer, doktor_id,
                                 cakisma_onayli, olusturan_id, created_at)
  select h.id, s.id, h.sorumlu, (array[1,2,2])[1 + h.i % 3],
         date_trunc('day', now()) + ((1 + h.i % 18) || ' days')::interval + ((9 + h.i % 8) || ' hours')::interval,
         date_trunc('day', now()) + ((1 + h.i % 18) || ' days')::interval + ((9 + h.i % 8) || ' hours')::interval + interval '30 minutes',
         case when h.i % 4 = 0 then 'talep_edildi'::public.randevu_durumu else 'onaylandi' end,
         case when h.i % 3 = 0 then 'Görüntülü' else 'Görüşme Odası' end,
         case when h.i % 3 <> 0 then v_doktor[1 + h.i % array_length(v_doktor, 1)] end,
         true, h.sorumlu, now() - interval '1 day'
    from o_hasta h join public.satis_surecleri s on s.musteri_id = h.id
   where h.hedef = 5;

  -- ---------------------------------------------------------------- ödemeler
  insert into public.odeme_kalemleri (teklif_id, musteri_id, aciklama, tutar, para_birimi, vade, durum)
  select t.id, t.musteri_id, 'Kapora', t.kapora, t.para_birimi, (t.created_at + interval '3 days')::date, 'odendi'
    from public.teklifler t join o_hasta h on h.id = t.musteri_id where t.durum = 'kabul';
  insert into public.odeme_kalemleri (teklif_id, musteri_id, aciklama, tutar, para_birimi, vade, durum)
  select t.id, t.musteri_id, 'Kalan Bakiye', t.son_fiyat - t.kapora, t.para_birimi, (t.created_at + interval '20 days')::date,
         case when h.hedef >= 11 then 'odendi'::public.odeme_durumu
              when t.created_at + interval '20 days' < now() then 'gecikti' else 'bekliyor' end
    from public.teklifler t join o_hasta h on h.id = t.musteri_id where t.durum = 'kabul';

  insert into public.tahsilatlar (musteri_id, teklif_id, odeme_kalemi_id, tutar, para_birimi, doviz_kuru, tarih, yontem, tur,
                                  durum, olusturan_id, onaylayan_id, onay_tarihi, aciklama, created_at)
  select o.musteri_id, o.teklif_id, o.id, o.tutar, o.para_birimi, case when o.para_birimi = 'TRY' then 1 else 45 end,
         least(o.vade, current_date),
         (array['Havale / EFT','Kredi kartı (fiziki POS)','Nakit'])[1 + h.i % 3],
         case when o.aciklama = 'Kapora' then 'Kapora' else 'Kalan ödeme' end,
         case when o.vade > current_date - 7 then 'onay_bekliyor'::public.tahsilat_durumu else 'onaylandi' end,
         h.sorumlu,
         case when o.vade <= current_date - 7 then v_yonetici end,
         case when o.vade <= current_date - 7 then o.vade + interval '1 day' end,
         'Örnek tahsilat', least(o.vade::timestamptz + interval '14 hours', now())
    from public.odeme_kalemleri o join o_hasta h on h.id = o.musteri_id
   where o.durum = 'odendi';

  -- ---------------------------------------------------------------- komisyon ödemeleri
  -- 75 günden eski hak edilmiş komisyonlar ödenmiş görünsün
  insert into public.komisyon_odemeleri (is_ortagi_id, tarih, yontem, tutar, para_birimi, durum, kaydeden_id, onaylayan_id, onay_tarihi, aciklama)
  select k.is_ortagi_id, current_date - 15, 'Havale / EFT', sum(k.tutar), k.para_birimi, 'odendi',
         v_yonetici, v_yonetici, now() - interval '15 days', 'Örnek ödeme'
    from public.komisyonlar k join o_hasta h on h.id = k.musteri_id
   where k.durum = 'hak_edildi' and h.olusma < now() - interval '75 days'
   group by k.is_ortagi_id, k.para_birimi;
  update public.komisyonlar k set durum = 'odendi', odeme_id = o.id, odeme_tarihi = o.tarih
    from public.komisyon_odemeleri o, o_hasta h
   where o.aciklama = 'Örnek ödeme' and o.is_ortagi_id = k.is_ortagi_id and o.para_birimi = k.para_birimi
     and h.id = k.musteri_id and k.durum = 'hak_edildi' and h.olusma < now() - interval '75 days';

  -- ---------------------------------------------------------------- görüşmeler, notlar, görevler
  insert into public.gorusmeler (musteri_id, surec_id, kullanici_id, tarih, sure_dakika, sonuc, tur, notlar)
  select h.id, s.id, h.sorumlu,
         least(h.olusma + ((n * 2) || ' days')::interval + interval '5 hours', now() - interval '1 hour'),
         3 + (h.i * n) % 25,
         case when n = 1 and h.i % 5 = 0 then 'ulasilamadi'::public.gorusme_sonucu
              when h.hedef in (13, 14) and n = 3 then 'olumsuz' when h.hedef <= 4 then 'cevap_bekleniyor' else 'basarili' end,
         (array['Telefon','Telefon','Görüntülü','Yüz yüze'])[1 + (h.i + n) % 4],
         (array['Fotoğraflar istendi.','Fiyat ve süreç hakkında bilgi verildi.','Doktor ön değerlendirmesi paylaşıldı.',
                'Uygun tarih soruldu, geri dönüş bekleniyor.','Konaklama ve transfer detayları anlatıldı.'])[1 + (h.i + n) % 5]
    from o_hasta h join public.satis_surecleri s on s.musteri_id = h.id
   cross join generate_series(1, 3) n
   where h.sorumlu is not null and n <= 1 + h.hedef / 5;

  insert into public.musteri_notlari (musteri_id, kullanici_id, metin, created_at)
  select h.id, h.sorumlu,
         (array['Hafta sonu aranmak istiyor.','Eşiyle birlikte gelecek.','Daha önce başka klinikle görüşmüş.',
                'Kan tahlili sonuçlarını gönderecek.','Bütçesini netleştirecek, 1 hafta sonra aranacak.','Tercüman desteği isteniyor.'])[1 + h.i % 6],
         h.olusma + interval '1 day'
    from o_hasta h where h.sorumlu is not null and h.i % 3 = 0;

  insert into public.gorevler (baslik, sorumlu_id, oncelik, durum, durum_gerekcesi, son_tarih, musteri_id, surec_id, olusturan_id, created_at)
  select (array['İlk arama: ','Fotoğrafları iste: ','Teklifi hatırlat: ','Kapora takibi: ','Operasyon sonrası kontrol: '])[g] || h.ad,
         h.sorumlu,
         (array['yuksek','normal','normal','yuksek','dusuk'])[g]::public.gorev_onceligi,
         case when h.i % 5 = 0 then 'tamamlandi'::public.gorev_durumu when h.i % 7 = 0 then 'devam_ediyor'
              when h.i % 29 = 0 then 'beklemede' else 'yapilacak' end,
         case when h.i % 29 = 0 and h.i % 5 <> 0 and h.i % 7 <> 0 then 'Hasta dönüş yapacak' end,
         date_trunc('hour', now()) + (((h.i % 14) - 3) || ' days')::interval + interval '2 hours',
         h.id, s.id, h.sorumlu, now() - interval '2 days'
    from o_hasta h join public.satis_surecleri s on s.musteri_id = h.id
   cross join lateral (select case when h.hedef <= 3 then 1 when h.hedef <= 6 then 2 when h.hedef = 7 then 3
                                   when h.hedef = 8 then 4 when h.hedef = 11 then 5 end as g) gg
   where h.sorumlu is not null and gg.g is not null and s.acik;

  -- ---------------------------------------------------------------- etkinlik akışı
  insert into public.aktiviteler (musteri_id, kullanici_id, tur, aciklama, created_at)
  select h.id, null, 'musteri',
         case when h.kaynak = 'berber' then 'QR başvurusu (' || public.kategori_adi(h.kategori) || '): ' || h.ad
              else 'Yeni hasta kaydı: ' || h.ad end, h.olusma
    from o_hasta h;
  insert into public.aktiviteler (musteri_id, kullanici_id, tur, aciklama, created_at)
  select musteri_id, olusturan_id, 'teklif',
         'Yeni teklif: ' || replace(to_char(son_fiyat, 'FM999G999'), ',', '.') || ' ' || para_birimi, created_at
    from public.teklifler where musteri_id in (select id from o_hasta);

  -- Bu işlemde tetikleyicilerin ürettiği bildirimleri temizle (personele bildirim yağmasın)
  delete from public.bildirimler where created_at = now();

  raise notice 'Örnek veri yüklendi: % iş ortağı, % hasta.', v_ortak_say, v_hasta_say;
end $$;
