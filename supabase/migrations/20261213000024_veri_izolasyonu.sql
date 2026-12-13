-- Veri izolasyonu (2026-12-13): yalnızca Ana Yönetici (süper admin) tüm verileri görür.
-- Yönetici dahil diğer personel yalnızca kendisine atanmış/sahiplendiği kayıtları görür
-- (satış yöneticisiyle aynı kapsam). Ayarlar, Kullanıcılar ve Yetkiler, Raporlar,
-- Partnerler ve Komisyonlar yalnızca Ana Yönetici'ye açıktır.
-- Ortak hasta adayı havuzu (sahibi olmayan, maskeli kayıtlar) personele açık kalır.

-- 1) Temel yetki fonksiyonları: tüm RLS kuralları ve RPC'ler bunları kullanır.
create or replace function public.yonetici_mi()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.aktif_rol() = 'ana_yonetici', false)
$$;

-- "Kendi kayıtlarıyla sınırlı personel": satış yöneticisi ve yönetici.
create or replace function public.satisci_mi()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.aktif_rol() in ('yonetici', 'satis_yoneticisi'), false)
$$;

create or replace function public.yoneticilere_bildir(p_baslik text, p_icerik text, p_baglanti text)
returns void language sql security definer set search_path = public as $$
  insert into public.bildirimler (kullanici_id, baslik, icerik, baglanti)
  select id, p_baslik, p_icerik, p_baglanti from public.profiller
  where aktif and rol = 'ana_yonetici'
$$;

-- 2) Personel birbirinin profilini görmez; yalnızca kendini ve Ana Yönetici'yi görür.
drop policy if exists profil_personel on public.profiller;
create policy profil_personel on public.profiller for select
  using (public.aktif_rol() in ('ana_yonetici', 'yonetici', 'satis_yoneticisi') and rol = 'ana_yonetici');

-- 3) Mevcut fonksiyonlarda hedefli metin değişiklikleri (yetkiler/ACL korunur).
create or replace function pg_temp.degistir(p_fn regproc, p_eski text, p_yeni text)
returns void language plpgsql as $$
declare
  d text := pg_get_functiondef(p_fn);
begin
  if strpos(d, p_eski) = 0 then
    if strpos(d, p_yeni) > 0 then return; end if; -- zaten uygulanmış
    raise exception 'Beklenen metin bulunamadı (%): %', p_fn, p_eski;
  end if;
  execute replace(d, p_eski, p_yeni);
end $$;
grant execute on function pg_temp.degistir(regproc, text, text) to public;

-- Atama/sorumlu seçimi ve havuz bildirimleri: yönetici de satış kapsamında.
select pg_temp.degistir('public.musteri_olustur', 'rol = ''satis_yoneticisi''', 'rol in (''yonetici'', ''satis_yoneticisi'')');
select pg_temp.degistir('public.musteri_ata', 'rol = ''satis_yoneticisi''', 'rol in (''yonetici'', ''satis_yoneticisi'')');
select pg_temp.degistir('public.qr_basvuru', 'rol = ''satis_yoneticisi''', 'rol in (''yonetici'', ''satis_yoneticisi'')');

-- Ana sayfa: kapsam dışı sayılar yalnızca Ana Yönetici'ye; satış tablosunda yöneticiler de yer alır.
select pg_temp.degistir('public.ana_sayfa_ozeti',
  '''donem_yeni_aday'', (select count(*) from public.musteriler where durum <> ''birlesik'' and created_at >= v_bas)',
  '''donem_yeni_aday'', (select count(*) from public.musteriler where durum <> ''birlesik'' and created_at >= v_bas and (v_yonetici or sorumlu_id is null or sorumlu_id = v_uid))');
select pg_temp.degistir('public.ana_sayfa_ozeti',
  '''aktif_is_ortagi'', (select count(*) from public.is_ortaklari where durum = ''aktif'')',
  '''aktif_is_ortagi'', (select count(*) from public.is_ortaklari where v_yonetici and durum = ''aktif'')');
select pg_temp.degistir('public.ana_sayfa_ozeti',
  '''donem_yeni_is_ortagi'', (select count(*) from public.is_ortaklari where created_at >= v_bas)',
  '''donem_yeni_is_ortagi'', (select count(*) from public.is_ortaklari where v_yonetici and created_at >= v_bas)');
select pg_temp.degistir('public.ana_sayfa_ozeti', 'p.aktif and p.rol = ''satis_yoneticisi''',
  'p.aktif and p.rol in (''yonetici'', ''satis_yoneticisi'')');

-- Raporlar yalnızca Ana Yönetici.
select pg_temp.degistir('public.rapor',
  'if public.aktif_rol() not in (''ana_yonetici'', ''yonetici'', ''satis_yoneticisi'') then',
  'if not public.ana_yonetici_mi() then');

-- Hasta rehberi: yalnızca kendi hastaları (Ana Yönetici tümü).
select pg_temp.degistir('public.musteri_rehberi',
  'and m.sorumlu_id is not null and m.durum = ''aktif''',
  'and m.sorumlu_id is not null and m.durum = ''aktif'' and (public.yonetici_mi() or m.sorumlu_id = auth.uid())');

-- Randevu çakışması: başkasının hastasının adı maskeli döner.
select pg_temp.degistir('public.randevu_cakismalari', 'r.randevu_no, m.ad_soyad,',
  'r.randevu_no, case when public.musteri_tam_erisim(m.id) then m.ad_soyad else public.ad_maskele(m.ad_soyad) end,');

-- Teklif kalan tutarı: yalnızca hastaya erişimi olan.
select pg_temp.degistir('public.teklif_kalan',
  'public.aktif_rol() in (''ana_yonetici'', ''yonetici'', ''satis_yoneticisi''))',
  'public.musteri_tam_erisim(t.musteri_id))');

-- Ekipte geciken görev bildirimi yalnızca Ana Yönetici'ye.
select pg_temp.degistir('public.gorev_hatirlatmalari_isle', 'p.rol in (''ana_yonetici'', ''yonetici'')', 'p.rol = ''ana_yonetici''');
