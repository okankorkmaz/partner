-- =====================================================================
-- Özbekçe (uz) arayüz dili: herkese açık formlar 'uz' dil kodunu kabul etsin
--  * QR başvurusu: hastanın dili 'Özbekçe' yazılır (saç dışı kategoriler); resmî rıza metni
--    Özbekçe arayüzde de Türkçe gösterildiği için rıza kaydına 'tr' yazılır (Almancadaki gibi)
--  * partner başvurusu ve partner üyeliği: dil 'uz' olarak saklanır
-- Fonksiyonlar canlı tanımlarından okunup yalnızca dil listesi değiştirilerek yeniden oluşturulur;
-- imzalar, yetkiler ve iş kuralları aynı kalır. Tekrar çalıştırmak zararsızdır. 031 sonrasında uygulanır.
-- =====================================================================
do $$
declare
  f record;
  d text;
  y text;
  n integer := 0;
  eski_liste constant text := 'in (''tr'', ''en'', ''it'', ''fr'', ''pl'', ''de'')';
  yeni_liste constant text := 'in (''tr'', ''en'', ''it'', ''fr'', ''pl'', ''de'', ''uz'')';
  eski_ad constant text := 'when ''de'' then ''Almanca'' end';
  yeni_ad constant text := 'when ''de'' then ''Almanca'' when ''uz'' then ''Özbekçe'' end';
  eski_riza constant text := 'case when v_dil = ''de'' then ''tr'' else v_dil end';
  yeni_riza constant text := 'case when v_dil in (''de'', ''uz'') then ''tr'' else v_dil end';
begin
  for f in
    select p.oid, p.proname
      from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
     where ns.nspname = 'public' and p.prokind = 'f'
       and p.proname in ('qr_basvuru_ic', 'ortak_basvuru_ic', 'ortak_kayit_ic')
     order by p.proname
  loop
    n := n + 1;
    d := pg_get_functiondef(f.oid);
    y := replace(d, eski_liste, yeni_liste);
    if f.proname = 'qr_basvuru_ic' then
      y := replace(replace(y, eski_ad, yeni_ad), eski_riza, yeni_riza);
    end if;
    if position(yeni_liste in y) = 0
       or (f.proname = 'qr_basvuru_ic' and (position(yeni_ad in y) = 0 or position(yeni_riza in y) = 0)) then
      raise exception 'Beklenen dil tanımı bulunamadı: %', f.proname;
    end if;
    if y <> d then execute y; end if;
  end loop;
  if n <> 3 then raise exception 'Üç başvuru fonksiyonu bekleniyor, bulunan: %. Önce 029 ve 031 uygulanmalı.', n; end if;
end $$;

notify pgrst, 'reload schema';
