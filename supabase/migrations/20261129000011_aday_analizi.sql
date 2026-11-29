-- =====================================================================
-- Aday formu: saç analizi alanları, "Etkinlik / Fuar" kaynağı ve
-- 4 açılı fotoğraf (Supabase Storage, gizli kova)
-- =====================================================================

-- Yeni başvuru kaynağı
alter type public.musteri_kaynagi add value if not exists 'etkinlik';

-- ---------------------------------------------------------------------
-- Müşteri alanları
-- (sac_dokulme_derecesi 005'te eklendi; artık Norwood 1-7 tutar)
-- ---------------------------------------------------------------------
alter table public.musteriler
  add column if not exists dokulme_suresi_yil smallint,
  add column if not exists islem_zamani text,
  add column if not exists tercih_edilen_teknik text,
  add column if not exists ulke text,
  add column if not exists dil text;

alter table public.musteriler
  add constraint musteriler_dokulme_suresi_aralik
    check (dokulme_suresi_yil is null or dokulme_suresi_yil between 0 and 60),
  add constraint musteriler_islem_zamani_gecerli
    check (islem_zamani is null or islem_zamani in ('hemen', 'uc_ay', 'on_iki_ay', 'bilgi')),
  add constraint musteriler_teknik_gecerli
    check (tercih_edilen_teknik is null or tercih_edilen_teknik in ('fue', 'dhi', 'safir_fue', 'karar_verilmedi'));

-- ---------------------------------------------------------------------
-- Aday analizini düzenleme hakkı: tam erişimi olanlar ya da kaydı son
-- bir saat içinde oluşturan kullanıcı (havuza bırakılan adayın ilk
-- bilgileri ve fotoğrafları kayıt anında girilebilsin diye).
-- ---------------------------------------------------------------------
create or replace function public.aday_duzenleyebilir(p_musteri uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.aktif_rol() in ('ana_yonetici', 'yonetici', 'satis_yoneticisi')
     and (public.musteri_tam_erisim(p_musteri) or exists (
           select 1 from public.musteriler m
            where m.id = p_musteri and m.olusturan_id = auth.uid()
              and m.created_at > now() - interval '1 hour'));
$$;

-- Saç analizi alanlarını kaydeder. Gönderilmeyen anahtarlar değişmez,
-- boş değer gönderilen alan temizlenir.
create or replace function public.aday_analizi_kaydet(p_musteri uuid, p_ek jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_norwood text := nullif(trim(p_ek ->> 'sac_dokulme_derecesi'), '');
  v_sure text := nullif(trim(p_ek ->> 'dokulme_suresi_yil'), '');
begin
  if not public.aday_duzenleyebilir(p_musteri) then
    raise exception 'Bu işlem için yetkiniz yok.';
  end if;
  if v_norwood is not null and v_norwood !~ '^[1-7]$' then
    raise exception 'Norwood derecesi 1 ile 7 arasında olmalıdır.';
  end if;
  if v_sure is not null and v_sure !~ '^\d{1,2}$' then
    raise exception 'Dökülme süresi geçersiz.';
  end if;

  update public.musteriler set
    sac_dokulme_derecesi = case when p_ek ? 'sac_dokulme_derecesi' then v_norwood else sac_dokulme_derecesi end,
    dokulme_suresi_yil   = case when p_ek ? 'dokulme_suresi_yil' then v_sure::smallint else dokulme_suresi_yil end,
    islem_zamani         = case when p_ek ? 'islem_zamani' then nullif(trim(p_ek ->> 'islem_zamani'), '') else islem_zamani end,
    tercih_edilen_teknik = case when p_ek ? 'tercih_edilen_teknik' then nullif(trim(p_ek ->> 'tercih_edilen_teknik'), '') else tercih_edilen_teknik end,
    ulke                 = case when p_ek ? 'ulke' then nullif(trim(p_ek ->> 'ulke'), '') else ulke end,
    dil                  = case when p_ek ? 'dil' then nullif(trim(p_ek ->> 'dil'), '') else dil end
  where id = p_musteri;
end $$;

-- ---------------------------------------------------------------------
-- Fotoğraflar: gizli kova, yol "<musteri_id>/<aci>" (aci: on, arka, sol, sag)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('aday-fotograflari', 'aday-fotograflari', false, 8388608,
        array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Klasör adı geçerli bir uuid değilse null döner (erişim reddedilir)
create or replace function public.aday_foto_musteri(p_yol text)
returns uuid language plpgsql immutable set search_path = public as $$
begin
  return split_part(p_yol, '/', 1)::uuid;
exception when others then
  return null;
end $$;

drop policy if exists aday_foto_oku on storage.objects;
drop policy if exists aday_foto_ekle on storage.objects;
drop policy if exists aday_foto_guncelle on storage.objects;
drop policy if exists aday_foto_sil on storage.objects;

create policy aday_foto_oku on storage.objects for select to authenticated
  using (bucket_id = 'aday-fotograflari'
         and public.aday_duzenleyebilir(public.aday_foto_musteri(name)));
create policy aday_foto_ekle on storage.objects for insert to authenticated
  with check (bucket_id = 'aday-fotograflari'
              and split_part(name, '/', 2) in ('on', 'arka', 'sol', 'sag')
              and public.aday_duzenleyebilir(public.aday_foto_musteri(name)));
create policy aday_foto_guncelle on storage.objects for update to authenticated
  using (bucket_id = 'aday-fotograflari'
         and public.aday_duzenleyebilir(public.aday_foto_musteri(name)))
  with check (bucket_id = 'aday-fotograflari'
              and split_part(name, '/', 2) in ('on', 'arka', 'sol', 'sag')
              and public.aday_duzenleyebilir(public.aday_foto_musteri(name)));
create policy aday_foto_sil on storage.objects for delete to authenticated
  using (bucket_id = 'aday-fotograflari'
         and public.aday_duzenleyebilir(public.aday_foto_musteri(name)));

-- Yetkiler (001'deki genel kural: yalnızca giriş yapmış kullanıcılar)
revoke execute on function public.aday_duzenleyebilir(uuid) from public, anon;
revoke execute on function public.aday_analizi_kaydet(uuid, jsonb) from public, anon;
revoke execute on function public.aday_foto_musteri(text) from public, anon;
grant execute on function public.aday_duzenleyebilir(uuid) to authenticated;
grant execute on function public.aday_analizi_kaydet(uuid, jsonb) to authenticated;
grant execute on function public.aday_foto_musteri(text) to authenticated;
