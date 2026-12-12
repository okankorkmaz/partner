-- =====================================================================
-- Partner başvurusu: "Diş kliniği" yerine "İnfluencer / YouTuber" işletme türü
--  * Yeni tür anahtarı: influencer. Eski 'dis_klinigi' kayıtları geçerli kalır
--    (formda artık sunulmaz).
--  * ortak_basvuru ve ortak_adayi_donustur yeni türü tanır; imzalar değişmez.
-- 020 sonrasında uygulanır.
-- =====================================================================

alter table public.ortak_adaylari drop constraint if exists ortak_adaylari_isletme_turu_check;
alter table public.ortak_adaylari add constraint ortak_adaylari_isletme_turu_check
  check (isletme_turu in ('berber', 'guzellik_merkezi', 'influencer', 'dis_klinigi', 'diger'));

create or replace function public.ortak_basvuru(
  p_isletme_turu text,
  p_isletme_adi text,
  p_ad_soyad text,
  p_telefon text,
  p_ulke text default 'TR',
  p_sehir text default null,
  p_not text default null,
  p_kaynak text default null,
  p_kvkk boolean default false,
  p_ip text default null,
  p_dil text default null
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_ip text := encode(sha256(convert_to(coalesce(nullif(trim(p_ip), ''), 'bilinmiyor'), 'UTF8')), 'hex');
  v_tur text := case when p_isletme_turu in ('berber', 'guzellik_merkezi', 'influencer', 'dis_klinigi', 'diger') then p_isletme_turu else 'diger' end;
  v_isletme text := left(regexp_replace(trim(coalesce(p_isletme_adi, '')), '\s+', ' ', 'g'), 120);
  v_ad text := left(regexp_replace(trim(coalesce(p_ad_soyad, '')), '\s+', ' ', 'g'), 120);
  v_tel text := left(trim(coalesce(p_telefon, '')), 30);
  v_norm text := public.telefon_normallestir(left(trim(coalesce(p_telefon, '')), 30));
  v_ulke text := upper(coalesce(nullif(trim(p_ulke), ''), 'TR'));
  v_sehir text := left(nullif(trim(p_sehir), ''), 80);
  v_not text := left(nullif(trim(p_not), ''), 1000);
  v_kaynak text := left(nullif(regexp_replace(lower(trim(coalesce(p_kaynak, ''))), '[^a-z0-9-]', '', 'g'), ''), 40);
  v_dil text := case when p_dil in ('tr', 'en', 'it', 'fr') then p_dil end;
  v_ortak record;
  v_aday public.ortak_adaylari;
begin
  if not coalesce(p_kvkk, false) then
    raise exception 'Kişisel verilerin işlenmesine onay vermeniz gerekir.';
  end if;
  if length(v_isletme) < 2 then
    raise exception 'İşletme adını yazın.';
  end if;
  if length(v_ad) < 3 or v_norm is null or length(v_norm) not between 10 and 15 then
    raise exception 'Ad soyad ve geçerli bir telefon numarası girin.';
  end if;
  if v_ulke !~ '^[A-Z]{2}$' then
    v_ulke := 'TR';
  end if;

  -- Eski kayıtları temizle, sınırları uygula: aynı IP saatte 5, form genelinde saatte 60.
  delete from public.qr_basvuru_kayitlari where created_at < now() - interval '2 days';
  if (select count(*) from public.qr_basvuru_kayitlari
       where ip_ozeti = v_ip and created_at > now() - interval '1 hour') >= 5
     or (select count(*) from public.ortak_adaylari
          where kvkk_onay_tarihi is not null and created_at > now() - interval '1 hour') >= 60 then
    return jsonb_build_object('durum', 'cok_fazla');
  end if;
  insert into public.qr_basvuru_kayitlari (ip_ozeti, is_ortagi_id) values (v_ip, null);

  -- Zaten iş ortağı
  select id, coalesce(isletme_adi, ad_soyad) as ad, sorumlu_id into v_ortak
    from public.is_ortaklari where telefon_norm = v_norm limit 1;
  if found then
    perform public.yoneticilere_bildir('Partner başvurusu: mevcut iş ortağı',
      v_ortak.ad || ' broşür QR formundan yeniden başvurdu (' || v_isletme || ').', '/is-ortaklari/' || v_ortak.id);
    return jsonb_build_object('durum', 'alindi');
  end if;

  -- Daha önce aday olarak başvurmuş: yeni kayıt açılmaz, geçmişe eklenir.
  select * into v_aday from public.ortak_adaylari where telefon_norm = v_norm order by created_at desc limit 1;
  if found then
    insert into public.ortak_adayi_gecmisi (aday_id, kullanici_id, tur, metin)
    values (v_aday.id, null, 'sistem', concat_ws(E'\n',
      'Broşür QR formundan yeniden başvurdu: ' || v_isletme || ' · ' || v_ad,
      case when v_kaynak is not null then 'Kaynak: ' || v_kaynak end,
      case when v_not is not null then 'Not: ' || v_not end));
    if v_aday.asama = 'olumsuz' then
      update public.ortak_adaylari set asama = 'yeni', olumsuz_nedeni = null where id = v_aday.id;
    end if;
    if v_aday.sorumlu_id is not null then
      insert into public.bildirimler (kullanici_id, baslik, icerik, baglanti)
      values (v_aday.sorumlu_id, 'Partner adayı yeniden başvurdu',
              v_aday.isletme_adi || ' broşür QR formundan yeniden başvurdu.', '/partner-adaylari?aday=' || v_aday.id);
    else
      perform public.yoneticilere_bildir('Partner adayı yeniden başvurdu',
        v_aday.isletme_adi || ' broşür QR formundan yeniden başvurdu.', '/partner-adaylari?aday=' || v_aday.id);
    end if;
    return jsonb_build_object('durum', 'alindi');
  end if;

  insert into public.ortak_adaylari (isletme_turu, isletme_adi, ad_soyad, telefon, ulke, sehir,
                                     basvuru_notu, kaynak, kvkk_onay_tarihi, dil)
  values (v_tur, v_isletme, v_ad, v_tel, v_ulke, v_sehir, v_not, v_kaynak, now(), v_dil)
  returning * into v_aday;

  insert into public.ortak_adayi_gecmisi (aday_id, kullanici_id, tur, metin)
  values (v_aday.id, null, 'sistem',
          'Broşür QR formundan başvurdu' || case when v_kaynak is not null then ' (kaynak: ' || v_kaynak || ')' else '' end);

  insert into public.bildirimler (kullanici_id, baslik, icerik, baglanti)
  select id, 'Yeni partner adayı havuza düştü', v_isletme || ' broşür QR formundan başvurdu.', '/partner-adaylari?aday=' || v_aday.id
  from public.profiller where aktif and rol in ('ana_yonetici', 'yonetici', 'satis_yoneticisi');

  return jsonb_build_object('durum', 'alindi');
end $$;

create or replace function public.ortak_adayi_donustur(p_aday uuid, p_ortak uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  a public.ortak_adaylari;
  v_ortak text;
begin
  if not public.yonetici_mi() then
    raise exception 'İş ortağına dönüştürme yalnızca yöneticilere açıktır.';
  end if;
  select * into a from public.ortak_adaylari where id = p_aday for update;
  if not found then
    raise exception 'Aday bulunamadı.';
  end if;
  if a.asama = 'donustu' then
    raise exception 'Bu aday zaten iş ortağına dönüştü.';
  end if;
  update public.is_ortaklari
     set isletme_turu = coalesce(nullif(trim(isletme_turu), ''),
           case a.isletme_turu when 'berber' then 'Berber' when 'guzellik_merkezi' then 'Güzellik merkezi'
                               when 'influencer' then 'İnfluencer / YouTuber'
                               when 'dis_klinigi' then 'Diş kliniği' else 'Diğer' end)
   where id = p_ortak
  returning coalesce(isletme_adi, ad_soyad) into v_ortak;
  if v_ortak is null then
    raise exception 'İş ortağı bulunamadı.';
  end if;
  update public.ortak_adaylari
     set asama = 'donustu', is_ortagi_id = p_ortak, olumsuz_nedeni = null,
         sorumlu_id = coalesce(sorumlu_id, auth.uid()), sahiplenme_tarihi = coalesce(sahiplenme_tarihi, now())
   where id = p_aday;
  insert into public.ortak_adayi_gecmisi (aday_id, kullanici_id, tur, metin)
  values (p_aday, auth.uid(), 'sistem', 'İş ortağı oldu: ' || v_ortak);
  if a.sorumlu_id is not null and a.sorumlu_id <> auth.uid() then
    insert into public.bildirimler (kullanici_id, baslik, icerik, baglanti)
    values (a.sorumlu_id, 'Partner adayınız iş ortağı oldu', a.isletme_adi || ' iş ortağı olarak kaydedildi.', '/partner-adaylari?aday=' || p_aday);
  end if;
end $$;

notify pgrst, 'reload schema';
