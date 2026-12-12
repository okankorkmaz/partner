-- =====================================================================
-- Lehçe (pl) arayüz dili: herkese açık formlar 'pl' dil kodunu kabul etsin
--  * qr_basvuru: p_dil 'pl' olabilir; saç dışı kategorilerde hastanın dili 'Lehçe' yazılır
--  * ortak_basvuru: p_dil 'pl' olabilir
-- Fonksiyonlar canlı tanımlarından okunup yalnızca dil listesi değiştirilerek yeniden
-- oluşturulur; imzalar ve diğer davranışlar aynı kalır. Tekrar çalıştırmak zararsızdır.
-- 021 sonrasında uygulanır.
-- =====================================================================

do $$
declare
  f record;
  d text;
  y text;
begin
  for f in
    select p.oid, p.proname
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prokind = 'f'
       and p.proname in ('qr_basvuru', 'ortak_basvuru')
  loop
    d := pg_get_functiondef(f.oid);
    y := replace(d, 'in (''tr'', ''en'', ''it'', ''fr'')', 'in (''tr'', ''en'', ''it'', ''fr'', ''pl'')');
    y := replace(y, 'when ''fr'' then ''Fransızca'' end', 'when ''fr'' then ''Fransızca'' when ''pl'' then ''Lehçe'' end');
    if y <> d then
      execute y;
    end if;
    if position('''pl''' in y) = 0 then
      raise exception '% fonksiyonunda dil listesi bulunamadı', f.proname;
    end if;
  end loop;
end $$;

notify pgrst, 'reload schema';
