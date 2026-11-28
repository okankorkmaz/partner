-- =====================================================================
-- YALNIZCA YEREL GELİŞTİRME / DEMO VERİSİ
-- `supabase db reset` ile yüklenir. Canlı (production) veritabanına
-- uygulanmamalıdır. Tüm demo hesaplarının şifresi: Demo12345!
-- =====================================================================

create or replace function pg_temp.demo_kullanici(p_id uuid, p_eposta text, p_ad text, p_rol text)
returns void language plpgsql as $$
begin
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                          raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                          confirmation_token, email_change, email_change_token_new, recovery_token)
  values ('00000000-0000-0000-0000-000000000000', p_id, 'authenticated', 'authenticated', p_eposta,
          crypt('Demo12345!', gen_salt('bf')), now(),
          jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email'), 'rol', p_rol, 'aktif', true),
          jsonb_build_object('ad_soyad', p_ad), now(), now(), '', '', '', '');
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), p_id, p_id::text,
          jsonb_build_object('sub', p_id::text, 'email', p_eposta, 'email_verified', true),
          'email', now(), now(), now());
end $$;

select pg_temp.demo_kullanici('11111111-0000-0000-0000-000000000001', 'yonetici@demo.local', 'Okan Korkmaz', 'ana_yonetici');
select pg_temp.demo_kullanici('11111111-0000-0000-0000-000000000002', 'satis@demo.local', 'Elif Demir', 'satis_yoneticisi');
select pg_temp.demo_kullanici('11111111-0000-0000-0000-000000000003', 'satis2@demo.local', 'Murat Aydın', 'satis_yoneticisi');
select pg_temp.demo_kullanici('11111111-0000-0000-0000-000000000004', 'berber@demo.local', 'Hakan Yıldız', 'berber');
select pg_temp.demo_kullanici('11111111-0000-0000-0000-000000000005', 'musteri@demo.local', 'Mehmet Yılmaz', 'musteri');

update public.profiller set kullanici_adi = split_part(e_posta, '@', 1);

-- İş ortakları
insert into public.is_ortaklari (id, kullanici_id, ad_soyad, isletme_adi, telefon, sehir, durum, created_at)
select gen_random_uuid(), case when i = 1 then '11111111-0000-0000-0000-000000000004'::uuid end,
       (array['Hakan Yıldız','Serkan Arslan','Emre Çelik','Burak Şahin','Onur Koç','Cem Öztürk','Kerem Aksoy','Tolga Erdem'])[i],
       (array['Hakan Kuaför','Arslan Erkek Kuaförü','Çelik Berber','Şahin Saç Tasarım','Koç Kuaför','Öztürk Berber','Aksoy Erkek Kuaförü','Erdem Saç Stüdyo'])[i],
       '0532 400 00 0' || i, (array['İstanbul','İstanbul','Ankara','İzmir','Bursa','Antalya','İstanbul','Ankara'])[i],
       case when i = 8 then 'beklemede'::berber_durumu else 'aktif' end,
       now() - (i * 25 || ' days')::interval
from generate_series(1, 8) i;

insert into public.komisyon_anlasmalari (is_ortagi_id, model, tutar, para_birimi, hak_edis_kosulu, odeme_periyodu)
select id, 'sabit', 5000, 'TRY', 'islem_tamamlandi', 'Aylık' from public.is_ortaklari;
update public.komisyon_anlasmalari set baslangic = current_date - 365;

-- Şubeler (her iş ortağına bir merkez, ilk ikisine ek şube)
insert into public.is_ortagi_subeleri (is_ortagi_id, ad, adres, sorumlu)
select id, 'Merkez', sehir, ad_soyad from public.is_ortaklari;
insert into public.is_ortagi_subeleri (is_ortagi_id, ad, adres, sorumlu)
select id, 'Moda Şubesi', 'Moda Cad., Kadıköy', 'Onur Bal' from public.is_ortaklari order by created_at limit 2;
update public.is_ortaklari set ilce = (array['Kadıköy','Beşiktaş','Çankaya','Karşıyaka','Nilüfer','Muratpaşa','Üsküdar','Keçiören'])[ortak_no],
       e_posta = 'isletme' || ortak_no || '@ornek.local', isletme_turu = 'Erkek berberi',
       sorumlu_id = '11111111-0000-0000-0000-000000000001';

-- Doktorlar
insert into public.doktorlar (ad_soyad) values ('Selin Arslan'), ('Can Yıldız');

