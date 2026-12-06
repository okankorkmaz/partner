-- Görev ve hatırlatma kuralları testleri.
\set ON_ERROR_STOP 1
\set QUIET 1

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000001', 'ana@test.local', '{"ad_soyad":"Ana Yönetici"}');
insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data) values
  ('00000000-0000-0000-0000-000000000002', 'satis1@test.local', '{"ad_soyad":"Satışçı Bir"}', '{"rol":"satis_yoneticisi","aktif":true}'),
  ('00000000-0000-0000-0000-000000000003', 'satis2@test.local', '{"ad_soyad":"Satışçı İki"}', '{"rol":"satis_yoneticisi","aktif":true}'),
  ('00000000-0000-0000-0000-000000000004', 'berber@test.local', '{"ad_soyad":"Berber Ali"}', '{"rol":"berber","aktif":true}');

create or replace function pg_temp.ol(uid text) returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claim.sub', uid, false);
  execute 'set role authenticated';
end $$;
grant execute on function pg_temp.ol(text) to public;

-- Müşteriler: biri Satışçı Bir'e, biri Satışçı İki'ye ait
select pg_temp.ol('00000000-0000-0000-0000-000000000001');
select musteri_olustur('Ayşe Kaya', '0532 111 22 33', p_sorumlu_id => '00000000-0000-0000-0000-000000000002');
select musteri_olustur('Mehmet Demir', '0533 222 33 44', p_sorumlu_id => '00000000-0000-0000-0000-000000000003');

-- Satışçı Bir: kendi müşterisine görev, başkasının müşterisine görev bağlayamaz
select pg_temp.ol('00000000-0000-0000-0000-000000000002');
do $$
declare v uuid; ana uuid; alt uuid;
begin
  insert into gorevler (baslik, sorumlu_id, musteri_id, son_tarih)
  values ('  Teklif dönüşünü ara ', auth.uid(), (select id from musteriler where ad_soyad = 'Ayşe Kaya'), now() + interval '2 hours')
  returning id into ana;
  assert (select baslik from gorevler where id = ana) = 'Teklif dönüşünü ara', 'başlık kırpılmalı';
  assert (select gorev_no from gorevler where id = ana) >= 1001, 'görev numarası verilmeli';
  assert (select count(*) from aktiviteler where tur = 'gorev') = 1, 'müşteri zaman çizelgesine yazılmalı';

  begin
    insert into gorevler (baslik, sorumlu_id, musteri_id) values ('x', auth.uid(), '00000000-0000-0000-0000-0000000000ff');
    raise exception 'GEÇMEMELİYDİ';
  exception when others then
    assert sqlerrm like '%yetkiniz yok%', sqlerrm;
  end;

  begin
    insert into gorevler (baslik, sorumlu_id) values ('Berbere görev', '00000000-0000-0000-0000-000000000004');
    raise exception 'GEÇMEMELİYDİ';
  exception when others then
    assert sqlerrm like '%aktif bir personele%', sqlerrm;
  end;

  -- Alt görev: sorumlu ve müşteri ana görevden gelir; iki seviye sınırı
  insert into gorevler (baslik, ust_gorev_id, sorumlu_id) values ('Fiyat listesini hazırla', ana, '00000000-0000-0000-0000-000000000003')
  returning id into alt;
  assert (select sorumlu_id from gorevler where id = alt) = auth.uid(), 'alt görev sorumlusu ana görevle aynı olmalı';
  assert (select musteri_id from gorevler where id = alt) = (select musteri_id from gorevler where id = ana), 'alt görev müşterisi';
  begin
    insert into gorevler (baslik, ust_gorev_id) values ('üçüncü seviye', alt);
    raise exception 'GEÇMEMELİYDİ';
  exception when others then
    assert sqlerrm like '%alt görevi olamaz%', sqlerrm;
  end;

  -- Açık alt görev varken normal kullanıcı ana görevi tamamlayamaz
  begin
    update gorevler set durum = 'tamamlandi' where id = ana;
    raise exception 'GEÇMEMELİYDİ';
  exception when others then
    assert sqlerrm like '%alt görevler tamamlanmadan%', sqlerrm;
  end;

  -- Beklemede için neden zorunlu; dönüşte neden temizlenir
  begin
    update gorevler set durum = 'beklemede' where id = ana;
    raise exception 'GEÇMEMELİYDİ';
  exception when others then
    assert sqlerrm like '%neden zorunludur%', sqlerrm;
  end;
  update gorevler set durum = 'beklemede', durum_gerekcesi = 'Müşteri tatilde' where id = ana;
  update gorevler set durum = 'devam_ediyor' where id = ana;
  assert (select durum_gerekcesi from gorevler where id = ana) is null, 'neden temizlenmeli';

  update gorevler set durum = 'tamamlandi' where id = alt;
  update gorevler set durum = 'tamamlandi' where id = ana;
  assert (select durum from gorevler where id = ana) = 'tamamlandi', 'alt görevler bitince tamamlanabilmeli';
  assert (select count(*) from aktiviteler where tur = 'gorev') = 2, 'tamamlanma zaman çizelgesine yazılmalı';
