-- Raporlar herkese açık, ama her kullanıcı yalnızca kendi verisiyle (2026-12-13).
-- rapor() security invoker çalışır: RLS sayesinde personel yalnızca kendi hastalarını,
-- süreçlerini, randevularını, görevlerini ve tahsilatlarını sayar. Ana Yönetici tümünü görür.
-- İş ortağı ve komisyon raporları tüm kliniğe ait olduğundan yalnızca Ana Yönetici'ye açıktır.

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

select pg_temp.degistir('public.rapor',
  'if not public.ana_yonetici_mi() then',
  'if public.aktif_rol() not in (''ana_yonetici'', ''yonetici'', ''satis_yoneticisi'') or (p_tur in (''ortak'', ''komisyon'') and not public.ana_yonetici_mi()) then');

-- Satış performansı kişi tablosunda yöneticiler de yer alır (RLS ile personel yalnızca kendini görür).
select pg_temp.degistir('public.rapor',
  'from public.profiller p where p.aktif and p.rol = ''satis_yoneticisi'') z)',
  'from public.profiller p where p.aktif and p.rol in (''yonetici'', ''satis_yoneticisi'')) z)');
