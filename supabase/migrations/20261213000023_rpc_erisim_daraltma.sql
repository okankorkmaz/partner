-- =====================================================================
-- Güvenlik: oturum açmış her kullanıcının doğrudan /rest/v1/rpc ile çağırabildiği
-- yardımcı fonksiyonlarda yetki kontrolü
--  * gecerli_anlasma: bir iş ortağının komisyon anlaşmasını yalnızca yönetim/satış
--    rolleri veya o iş ortağının kendisi görebilir (önceden herhangi bir berber,
--    başka bir iş ortağının kimliğini bilirse anlaşma tutarını okuyabiliyordu).
--  * teklif_kalan: teklifin kalan tutarını yalnızca yönetim/satış rolleri görebilir.
--  * ayar_sayi: yalnızca diğer veritabanı fonksiyonlarının içinden kullanılır;
--    istemciden çağrılması kapatılır.
-- auth.uid() boşsa (sunucu anahtarı, zamanlanmış işler) davranış değişmez.
-- İmzalar aynı kalır; tekrar çalıştırmak zararsızdır. 022 sonrasında uygulanır.
-- =====================================================================

create or replace function public.gecerli_anlasma(p_ortak uuid, p_tarih date default current_date)
returns public.komisyon_anlasmalari
language sql stable security definer
set search_path = public
as $$
  select a.* from public.komisyon_anlasmalari a
   where a.is_ortagi_id = p_ortak and a.baslangic <= p_tarih and (a.bitis is null or a.bitis >= p_tarih)
     and (auth.uid() is null
          or public.aktif_rol() in ('ana_yonetici', 'yonetici', 'satis_yoneticisi')
          or p_ortak = public.benim_is_ortagi_id())
   order by a.baslangic desc, a.created_at desc limit 1
$$;

create or replace function public.teklif_kalan(p_teklif uuid)
returns numeric
language sql stable security definer
set search_path = public
as $$
  select t.son_fiyat - coalesce((select sum(x.tutar) from public.tahsilatlar x
                                  where x.teklif_id = t.id and x.durum in ('onaylandi', 'onay_bekliyor')), 0)
  from public.teklifler t
  where t.id = p_teklif
    and (auth.uid() is null or public.aktif_rol() in ('ana_yonetici', 'yonetici', 'satis_yoneticisi'))
$$;

revoke execute on function public.ayar_sayi(text, text, numeric) from public, anon, authenticated;
revoke execute on function public.gecerli_anlasma(uuid, date) from public, anon;
grant execute on function public.gecerli_anlasma(uuid, date) to authenticated, service_role;
revoke execute on function public.teklif_kalan(uuid) from public, anon;
grant execute on function public.teklif_kalan(uuid) to authenticated, service_role;
grant execute on function public.ayar_sayi(text, text, numeric) to service_role;

notify pgrst, 'reload schema';