-- Müşteriler (son 6 aya yayılmış)
with adlar as (
  select i,
    (array['Ahmet','Mehmet','Mustafa','Ali','Hüseyin','Hasan','İbrahim','Murat','Ömer','Yusuf','Burak','Emre','Fatih','Kemal','Serdar','Ayşe','Fatma','Zeynep','Can','Deniz'])[1 + (i % 20)] || ' ' ||
    (array['Yılmaz','Kaya','Demir','Şahin','Çelik','Yıldız','Yıldırım','Öztürk','Aydın','Özdemir','Arslan','Doğan','Kılıç','Aslan','Çetin','Kara','Koç','Kurt','Özkan','Şimşek'])[1 + ((i * 7) % 20)] as ad
  from generate_series(1, 64) i
)
insert into public.musteriler (ad_soyad, telefon, e_posta, sehir, talep, kaynak, is_ortagi_id, sorumlu_id,
                               sahiplenme_tarihi, form_tamamlandi, created_at)
select a.ad, '0533 ' || lpad((100 + i)::text, 3, '0') || ' ' || lpad((i * 37 % 100)::text, 2, '0') || ' ' || lpad((i * 13 % 100)::text, 2, '0'),
       null, (array['İstanbul','Ankara','İzmir','Bursa','Antalya'])[1 + i % 5], 'FUE saç ekimi',
       case when i % 3 = 0 then 'manuel'::musteri_kaynagi else 'berber' end,
       case when i % 3 = 0 then null else (select id from public.is_ortaklari order by created_at desc limit 1 offset (i % 7)) end,
       case when i > 56 then null when i % 2 = 0 then '11111111-0000-0000-0000-000000000002'::uuid else '11111111-0000-0000-0000-000000000003'::uuid end,
       case when i > 56 then null else now() - ((180 - i * 2.7) || ' days')::interval + interval '3 hours' end,
       i % 4 <> 0,
       now() - ((180 - i * 2.8) || ' days')::interval
from adlar a;

update public.musteriler set portal_kullanici_id = '11111111-0000-0000-0000-000000000005'
where id = (select id from public.musteriler where sorumlu_id is not null order by created_at desc limit 1);

-- Satış süreçleri ve aşamalar
insert into public.satis_surecleri (musteri_id, sorumlu_id, asama_id, kayip_nedeni, created_at)
select m.id, m.sorumlu_id,
       case when m.sorumlu_id is null then 1
            else (array[2,3,4,5,6,7,7,8,9,10,11,12,14,3,7,9])[1 + (row_number() over (order by m.created_at))::int % 16] end,
       'Fiyat nedeniyle vazgeçti',
       m.created_at
from public.musteriler m;
update public.satis_surecleri s set kayip_nedeni = null
from public.satis_asamalari a where a.id = s.asama_id and a.grup <> 'kayip';

-- Teklifler (teklif ve sonrası aşamalardaki müşteriler)
insert into public.teklifler (musteri_id, surec_id, paket, normal_fiyat, indirim, durum, olusturan_id, created_at)
select s.musteri_id, s.id, 'FUE ' || (3000 + (row_number() over ()) % 4 * 500) || ' greft', 160000, 10000,
       case when a.grup in ('satis', 'kapanis') then 'kabul'::teklif_durumu when a.grup = 'kayip' then 'ret' else 'sunuldu' end,
       s.sorumlu_id, s.created_at + interval '10 days'
from public.satis_surecleri s join public.satis_asamalari a on a.id = s.asama_id
where a.sira >= 7 and s.created_at + interval '10 days' < now();

-- Randevular
insert into public.randevular (musteri_id, surec_id, sorumlu_id, tur_id, baslangic, bitis, durum, olusturan_id)
select s.musteri_id, s.id, s.sorumlu_id, 1,
       date_trunc('hour', s.created_at) + interval '4 days' + interval '10 hours',
       date_trunc('hour', s.created_at) + interval '4 days' + interval '10 hours 30 minutes',
       case when s.created_at + interval '4 days' < now() then 'tamamlandi'::randevu_durumu else 'onaylandi' end,
       s.sorumlu_id
from public.satis_surecleri s where s.sorumlu_id is not null;

insert into public.randevular (musteri_id, sorumlu_id, tur_id, baslangic, bitis, durum, olusturan_id)
select m.id, m.sorumlu_id, (array[1,2,2])[1 + n % 3],
       date_trunc('day', now()) + ((n / 3) || ' days')::interval + ((10 + (n % 3) * 2) || ' hours')::interval + interval '30 minutes',
       date_trunc('day', now()) + ((n / 3) || ' days')::interval + ((10 + (n % 3) * 2) || ' hours')::interval + interval '60 minutes',
       case when n % 3 = 2 then 'talep_edildi'::randevu_durumu else 'onaylandi' end, m.sorumlu_id
from (select id, sorumlu_id, row_number() over (order by created_at desc) as n
      from public.musteriler where sorumlu_id is not null limit 6) m;

