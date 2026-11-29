-- =====================================================================
-- QR başvuru formu adım adım: cinsiyet, dökülme derecesi (Norwood /
-- kadınlar için Ludwig), dökülme süresi, işlem zamanı ve isteğe bağlı
-- fotoğraflar. qr_basvuru yeni müşteri kimliğini döner (fotoğraf
-- yüklemesi için yalnızca sunucu kullanır).
-- 011 (aday analizi) ve 013 (qr başvuru) sonrasında uygulanır.
-- =====================================================================

alter table public.musteriler add column if not exists cinsiyet text;
alter table public.musteriler drop constraint if exists musteriler_cinsiyet_gecerli;
alter table public.musteriler
  add constraint musteriler_cinsiyet_gecerli check (cinsiyet is null or cinsiyet in ('erkek', 'kadin'));

drop function if exists public.qr_basvuru(text, text, text, text, text, text, boolean, text);

create or replace function public.qr_basvuru(
  p_kod text,
  p_ad_soyad text,
  p_telefon text,
  p_talep text default null,
  p_zaman text default null,
  p_not text default null,
  p_kvkk boolean default false,
  p_ip text default null,
  p_cinsiyet text default null,
  p_derece text default null,
  p_sure smallint default null
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  o public.is_ortaklari;
  v_ip text := encode(sha256(convert_to(coalesce(nullif(trim(p_ip), ''), 'bilinmiyor'), 'UTF8')), 'hex');
  v_mevcut public.musteriler;
  v_yeni public.musteriler;
  v_ad text := left(regexp_replace(trim(coalesce(p_ad_soyad, '')), '\s+', ' ', 'g'), 120);
  v_tel text := left(trim(coalesce(p_telefon, '')), 30);
  v_talep text := left(nullif(trim(p_talep), ''), 60);
  v_zaman text := nullif(trim(p_zaman), '');
  v_zaman_ad text;
  v_not text := left(nullif(trim(p_not), ''), 1000);
  v_cinsiyet text := case when p_cinsiyet in ('erkek', 'kadin') then p_cinsiyet end;
  v_derece text := nullif(trim(p_derece), '');
  v_sure smallint := case when p_sure between 0 and 60 then p_sure end;
  v_metin text;
begin
  if not coalesce(p_kvkk, false) then
    raise exception 'Kişisel verilerin işlenmesine onay vermeniz gerekir.';
  end if;
  if length(v_ad) < 3 or public.telefon_normallestir(v_tel) is null then
    raise exception 'Ad soyad ve geçerli bir telefon numarası girin.';
  end if;
  -- Derece: Norwood 1-7 ("4") veya kadınlar için Ludwig 1-3 ("Ludwig 2")
  if v_derece is not null and v_derece !~ '^([1-7]|Ludwig [1-3])$' then
    v_derece := null;
  end if;
  v_zaman_ad := case v_zaman when 'hemen' then 'En kısa sürede' when 'uc_ay' then '3 ay içinde'
                             when 'on_iki_ay' then '12 ay içinde' when 'bilgi' then 'Sadece bilgi almak istiyor'
                             else left(v_zaman, 60) end;
  if v_zaman not in ('hemen', 'uc_ay', 'on_iki_ay', 'bilgi') then v_zaman := null; end if;

  select * into o from public.is_ortaklari where yonlendirme_kodu = nullif(trim(p_kod), '');
  if not found or o.durum not in ('aktif', 'davet_bekliyor') then
    return jsonb_build_object('durum', 'gecersiz_kod');
  end if;

  delete from public.qr_basvuru_kayitlari where created_at < now() - interval '2 days';
  if (select count(*) from public.qr_basvuru_kayitlari
       where ip_ozeti = v_ip and created_at > now() - interval '1 hour') >= 5
     or (select count(*) from public.qr_basvuru_kayitlari
          where is_ortagi_id = o.id and created_at > now() - interval '1 hour') >= 30 then
    return jsonb_build_object('durum', 'cok_fazla');
  end if;
  insert into public.qr_basvuru_kayitlari (ip_ozeti, is_ortagi_id) values (v_ip, o.id);

  select * into v_mevcut from public.musteriler
   where telefon_norm = public.telefon_normallestir(v_tel) and durum <> 'birlesik'
   limit 1;
  if found then
    if v_mevcut.sorumlu_id is not null then
      insert into public.bildirimler (kullanici_id, baslik, icerik, baglanti)
      values (v_mevcut.sorumlu_id, 'QR başvurusu: mevcut müşteri',
              'Müşteriniz ' || coalesce(o.isletme_adi, o.ad_soyad) || ' QR kodu ile yeniden başvurdu.',
              '/musteriler/' || v_mevcut.id);
    end if;
    perform public.yoneticilere_bildir('QR başvurusu: mükerrer kayıt',
      coalesce(o.isletme_adi, o.ad_soyad) || ' QR kodu ile mevcut bir telefon numarasından başvuru geldi.',
      '/musteriler/' || v_mevcut.id);
    insert into public.aktiviteler (musteri_id, kullanici_id, tur, aciklama)
    values (v_mevcut.id, null, 'musteri',
            'QR kod ile yeniden başvuru (' || coalesce(o.isletme_adi, o.ad_soyad) || ')');
    return jsonb_build_object('durum', 'alindi');
  end if;

  insert into public.musteriler (ad_soyad, telefon, talep, kaynak, is_ortagi_id, form_tamamlandi,
                                 qr_basvurusu, kvkk_onay_tarihi, olusturan_id, cinsiyet,
                                 sac_dokulme_derecesi, dokulme_suresi_yil, islem_zamani)
  values (v_ad, v_tel, v_talep, 'berber', o.id, false, true, now(), null, v_cinsiyet,
          v_derece, v_sure, v_zaman)
  returning * into v_yeni;

  insert into public.satis_surecleri (musteri_id, sorumlu_id, hizmet)
  values (v_yeni.id, null, v_talep);
  insert into public.aktiviteler (musteri_id, kullanici_id, tur, aciklama)
  values (v_yeni.id, null, 'musteri',
          'QR kod başvurusu: ' || v_yeni.ad_soyad || ' (' || coalesce(o.isletme_adi, o.ad_soyad) || ' yönlendirdi)');

  v_metin := concat_ws(E'\n',
    'QR başvuru formundan:',
    case when v_cinsiyet is not null then 'Cinsiyet: ' || case v_cinsiyet when 'erkek' then 'Erkek' else 'Kadın' end end,
    case when v_derece is not null then 'Dökülme derecesi: ' || case when v_derece ~ '^[1-7]$' then 'Norwood ' || v_derece else v_derece end end,
    case when v_sure is not null then 'Dökülme süresi: ' || case when v_sure = 0 then '1 yıldan az' when v_sure >= 10 then '10 yıl ve üzeri' else 'yaklaşık ' || v_sure || ' yıl' end end,
    case when v_talep is not null then 'İlgilendiği işlem: ' || v_talep end,
    case when v_zaman_ad is not null then 'Ne zaman düşünüyor: ' || v_zaman_ad end,
    case when v_not is not null then 'Müşteri notu: ' || v_not end);
  insert into public.musteri_notlari (musteri_id, kullanici_id, metin, ozel)
  values (v_yeni.id, null, v_metin, true);

  insert into public.bildirimler (kullanici_id, baslik, icerik, baglanti)
  select id, 'Yeni müşteri adayı havuza düştü',
         coalesce(o.isletme_adi, o.ad_soyad) || ' QR kodu ile yönlendirdi', '/musteri-adaylari'
  from public.profiller where aktif and rol = 'satis_yoneticisi';
  if o.kullanici_id is not null then
    insert into public.bildirimler (kullanici_id, baslik, icerik, baglanti)
    values (o.kullanici_id, 'QR kodunuzla yeni başvuru',
            public.ad_kisalt(v_yeni.ad_soyad) || ' QR kodunuzla başvurdu. Satış ekibi iletişime geçecek.', '/');
  end if;

  return jsonb_build_object('durum', 'alindi', 'id', v_yeni.id);
end $$;

revoke execute on function public.qr_basvuru(text, text, text, text, text, text, boolean, text, text, text, smallint) from public, anon, authenticated;
grant execute on function public.qr_basvuru(text, text, text, text, text, text, boolean, text, text, text, smallint) to service_role;
