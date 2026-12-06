-- Arayüz "müşteri" yerine "hasta" der (PR 22). Veritabanı fonksiyonlarının kullanıcıya
-- dönen hata ve bildirim metinleri de aynı dile getirilir.
-- Yalnızca metinler değişir: tablo, sütun ve fonksiyon adları (musteriler, musteri_id…) aynı kalır.
-- Saklanan sabit değerler ('Müşteri gelmedi' iptal nedeni, etiketler.kullanim 'Müşteri') ve
-- onları kullanan rapor() fonksiyonu bilerek değiştirilmez.
-- Fonksiyonlar canlı tanımlarından okunup yalnızca metinleri değiştirilerek yeniden oluşturulur;
-- tekrar çalıştırmak zararsızdır.

do $$
declare
  f record;
  d text;
begin
  for f in
    select p.oid
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prokind = 'f'
       and p.proname in ('gorev_kontrol', 'musteri_ata', 'musteri_koruma', 'musteri_olustur',
                         'musteri_sahiplen', 'qr_basvuru', 'surec_acma_kontrol',
                         'tahsilat_kaydet', 'teklif_kaydet')
  loop
    d := pg_get_functiondef(f.oid);
    d := replace(d, 'Müşteriniz', 'Hastanız');
    d := replace(d, 'Müşteriyi', 'Hastayı');
    d := replace(d, 'Müşterinin', 'Hastanın');
    d := replace(d, 'müşteriye', 'hastaya');
    d := replace(d, 'Müşteri', 'Hasta');
    d := replace(d, 'müşteri', 'hasta');
    execute d;
  end loop;
end $$;

-- Kontrol: aşağıdaki sorgu boş dönmelidir.
-- select proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
--  where n.nspname = 'public' and prokind = 'f' and proname <> 'rapor'
--    and pg_get_functiondef(p.oid) ~ '''[^'']*[Mm]üşteri';