-- Ödeme planı ve tahsilatlar (kabul edilen teklifler)
insert into public.odeme_kalemleri (teklif_id, musteri_id, aciklama, tutar, vade, durum)
select t.id, t.musteri_id, 'Kapora', 50000, (t.created_at + interval '3 days')::date, 'odendi' from public.teklifler t where t.durum = 'kabul';
insert into public.odeme_kalemleri (teklif_id, musteri_id, aciklama, tutar, vade, durum)
select t.id, t.musteri_id, 'Kalan Bakiye', 100000, (t.created_at + interval '20 days')::date, 'bekliyor' from public.teklifler t where t.durum = 'kabul';
insert into public.tahsilatlar (musteri_id, odeme_kalemi_id, tutar, tarih, durum, olusturan_id)
select o.musteri_id, o.id, o.tutar, least(o.vade, current_date), 'onay_bekliyor', m.sorumlu_id
from public.odeme_kalemleri o join public.musteriler m on m.id = o.musteri_id where o.aciklama = 'Kapora';

-- Müşterilerin şubeleri
update public.musteriler m set sube_id = (select s.id from public.is_ortagi_subeleri s where s.is_ortagi_id = m.is_ortagi_id
                                         order by s.ad = 'Merkez' desc, s.created_at limit 1)
where m.is_ortagi_id is not null;

-- Komisyonlar satış onayında otomatik oluşur. Bir kısmını ödenmiş gösterelim.
insert into public.komisyon_odemeleri (is_ortagi_id, tarih, yontem, tutar, durum, kaydeden_id, onaylayan_id, onay_tarihi)
select k.is_ortagi_id, current_date - 27, 'Havale / EFT', sum(k.tutar), 'odendi',
       '11111111-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000001', now() - interval '27 days'
from public.komisyonlar k where k.durum = 'hak_edildi' group by k.is_ortagi_id;
update public.komisyonlar k set durum = 'odendi', odeme_id = o.id, odeme_tarihi = o.tarih
from public.komisyon_odemeleri o where o.is_ortagi_id = k.is_ortagi_id and k.durum = 'hak_edildi'
  and k.id in (select id from public.komisyonlar k2 where k2.is_ortagi_id = k.is_ortagi_id and k2.durum = 'hak_edildi'
               order by created_at limit 1);
delete from public.komisyon_odemeleri o where not exists (select 1 from public.komisyonlar where odeme_id = o.id);
update public.komisyon_odemeleri o set tutar = (select sum(tutar) from public.komisyonlar where odeme_id = o.id);

-- Randevu yer ve doktorları
update public.randevular r set yer = case t.ad when 'Ön Görüşme' then 'Görüşme Odası' when 'Doktor Muayenesi' then 'Muayene Odası 1' else 'Ameliyathane' end,
       doktor_id = case when t.ad <> 'Ön Görüşme' then (select id from public.doktorlar order by ad_soyad limit 1) end,
       cakisma_onayli = true
from public.randevu_turleri t where t.id = r.tur_id;

-- Görevler
insert into public.gorevler (baslik, sorumlu_id, oncelik, durum, son_tarih, musteri_id, olusturan_id)
select 'İlk arama: ' || m.ad_soyad, m.sorumlu_id, 'yuksek', 'yapilacak', now() + interval '1 day', m.id, m.sorumlu_id
from public.musteriler m where m.sorumlu_id is not null order by m.created_at desc limit 5;

-- Aktiviteler
insert into public.aktiviteler (musteri_id, kullanici_id, tur, aciklama, created_at)
select id, olusturan_id, 'musteri', 'Yeni müşteri kaydı: ' || ad_soyad, created_at from public.musteriler;
insert into public.aktiviteler (musteri_id, kullanici_id, tur, aciklama, created_at)
select musteri_id, olusturan_id, 'randevu', 'Randevu oluşturuldu: ' || (select ad_soyad from public.musteriler where id = musteri_id),
       least(now() - interval '3 hours', baslangic - interval '2 days')
from public.randevular;
insert into public.aktiviteler (musteri_id, kullanici_id, tur, aciklama, created_at)
select musteri_id, olusturan_id, 'teklif', 'Yeni teklif: ' || replace(to_char(son_fiyat, 'FM999G999'), ',', '.') || ' TL', created_at from public.teklifler;
insert into public.aktiviteler (musteri_id, kullanici_id, tur, aciklama, created_at)
select musteri_id, olusturan_id, 'tahsilat', 'Ödeme kaydı: ' || replace(to_char(tutar, 'FM999G999'), ',', '.') || ' TL', tarih + interval '15 hours' from public.tahsilatlar;

-- Bildirimler
insert into public.bildirimler (kullanici_id, baslik, icerik, baglanti)
select '11111111-0000-0000-0000-000000000001', b, 'Demo bildirimi', '/'
from unnest(array['Onay bekleyen tahsilat', 'Yeni müşteri adayı', 'Randevu talebi']) b;
