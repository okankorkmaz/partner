-- Almanca arayüz dili: QR ve partner başvurularında dilin kaybolmasını önler.
-- Fonksiyon imzalarını, yetkileri ve mevcut iş kurallarını değiştirmez.
do $$
declare
  f record;
  d text;
  y text;
  n integer := 0;
  eski_liste constant text := 'in (''tr'', ''en'', ''it'', ''fr'', ''pl'')';
  yeni_liste constant text := 'in (''tr'', ''en'', ''it'', ''fr'', ''pl'', ''de'')';
  eski_ad constant text := 'when ''pl'' then ''Lehçe'' end';
  yeni_ad constant text := 'when ''pl'' then ''Lehçe'' when ''de'' then ''Almanca'' end';
  eski_riza constant text := 'select v_yeni.id, t, v_surum, v_dil, v_ip';
  -- Almanca arayüzde resmî metin Türkçe gösterilir; rıza kaydında metnin dili saklanır.
  yeni_riza constant text := 'select v_yeni.id, t, v_surum, case when v_dil = ''de'' then ''tr'' else v_dil end, v_ip';
begin
  for f in
    select p.oid, p.proname
      from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
     where ns.nspname = 'public' and p.prokind = 'f' and p.proname in ('qr_basvuru', 'ortak_basvuru')
     order by p.proname
  loop
    n := n + 1;
    d := pg_get_functiondef(f.oid);
    y := replace(d, eski_liste, yeni_liste);
    if f.proname = 'qr_basvuru' then
      y := replace(replace(y, eski_ad, yeni_ad), eski_riza, yeni_riza);
    end if;
    if position(yeni_liste in y) = 0
       or (f.proname = 'qr_basvuru' and (position(yeni_ad in y) = 0 or position(yeni_riza in y) = 0)) then
      raise exception 'Beklenen dil tanımı bulunamadı: %', f.proname;
    end if;
    if y <> d then execute y; end if;
  end loop;
  if n <> 2 then raise exception 'İki başvuru fonksiyonu bekleniyor, bulunan: %', n; end if;
end $$;