end $$;

-- Satışçı Bir, Satışçı İki'ye görev atar → bildirim; İki yalnızca kendine atananı görür
do $$ begin
  insert into gorevler (baslik, sorumlu_id, son_tarih, hatirlatma)
  values ('Evrakları kontrol et', '00000000-0000-0000-0000-000000000003', now() - interval '1 hour', now() - interval '5 minutes');
end $$;
select pg_temp.ol('00000000-0000-0000-0000-000000000003');
do $$
declare g uuid;
begin
  assert (select count(*) from bildirimler where baslik = 'Size yeni görev atandı') = 1, 'atama bildirimi';
  assert (select count(*) from gorev_listesi) = 1, 'satışçı yalnızca kendine atanan/oluşturduğu görevleri görmeli';
  select id into g from gorev_listesi;
  assert (select sorumlu_adi from gorev_listesi where id = g) = 'Satışçı İki', 'sorumlu adı';
  insert into gorev_yorumlari (gorev_id, yorum) values (g, 'Yarın bakacağım');
  begin
    insert into gorev_yorumlari (gorev_id, yorum) values (g, '   ');
    raise exception 'GEÇMEMELİYDİ';
  exception when others then
    assert sqlerrm like '%boş olamaz%', sqlerrm;
  end;
  -- Hatırlatma ve gecikme bir kez bildirilir
  assert gorev_hatirlatmalari_isle() = 2, 'hatırlatma + gecikme bildirimi';
  assert gorev_hatirlatmalari_isle() = 0, 'aynı hatırlatma iki kez gönderilmemeli';
  assert (select count(*) from bildirimler where baslik = 'Görev gecikti') = 1, 'gecikme bildirimi';
  -- Ertelenen görev için yeni yaklaşma uyarısı kurulur
  update gorevler set son_tarih = now() + interval '3 hours' where id = g;
  assert gorev_hatirlatmalari_isle() = 1, 'erteleme sonrası yaklaşma uyarısı';
  begin
    perform 1 from gorev_hatirlatmalari;
    raise exception 'GEÇMEMELİYDİ';
  exception when others then
    assert sqlerrm like '%permission denied%', sqlerrm;
  end;
end $$;

-- Yorum, görevi oluşturan Satışçı Bir'e bildirildi
select pg_temp.ol('00000000-0000-0000-0000-000000000002');
do $$ begin
  assert (select count(*) from bildirimler where baslik = 'Göreve yorum eklendi') = 1, 'yorum bildirimi';
end $$;

-- Berber görevleri hiç göremez ve hatırlatma çalıştıramaz
select pg_temp.ol('00000000-0000-0000-0000-000000000004');
do $$ begin
  assert (select count(*) from gorev_listesi) = 0, 'berber görev görmemeli';
  assert gorev_hatirlatmalari_isle() = 0, 'berber için işlem yok';
end $$;

-- Yönetici: açık alt görev varken ancak gerekçeyle tamamlar; değişiklik denetime yazılır
select pg_temp.ol('00000000-0000-0000-0000-000000000001');
do $$
declare ana uuid;
begin
  insert into gorevler (baslik, sorumlu_id) values ('Ana iş', '00000000-0000-0000-0000-000000000002') returning id into ana;
  insert into gorevler (baslik, ust_gorev_id) values ('Alt iş', ana);
  begin
    update gorevler set durum = 'tamamlandi' where id = ana;
    raise exception 'GEÇMEMELİYDİ';
  exception when others then
    assert sqlerrm like '%gerekçe%', sqlerrm;
  end;
  update gorevler set durum = 'tamamlandi', durum_gerekcesi = 'Müşteri işlemi iptal etti' where id = ana;
  -- Sorumlu değişikliği alt görevlere yayılır
  update gorevler set sorumlu_id = '00000000-0000-0000-0000-000000000003' where id = ana;
  assert (select sorumlu_id from gorevler where ust_gorev_id = ana) = '00000000-0000-0000-0000-000000000003', 'alt görevlere yayılmalı';
  assert (select count(*) from denetim_kayitlari where tablo = 'gorevler' and kayit_id = ana::text) >= 3, 'denetim kaydı';
end $$;
reset role;
\echo 'Görev testleri geçti.'
