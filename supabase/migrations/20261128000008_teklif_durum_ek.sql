-- Teklif: %15 üzeri indirim yönetici onayı bekler.
alter type public.teklif_durumu add value if not exists 'onay_bekliyor' after 'taslak';
