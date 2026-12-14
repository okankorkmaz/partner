-- Rapor, oturumu geçerli kalsa bile aktif bir personel rolü bulunmayan kullanıcıyı reddeder.
-- SECURITY INVOKER kullanımı ve mevcut RLS kuralları korunur.
do $$
declare
  tanim text := pg_get_functiondef('public.rapor(text,date,date)'::regprocedure);
  onceki text := 'if public.aktif_rol() not in (''ana_yonetici'', ''yonetici'', ''satis_yoneticisi'') or (p_tur in (''ortak'', ''komisyon'') and not public.ana_yonetici_mi()) then';
  sonraki text := 'if not coalesce(public.aktif_rol() in (''ana_yonetici'', ''yonetici'', ''satis_yoneticisi''), false) or (coalesce(p_tur in (''ortak'', ''komisyon''), false) and not public.ana_yonetici_mi()) then';
  yetki_hatasi text := 'raise exception ''Raporları görüntüleme yetkiniz yok.'';';
  yetki_hatasi_kodu text := 'raise exception ''Raporları görüntüleme yetkiniz yok.'' using errcode = ''42501'';';
begin
  if strpos(tanim, sonraki) > 0 and strpos(tanim, yetki_hatasi_kodu) > 0 then return; end if;
  if strpos(tanim, onceki) = 0 or strpos(tanim, yetki_hatasi) = 0 then
    raise exception 'Rapor yetki kontrolü beklenen biçimde değil.';
  end if;
  execute replace(replace(tanim, onceki, sonraki), yetki_hatasi, yetki_hatasi_kodu);
end $$;
