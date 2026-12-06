-- =====================================================================
-- İş ortağına ülke alanı
--  * is_ortaklari.ulke: ISO 3166-1 alfa-2 kodu (TR, DE, GB…), varsayılan TR.
--    Mevcut kayıtlar Türkiye olur. Ad arayüzde dile göre gösterilir.
--  * is_ortagi_olustur: yeni p_ulke parametresi (varsayılan TR).
--  * is_ortagi_listesi görünümü: ulke sütunu (en sona eklenir).
-- =====================================================================

alter table public.is_ortaklari
  add column if not exists ulke text not null default 'TR';

alter table public.is_ortaklari drop constraint if exists is_ortaklari_ulke_kodu;
alter table public.is_ortaklari
  add constraint is_ortaklari_ulke_kodu check (ulke ~ '^[A-Z]{2}$');

-- Eski imza kaldırılır; yeni imza p_ulke ile sonda.
drop function if exists public.is_ortagi_olustur(text, text, text, text, text, text, text, numeric, numeric, date, text, text);

create or replace function public.is_ortagi_olustur(
  p_isletme text, p_yetkili text, p_telefon text, p_e_posta text default null,
  p_sehir text default null, p_ilce text default null,
  p_model text default 'sabit', p_tutar numeric default null, p_yuzde numeric default null,
  p_baslangic date default current_date, p_kosul text default 'islem_tamamlandi', p_aciklama text default null,
  p_ulke text default 'TR'
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
  v_no integer;
  v_mevcut record;
  v_ulke text := upper(coalesce(nullif(trim(p_ulke), ''), 'TR'));
begin
  if not public.yonetici_mi() then
    raise exception 'İş ortağı kaydı yalnızca yöneticiler tarafından oluşturulabilir.';
  end if;
  if coalesce(trim(p_isletme), '') = '' or coalesce(trim(p_yetkili), '') = '' then
    raise exception 'İşletme adı ve yetkili kişi zorunludur.';
  end if;
  if v_ulke !~ '^[A-Z]{2}$' then
    raise exception 'Geçerli bir ülke seçin.';
  end if;
  if public.telefon_normallestir(p_telefon) is null then
    raise exception 'Geçerli bir telefon girin.';
  end if;
  select id, ortak_no, coalesce(isletme_adi, ad_soyad) ad into v_mevcut from public.is_ortaklari
   where telefon_norm = public.telefon_normallestir(p_telefon) limit 1;
  if found then
    return jsonb_build_object('durum', 'mukerrer', 'id', v_mevcut.id, 'ortak_no', v_mevcut.ortak_no, 'ad', v_mevcut.ad);
  end if;

  insert into public.is_ortaklari (ad_soyad, isletme_adi, telefon, e_posta, ulke, sehir, ilce, durum, sorumlu_id)
  values (trim(p_yetkili), trim(p_isletme), trim(p_telefon), nullif(lower(trim(p_e_posta)), ''),
          v_ulke, nullif(trim(p_sehir), ''), nullif(trim(p_ilce), ''), 'aktif', auth.uid())
  returning id, ortak_no into v_id, v_no;

  insert into public.is_ortagi_subeleri (is_ortagi_id, ad, adres, sorumlu)
  values (v_id, 'Merkez', concat_ws(' / ', nullif(trim(p_ilce), ''), nullif(trim(p_sehir), '')), trim(p_yetkili));

  perform public.komisyon_anlasmasi_olustur(v_id, p_model, p_tutar, p_yuzde,
    greatest(coalesce(p_baslangic, current_date), (now() at time zone 'Europe/Istanbul')::date), p_kosul, p_aciklama);

  return jsonb_build_object('durum', 'olusturuldu', 'id', v_id, 'ortak_no', v_no);
end $$;

revoke execute on function public.is_ortagi_olustur(text, text, text, text, text, text, text, numeric, numeric, date, text, text, text) from public, anon;
grant execute on function public.is_ortagi_olustur(text, text, text, text, text, text, text, numeric, numeric, date, text, text, text) to authenticated, service_role;

-- Görünüm: mevcut sütunlar aynı sırada, ulke en sonda.
create or replace view public.is_ortagi_listesi with (security_invoker = true) as
select o.id, o.ortak_no, o.ad_soyad, o.isletme_adi, coalesce(o.isletme_adi, o.ad_soyad) as ad,
       o.telefon, o.telefon_norm, o.e_posta, o.sehir, o.ilce, o.adres, o.isletme_turu, o.vergi_no,
       o.durum::text as durum,
       case when o.durum in ('aktif', 'davet_bekliyor') then 'aktif'
            when o.durum in ('askiya_alindi', 'beklemede') then 'askida' else 'pasif' end as durum_grubu,
       o.durum_gerekcesi, o.kullanici_id, o.sorumlu_id, p.ad_soyad as sorumlu_adi,
       (select count(*) from public.is_ortagi_subeleri s where s.is_ortagi_id = o.id and s.aktif) as sube_sayisi,
       (select count(*) from public.musteriler m where m.is_ortagi_id = o.id and m.durum <> 'birlesik') as yonlendirme,
       (select count(distinct s.musteri_id) from public.satis_surecleri s
          join public.musteriler m on m.id = s.musteri_id
          join public.satis_asamalari a on a.id = s.asama_id
         where m.is_ortagi_id = o.id and a.sira between 9 and 12) as satis,
       coalesce((select sum(k.tutar) from public.komisyonlar k
                  where k.is_ortagi_id = o.id and k.durum in ('bekleyen', 'hak_edildi') and k.para_birimi = 'TRY'), 0) as bekleyen_komisyon,
       coalesce((select sum(k.tutar) from public.komisyonlar k
                  where k.is_ortagi_id = o.id and k.durum = 'odendi' and k.para_birimi = 'TRY'), 0) as odenen_komisyon,
       (select count(*) from public.komisyonlar k where k.is_ortagi_id = o.id and k.itiraz_acik) as acik_itiraz,
       a.anlasma_no, a.model::text as komisyon_modeli, a.tutar as komisyon_tutari, a.yuzde as komisyon_yuzdesi,
       a.aciklama as komisyon_aciklamasi, a.hak_edis_kosulu, a.baslangic as anlasma_baslangic,
       o.created_at,
       o.ulke
from public.is_ortaklari o
left join public.profiller p on p.id = o.sorumlu_id
left join lateral (select * from public.gecerli_anlasma(o.id)) a on a.id is not null;

revoke all on public.is_ortagi_listesi from anon;
grant select on public.is_ortagi_listesi to authenticated;

notify pgrst, 'reload schema';
