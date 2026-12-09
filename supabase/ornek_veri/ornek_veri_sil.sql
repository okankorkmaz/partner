-- =====================================================================
-- ÖRNEK (DUMMY) VERİYİ SİL
-- Yalnızca ornek_veri_yukle.sql ile eklenen kayıtları siler:
--   e-postası ...@ornek-veri.invalid olan hastalar ve iş ortakları,
--   bunlara bağlı süreç, teklif, randevu, ödeme, komisyon, görev, not kayıtları
--   ve adı "(Örnek)" ile biten doktorlar.
-- Gerçek hasta ve iş ortaklarına dokunmaz. Tek işlem olarak çalışır.
-- =====================================================================
do $$
declare
  v_hasta int;
  v_ortak int;
begin
  create temp table s_hasta on commit drop as
    select id from public.musteriler where e_posta like '%@ornek-veri.invalid';
  create temp table s_ortak on commit drop as
    select id from public.is_ortaklari where e_posta like '%@ornek-veri.invalid';
  select count(*) into v_hasta from s_hasta;
  select count(*) into v_ortak from s_ortak;

  if exists (select 1 from public.musteriler m where m.is_ortagi_id in (select id from s_ortak)
                and m.id not in (select id from s_hasta)) then
    raise exception 'Örnek iş ortaklarına bağlı gerçek hasta var; önce bu hastaların iş ortağını değiştirin.';
  end if;

  perform set_config('crm.sistem', '1', true);
  delete from public.komisyonlar where musteri_id in (select id from s_hasta) or is_ortagi_id in (select id from s_ortak);
  delete from public.komisyon_odemeleri where is_ortagi_id in (select id from s_ortak);
  delete from public.tahsilatlar where musteri_id in (select id from s_hasta);
  delete from public.odeme_kalemleri where musteri_id in (select id from s_hasta);
  delete from public.gorevler where musteri_id in (select id from s_hasta);
  delete from public.randevular where musteri_id in (select id from s_hasta);
  delete from public.teklifler where musteri_id in (select id from s_hasta);
  delete from public.gorusmeler where musteri_id in (select id from s_hasta);
  delete from public.satis_surecleri where musteri_id in (select id from s_hasta);
  update public.musteriler set birlesen_ana_id = null where birlesen_ana_id in (select id from s_hasta);
  delete from public.musteriler where id in (select id from s_hasta);
  delete from public.komisyon_anlasmalari where is_ortagi_id in (select id from s_ortak);
  delete from public.davetler where is_ortagi_id in (select id from s_ortak);
  delete from public.is_ortaklari where id in (select id from s_ortak);
  delete from public.doktorlar d where d.ad_soyad like '%(Örnek)'
     and not exists (select 1 from public.randevular r where r.doktor_id = d.id);
  delete from public.bildirimler where created_at = now();
  raise notice 'Silindi: % örnek hasta, % örnek iş ortağı.', v_hasta, v_ortak;
end $$;
