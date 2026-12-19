-- 030 rls_hizi: çok klinik geçişinden sonra yavaşlayan sayfaları hızlandırır.
-- Sorun: /komisyonlar (komisyon_listesi) 8 sn'lik sorgu sınırına takılıp "yüklenemedi" hatası verdi;
-- satış panosu ~4,5 sn sürüyordu. Sebep: RLS kurallarındaki yardımcı fonksiyonlar
-- (yonetici_mi, aktif_klinik vb.) her satır için ayrı ayrı çalışıyordu.
-- Davranış değişmez: kim neyi görüyorsa aynen görür (canlıda satır satır karşılaştırıldı).

create index if not exists asama_gecmisi_surec on public.asama_gecmisi (surec_id);
create index if not exists teklifler_surec on public.teklifler (surec_id);
create index if not exists gorusmeler_musteri on public.gorusmeler (musteri_id);

-- Tek sorgu: iç içe security definer çağrıları (yonetici_mi, aktif_klinik) satır başına pahalı.
create or replace function public.musteri_tam_erisim(p_musteri uuid)
returns boolean language sql stable security definer set search_path = public as $f$
  select case when p_musteri is null then public.yonetici_mi()
  else exists (
    select 1
      from public.profiller p
      join public.musteriler m on m.id = p_musteri and m.klinik_id = p.klinik_id
     where p.id = auth.uid() and p.aktif
       and (p.rol = 'ana_yonetici' or (m.sorumlu_id = p.id and p.rol in ('yonetici', 'satis_yoneticisi'))))
  end
$f$;

-- RLS kurallarında argümansız yardımcıları "(select f())" yap: satır başına değil sorgu başına bir kez çalışır.
do $$
declare
  r record;
  desen constant text := '(?<!SELECT )\m(yonetici_mi|satisci_mi|aktif_rol|benim_is_ortagi_id|platform_yoneticisi_mi)\(\)';
  yeni_q text; yeni_c text; komut text;
begin
  for r in
    select pol.polname, c.relname,
           pg_get_expr(pol.polqual, pol.polrelid) q,
           pg_get_expr(pol.polwithcheck, pol.polrelid) c
      from pg_policy pol join pg_class c on c.oid = pol.polrelid
     where c.relnamespace = 'public'::regnamespace
  loop
    yeni_q := regexp_replace(r.q, desen, '( SELECT \1())', 'g');
    yeni_c := regexp_replace(r.c, desen, '( SELECT \1())', 'g');
    if yeni_q is distinct from r.q or yeni_c is distinct from r.c then
      komut := format('alter policy %I on public.%I', r.polname, r.relname);
      if yeni_q is distinct from r.q then komut := komut || format(' using (%s)', yeni_q); end if;
      if yeni_c is distinct from r.c then komut := komut || format(' with check (%s)', yeni_c); end if;
      execute komut;
    end if;
  end loop;
end $$;

analyze public.asama_gecmisi;
analyze public.teklifler;
analyze public.gorusmeler;
