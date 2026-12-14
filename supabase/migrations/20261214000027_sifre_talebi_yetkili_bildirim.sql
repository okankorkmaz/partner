-- Şifre yenileme taleplerini yalnızca Kullanıcılar ekranını yönetebilen Ana Yönetici alır.
do $$
declare
  tanim text := pg_get_functiondef('public.sifre_talebi_olustur(text)'::regprocedure);
  onceki text := 'where aktif and rol in (''ana_yonetici'', ''yonetici'')'
    || chr(10) || '    and (v_profil.rol <> ''ana_yonetici'' or rol = ''ana_yonetici'')';
  sonraki text := 'where aktif and rol = ''ana_yonetici''';
begin
  if strpos(tanim, sonraki) > 0 then return; end if;
  -- Canlıdaki daha önce uygulanmış fonksiyon CRLF satır sonları kullanabilir.
  if strpos(tanim, onceki) = 0 then
    onceki := replace(onceki, chr(10), chr(13) || chr(10));
  end if;
  if strpos(tanim, onceki) = 0 then
    raise exception 'Şifre talebi bildirim filtresi beklenen biçimde değil.';
  end if;
  execute replace(tanim, onceki, sonraki);
end $$;
