-- =====================================================================
-- Yeni hizmet kategorileri: burun estetiği, göğüs estetiği, diş estetiği,
-- obezite ve metabolik cerrahi. Saç ekimi akışı aynen korunur.
--  * musteriler.kategori (varsayılan 'sac': mevcut kayıtlar saç ekimi sayılır)
--  * musteriler.kategori_detay: kategoriye özel form cevapları (beyaz listeyle süzülür)
--  * musteriler.saat_dilimi: uluslararası hasta için formdan alınan saat dilimi
--  * riza_kayitlari: her onayın türü, metin sürümü, dili ve zamanı (KVKK / GDPR ispat yükü)
--  * ayarlar.estetik: açık kategoriler ve AI temsili görsel anahtarı (varsayılan KAPALI)
--  * ai_gorsel_kayitlari: AI görsel üretimi için IP ve günlük kota sayacı
--  * qr_basvuru: p_kategori, p_detay, p_rizalar, p_saat_dilimi, p_dil parametreleri
--  * qr_ortak_bilgisi: açık kategoriler ve AI durumu (giriş gerektirmeyen form için)
--  * Fotoğraf kovasında yeni açılar: alt (burun tabanı), gulus (diş), ai_temsili
-- 018 sonrasında uygulanır. Tekrar çalıştırmak zararsızdır.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Müşteri alanları
-- ---------------------------------------------------------------------
alter table public.musteriler
  add column if not exists kategori text not null default 'sac',
  add column if not exists kategori_detay jsonb not null default '{}'::jsonb,
  add column if not exists saat_dilimi text;

alter table public.musteriler drop constraint if exists musteriler_kategori_gecerli;
alter table public.musteriler
  add constraint musteriler_kategori_gecerli check (kategori in ('sac', 'burun', 'gogus', 'dis', 'obezite'));
alter table public.musteriler drop constraint if exists musteriler_saat_dilimi_gecerli;
alter table public.musteriler
  add constraint musteriler_saat_dilimi_gecerli check (saat_dilimi is null or saat_dilimi ~ '^[A-Za-z_]+(/[A-Za-z0-9_+-]+){0,2}$');
create index if not exists musteriler_kategori on public.musteriler (kategori);

-- Kategori adı (bildirim ve not metinleri için)
create or replace function public.kategori_adi(p_kategori text)
returns text language sql immutable set search_path = public as $$
  select case p_kategori
    when 'sac' then 'Saç ekimi'
    when 'burun' then 'Burun estetiği'
    when 'gogus' then 'Göğüs estetiği'
    when 'dis' then 'Diş estetiği ve tedavisi'
    when 'obezite' then 'Obezite ve metabolik cerrahi'
    else p_kategori end
$$;

-- ---------------------------------------------------------------------
-- Kategori cevaplarını beyaz listeyle süzer. Bilinmeyen anahtar ve değer atılır.
-- ---------------------------------------------------------------------
create or replace function public.kategori_detay_suz(p_kategori text, p_detay jsonb)
returns jsonb language plpgsql immutable set search_path = public as $$
declare
  d jsonb := coalesce(p_detay, '{}'::jsonb);
  r jsonb := '{}'::jsonb;
  v text;
  boy numeric;
  kilo numeric;
  h jsonb;
  -- anahtar → izinli değerler
  izin jsonb := case p_kategori
    when 'burun' then jsonb_build_object(
      'islem', jsonb_build_array('estetik', 'fonksiyonel', 'ikisi', 'revizyon'),
      'profil', jsonb_build_array('duz', 'kalkik', 'klasik', 'dogal_kavisli', 'ince_uc', 'kisa'),
      'nefes_sorunu', jsonb_build_array('evet', 'hayir'),
      'onceki_ameliyat', jsonb_build_array('evet', 'hayir'))
    when 'gogus' then jsonb_build_object(
      'islem', jsonb_build_array('buyutme', 'diklestirme', 'kucultme', 'buyutme_diklestirme'),
      'sekil', jsonb_build_array('yuvarlak', 'damla'),
      'boyut', jsonb_build_array('dogal', 'orta', 'dolgun'),
      'onceki_ameliyat', jsonb_build_array('evet', 'hayir'))
    when 'dis' then jsonb_build_object(
      'tedavi', jsonb_build_array('gulus_tasarimi', 'zirkonyum', 'lamina', 'implant', 'beyazlatma', 'ortodonti', 'genel', 'bilmiyorum'),
      'dis_sayisi', jsonb_build_array('1_3', '4_9', '10_ustu', 'tam_agiz', 'bilmiyorum'))
    when 'obezite' then jsonb_build_object(
      'islem', jsonb_build_array('tup_mide', 'bypass', 'balon', 'bilmiyorum'),
      'onceki_ameliyat', jsonb_build_array('evet', 'hayir'))
    else '{}'::jsonb end;
begin
  if jsonb_typeof(d) <> 'object' then return r; end if;
  for v in select jsonb_object_keys(izin) loop
    if d ? v and (izin -> v) ? (d ->> v) then
      r := r || jsonb_build_object(v, d ->> v);
    end if;
  end loop;
  if p_kategori = 'obezite' then
    boy := case when (d ->> 'boy_cm') ~ '^\d{2,3}$' then (d ->> 'boy_cm')::numeric end;
    kilo := case when (d ->> 'kilo_kg') ~ '^\d{2,3}$' then (d ->> 'kilo_kg')::numeric end;
    if boy between 120 and 230 then r := r || jsonb_build_object('boy_cm', boy::int); else boy := null; end if;
    if kilo between 35 and 350 then r := r || jsonb_build_object('kilo_kg', kilo::int); else kilo := null; end if;
    if boy is not null and kilo is not null then
      r := r || jsonb_build_object('vki', round(kilo / ((boy / 100) ^ 2), 1));
    end if;
    if jsonb_typeof(d -> 'hastaliklar') = 'array' then
      select coalesce(jsonb_agg(distinct x), '[]'::jsonb) into h
        from jsonb_array_elements_text(d -> 'hastaliklar') x
       where x in ('diyabet', 'hipertansiyon', 'uyku_apnesi', 'reflu', 'eklem', 'yok');
      if jsonb_array_length(h) > 0 then r := r || jsonb_build_object('hastaliklar', h); end if;
    end if;
  end if;
  -- AI temsili görsel oluşturuldu mu (yalnızca bilgi; görsel depoda durur)
  if (d ->> 'ai_gorsel') = 'evet' and p_kategori in ('burun', 'gogus') then
    r := r || jsonb_build_object('ai_gorsel', 'evet');
  end if;
  return r;
end $$;

-- Notlara yazılan okunur özet (Türkçe; arayüz dili ne olursa olsun klinik ekibi için)
create or replace function public.kategori_detay_metni(p_kategori text, p_detay jsonb)
returns text language sql immutable set search_path = public as $$
  select concat_ws(E'\n',
    case when p_detay ? 'islem' then 'İşlem: ' || case p_detay ->> 'islem'
      when 'estetik' then 'Estetik' when 'fonksiyonel' then 'Fonksiyonel (nefes)' when 'ikisi' then 'Estetik ve fonksiyonel'
      when 'revizyon' then 'Revizyon (daha önce ameliyat)' when 'buyutme' then 'Büyütme' when 'diklestirme' then 'Dikleştirme'
      when 'kucultme' then 'Küçültme' when 'buyutme_diklestirme' then 'Büyütme + dikleştirme'
      when 'tup_mide' then 'Tüp mide' when 'bypass' then 'Gastrik bypass' when 'balon' then 'Mide balonu'
      when 'bilmiyorum' then 'Henüz karar vermedi' else p_detay ->> 'islem' end end,
    case when p_detay ? 'profil' then 'Beğendiği burun profili: ' || case p_detay ->> 'profil'
      when 'duz' then 'Düz' when 'kalkik' then 'Hafif kalkık' when 'klasik' then 'Klasik' when 'dogal_kavisli' then 'Doğal kavisli'
      when 'ince_uc' then 'İnce uç' when 'kisa' then 'Kısa' end end,
    case when p_detay ? 'sekil' then 'Tercih edilen şekil: ' || case p_detay ->> 'sekil' when 'yuvarlak' then 'Yuvarlak' else 'Damla (anatomik)' end end,
    case when p_detay ? 'boyut' then 'Tercih edilen boyut: ' || case p_detay ->> 'boyut' when 'dogal' then 'Doğal' when 'orta' then 'Orta' else 'Dolgun' end end,
    case when p_detay ? 'tedavi' then 'Tedavi: ' || case p_detay ->> 'tedavi'
      when 'gulus_tasarimi' then 'Gülüş tasarımı' when 'zirkonyum' then 'Zirkonyum kaplama' when 'lamina' then 'Lamina (yaprak porselen)'
      when 'implant' then 'İmplant' when 'beyazlatma' then 'Diş beyazlatma' when 'ortodonti' then 'Ortodonti / şeffaf plak'
      when 'genel' then 'Genel diş tedavisi' else 'Henüz karar vermedi' end end,
    case when p_detay ? 'dis_sayisi' then 'Diş sayısı: ' || case p_detay ->> 'dis_sayisi'
      when '1_3' then '1–3' when '4_9' then '4–9' when '10_ustu' then '10 ve üzeri' when 'tam_agiz' then 'Tam ağız' else 'Bilmiyor' end end,
    case when p_detay ? 'boy_cm' then 'Boy: ' || (p_detay ->> 'boy_cm') || ' cm' end,
    case when p_detay ? 'kilo_kg' then 'Kilo: ' || (p_detay ->> 'kilo_kg') || ' kg' end,
    case when p_detay ? 'vki' then 'Vücut kitle indeksi: ' || (p_detay ->> 'vki') end,
    case when p_detay ? 'hastaliklar' then 'Eşlik eden durumlar: ' || (
      select string_agg(case x when 'diyabet' then 'Diyabet' when 'hipertansiyon' then 'Yüksek tansiyon'
        when 'uyku_apnesi' then 'Uyku apnesi' when 'reflu' then 'Reflü' when 'eklem' then 'Eklem sorunları' else 'Yok' end, ', ')
      from jsonb_array_elements_text(p_detay -> 'hastaliklar') x) end,
    case when p_detay ? 'nefes_sorunu' then 'Nefes alma sorunu: ' || case p_detay ->> 'nefes_sorunu' when 'evet' then 'Var' else 'Yok' end end,
    case when p_detay ? 'onceki_ameliyat' then 'Daha önce ameliyat: ' || case p_detay ->> 'onceki_ameliyat' when 'evet' then 'Evet' else 'Hayır' end end,
    case when p_detay ? 'ai_gorsel' then 'AI temsili görsel oluşturdu (fotoğraflar bölümünde, sonuç garantisi değildir)' end)
$$;

-- ---------------------------------------------------------------------
-- Rıza kayıtları: KVKK md. 5-6 ve GDPR md. 7/9 kapsamında açık rızanın ispatı
-- ---------------------------------------------------------------------
create table if not exists public.riza_kayitlari (
  id            bigint generated always as identity primary key,
  musteri_id    uuid not null references public.musteriler (id) on delete cascade,
  tur           text not null check (tur in ('kvkk_aydinlatma', 'saglik_verisi', 'ai_isleme', 'yurt_disi_aktarim', 'yas_18')),
  metin_surumu  text not null,
  dil           text,
  ip_ozeti      text,
  onay_tarihi   timestamptz not null default now(),
  geri_alindi   timestamptz
);
create index if not exists riza_kayitlari_musteri on public.riza_kayitlari (musteri_id);
alter table public.riza_kayitlari enable row level security;
revoke all on public.riza_kayitlari from public, anon, authenticated;
grant select on public.riza_kayitlari to authenticated;
grant all on public.riza_kayitlari to service_role;
drop policy if exists riza_oku on public.riza_kayitlari;
create policy riza_oku on public.riza_kayitlari for select to authenticated
  using (public.musteri_tam_erisim(musteri_id));

-- ---------------------------------------------------------------------
-- Ayarlar: açık kategoriler ve AI temsili görsel (varsayılan kapalı)
-- ---------------------------------------------------------------------
insert into public.ayarlar (anahtar, deger) values
  ('estetik', jsonb_build_object(
     'kategoriler', jsonb_build_array('sac', 'burun', 'gogus', 'dis', 'obezite'),
     'ai_gorsel', false,
     'ai_gunluk_sinir', 50))
on conflict (anahtar) do nothing;

-- AI görsel üretim sayacı (yalnızca sunucu)
create table if not exists public.ai_gorsel_kayitlari (
  id         bigint generated always as identity primary key,
  ip_ozeti   text not null,
  kod        text,
  created_at timestamptz not null default now()
);
create index if not exists ai_gorsel_kayitlari_ip on public.ai_gorsel_kayitlari (ip_ozeti, created_at desc);
create index if not exists ai_gorsel_kayitlari_tarih on public.ai_gorsel_kayitlari (created_at desc);
alter table public.ai_gorsel_kayitlari enable row level security;
revoke all on public.ai_gorsel_kayitlari from public, anon, authenticated;
grant all on public.ai_gorsel_kayitlari to service_role;

-- AI görsel izni: ayar açık mı, kod geçerli mi, IP saatte 3, sistem günde N.
-- Dönüş: 'tamam' | 'kapali' | 'gecersiz_kod' | 'cok_fazla' | 'gunluk_sinir'
create or replace function public.ai_gorsel_izni(p_kod text, p_ip text)
returns text language plpgsql security definer set search_path = public as $$
declare
  a jsonb := coalesce((select deger from public.ayarlar where anahtar = 'estetik'), '{}'::jsonb);
  v_ip text := encode(sha256(convert_to(coalesce(nullif(trim(p_ip), ''), 'bilinmiyor'), 'UTF8')), 'hex');
  v_sinir int := coalesce((a ->> 'ai_gunluk_sinir')::int, 50);
begin
  if not coalesce((a ->> 'ai_gorsel')::boolean, false) then return 'kapali'; end if;
  if not exists (select 1 from public.is_ortaklari
                  where yonlendirme_kodu = nullif(trim(p_kod), '') and durum in ('aktif', 'davet_bekliyor')) then
    return 'gecersiz_kod';
  end if;
  delete from public.ai_gorsel_kayitlari where created_at < now() - interval '2 days';
  if (select count(*) from public.ai_gorsel_kayitlari
       where ip_ozeti = v_ip and created_at > now() - interval '1 hour') >= 3 then
    return 'cok_fazla';
  end if;
  if (select count(*) from public.ai_gorsel_kayitlari where created_at > now() - interval '1 day') >= v_sinir then
    return 'gunluk_sinir';
  end if;
  insert into public.ai_gorsel_kayitlari (ip_ozeti, kod) values (v_ip, left(p_kod, 40));
  return 'tamam';
end $$;

-- ---------------------------------------------------------------------
-- Formun üst kısmı: iş ortağı adı + açık kategoriler + AI durumu
-- (giriş gerektirmez; başka bilgi açılmaz)
-- ---------------------------------------------------------------------
create or replace function public.qr_ortak_bilgisi(p_kod text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('ad', coalesce(o.isletme_adi, o.ad_soyad),
                            'gecerli', o.durum in ('aktif', 'davet_bekliyor'),
                            'kategoriler', coalesce((select deger -> 'kategoriler' from public.ayarlar where anahtar = 'estetik'),
                                                    '["sac"]'::jsonb),
                            'ai', coalesce((select (deger ->> 'ai_gorsel')::boolean from public.ayarlar where anahtar = 'estetik'), false))
  from public.is_ortaklari o
  where o.yonlendirme_kodu = nullif(trim(p_kod), '')
$$;

-- ---------------------------------------------------------------------
-- QR başvurusu (kategori destekli). Saç ekimi için davranış 014 ile aynıdır.
-- ---------------------------------------------------------------------
drop function if exists public.qr_basvuru(text, text, text, text, text, text, boolean, text, text, text, smallint);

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
  p_sure smallint default null,
  p_kategori text default 'sac',
  p_detay jsonb default null,
  p_rizalar text[] default null,
  p_riza_surumu text default null,
  p_dil text default null,
  p_saat_dilimi text default null
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  o public.is_ortaklari;
  v_ip text := encode(sha256(convert_to(coalesce(nullif(trim(p_ip), ''), 'bilinmiyor'), 'UTF8')), 'hex');
  v_mevcut public.musteriler;
  v_yeni public.musteriler;
  v_kategori text := coalesce(nullif(trim(p_kategori), ''), 'sac');
  v_ad text := left(regexp_replace(trim(coalesce(p_ad_soyad, '')), '\s+', ' ', 'g'), 120);
  v_tel text := left(trim(coalesce(p_telefon, '')), 30);
  v_talep text := left(nullif(trim(p_talep), ''), 60);
  v_zaman text := nullif(trim(p_zaman), '');
  v_zaman_ad text;
  v_not text := left(nullif(trim(p_not), ''), 1000);
  v_cinsiyet text := case when p_cinsiyet in ('erkek', 'kadin') then p_cinsiyet end;
  v_derece text := nullif(trim(p_derece), '');
  v_sure smallint := case when p_sure between 0 and 60 then p_sure end;
  v_detay jsonb;
  v_rizalar text[];
  v_surum text := left(coalesce(nullif(trim(p_riza_surumu), ''), 'v1'), 20);
  v_dil text := case when p_dil in ('tr', 'en', 'it', 'fr') then p_dil end;
  v_tz text := case when p_saat_dilimi ~ '^[A-Za-z_]+(/[A-Za-z0-9_+-]+){0,2}$' then left(p_saat_dilimi, 60) end;
  v_kategoriler jsonb := coalesce((select deger -> 'kategoriler' from public.ayarlar where anahtar = 'estetik'), '["sac"]'::jsonb);
  v_metin text;
  v_ortak text;
begin
  if not coalesce(p_kvkk, false) then
    raise exception 'Kişisel verilerin işlenmesine onay vermeniz gerekir.';
  end if;
  if length(v_ad) < 3 or public.telefon_normallestir(v_tel) is null then
    raise exception 'Ad soyad ve geçerli bir telefon numarası girin.';
  end if;
  if v_kategori not in ('sac', 'burun', 'gogus', 'dis', 'obezite') then
    raise exception 'Geçersiz işlem kategorisi.';
  end if;
  -- Saç ekimi her zaman açıktır (mevcut akış); diğerleri ayardan kapatılabilir
  if v_kategori <> 'sac' and not (v_kategoriler ? v_kategori) then
    raise exception 'Bu işlem için şu an başvuru alınmıyor.';
  end if;

  select coalesce(array_agg(distinct x), '{}') into v_rizalar
    from unnest(coalesce(p_rizalar, '{}'::text[])) x
   where x in ('saglik_verisi', 'ai_isleme', 'yurt_disi_aktarim', 'yas_18');
  -- Saç dışı kategorilerde sağlık verisi açık rızası ve 18 yaş beyanı zorunlu
  if v_kategori <> 'sac' and not (v_rizalar @> array['saglik_verisi', 'yas_18']) then
    raise exception 'Sağlık verilerinizin işlenmesine açık rıza ve 18 yaş beyanı gerekir.';
  end if;

  if v_kategori = 'sac' then
    if v_derece is not null and v_derece !~ '^([1-7]|Ludwig [1-3])$' then
      v_derece := null;
    end if;
    v_detay := '{}'::jsonb;
  else
    -- saç ekimine özel alanlar diğer kategorilerde kullanılmaz
    v_derece := null;
    v_sure := null;
    v_detay := public.kategori_detay_suz(v_kategori, p_detay);
    -- AI işlemeye rıza yoksa AI görsel bilgisi saklanmaz
    if not (v_rizalar @> array['ai_isleme']) then v_detay := v_detay - 'ai_gorsel'; end if;
    v_talep := coalesce(v_talep, public.kategori_adi(v_kategori));
  end if;

  v_zaman_ad := case v_zaman when 'hemen' then 'En kısa sürede' when 'uc_ay' then '3 ay içinde'
                             when 'on_iki_ay' then '12 ay içinde' when 'bilgi' then 'Sadece bilgi almak istiyor'
                             else left(v_zaman, 60) end;
  if v_zaman not in ('hemen', 'uc_ay', 'on_iki_ay', 'bilgi') then v_zaman := null; end if;

  select * into o from public.is_ortaklari where yonlendirme_kodu = nullif(trim(p_kod), '');
  if not found or o.durum not in ('aktif', 'davet_bekliyor') then
    return jsonb_build_object('durum', 'gecersiz_kod');
  end if;
  v_ortak := coalesce(o.isletme_adi, o.ad_soyad);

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
      values (v_mevcut.sorumlu_id, 'QR başvurusu: mevcut hasta',
              'Hastanız ' || v_ortak || ' QR kodu ile yeniden başvurdu'
                || case when v_kategori <> v_mevcut.kategori then ' (' || public.kategori_adi(v_kategori) || ')' else '' end || '.',
              '/musteriler/' || v_mevcut.id);
    end if;
    perform public.yoneticilere_bildir('QR başvurusu: mükerrer kayıt',
      v_ortak || ' QR kodu ile mevcut bir telefon numarasından başvuru geldi.',
      '/musteriler/' || v_mevcut.id);
    insert into public.aktiviteler (musteri_id, kullanici_id, tur, aciklama)
    values (v_mevcut.id, null, 'musteri',
            'QR kod ile yeniden başvuru (' || v_ortak || ', ' || public.kategori_adi(v_kategori) || ')');
    return jsonb_build_object('durum', 'alindi');
  end if;

  insert into public.musteriler (ad_soyad, telefon, talep, kaynak, is_ortagi_id, form_tamamlandi,
                                 qr_basvurusu, kvkk_onay_tarihi, olusturan_id, cinsiyet,
                                 sac_dokulme_derecesi, dokulme_suresi_yil, islem_zamani,
                                 kategori, kategori_detay, saat_dilimi, dil)
  values (v_ad, v_tel, v_talep, 'berber', o.id, false, true, now(), null, v_cinsiyet,
          v_derece, v_sure, v_zaman, v_kategori, v_detay, v_tz,
          -- formun doldurulduğu dil (saç ekimi akışında değişiklik yapılmaz)
          case when v_kategori <> 'sac' then case v_dil when 'tr' then 'Türkçe' when 'en' then 'İngilizce'
                                                       when 'it' then 'İtalyanca' when 'fr' then 'Fransızca' end end)
  returning * into v_yeni;

  insert into public.riza_kayitlari (musteri_id, tur, metin_surumu, dil, ip_ozeti)
  select v_yeni.id, t, v_surum, v_dil, v_ip
    from unnest(array['kvkk_aydinlatma'] || v_rizalar) t;

  insert into public.satis_surecleri (musteri_id, sorumlu_id, hizmet)
  values (v_yeni.id, null, v_talep);
  insert into public.aktiviteler (musteri_id, kullanici_id, tur, aciklama)
  values (v_yeni.id, null, 'musteri',
          'QR kod başvurusu: ' || v_yeni.ad_soyad || ' (' || v_ortak || ' yönlendirdi'
            || case when v_kategori <> 'sac' then ', ' || public.kategori_adi(v_kategori) else '' end || ')');

  v_metin := concat_ws(E'\n',
    'QR başvuru formundan:',
    case when v_kategori <> 'sac' then 'Kategori: ' || public.kategori_adi(v_kategori) end,
    case when v_cinsiyet is not null then 'Cinsiyet: ' || case v_cinsiyet when 'erkek' then 'Erkek' else 'Kadın' end end,
    case when v_derece is not null then 'Dökülme derecesi: ' || case when v_derece ~ '^[1-7]$' then 'Norwood ' || v_derece else v_derece end end,
    case when v_sure is not null then 'Dökülme süresi: ' || case when v_sure = 0 then '1 yıldan az' when v_sure >= 10 then '10 yıl ve üzeri' else 'yaklaşık ' || v_sure || ' yıl' end end,
    case when v_kategori <> 'sac' then nullif(public.kategori_detay_metni(v_kategori, v_detay), '') end,
    case when v_kategori = 'sac' and v_talep is not null then 'İlgilendiği işlem: ' || v_talep end,
    case when v_zaman_ad is not null then 'Ne zaman düşünüyor: ' || v_zaman_ad end,
    case when v_tz is not null and v_tz <> 'Europe/Istanbul' then 'Saat dilimi: ' || v_tz end,
    case when v_not is not null then 'Hasta notu: ' || v_not end);
  insert into public.musteri_notlari (musteri_id, kullanici_id, metin, ozel)
  values (v_yeni.id, null, v_metin, true);

  insert into public.bildirimler (kullanici_id, baslik, icerik, baglanti)
  select id, 'Yeni hasta adayı havuza düştü',
         v_ortak || ' QR kodu ile yönlendirdi' || case when v_kategori <> 'sac' then ' (' || public.kategori_adi(v_kategori) || ')' else '' end,
         '/musteri-adaylari'
  from public.profiller where aktif and rol = 'satis_yoneticisi';
  if o.kullanici_id is not null then
    insert into public.bildirimler (kullanici_id, baslik, icerik, baglanti)
    values (o.kullanici_id, 'QR kodunuzla yeni başvuru',
            public.ad_kisalt(v_yeni.ad_soyad) || ' QR kodunuzla başvurdu. Satış ekibi iletişime geçecek.', '/');
  end if;

  return jsonb_build_object('durum', 'alindi', 'id', v_yeni.id);
end $$;

-- ---------------------------------------------------------------------
-- Panelden kategori düzenleme (aday analizi ile aynı yetki)
-- ---------------------------------------------------------------------
create or replace function public.musteri_kategori_kaydet(p_musteri uuid, p_kategori text, p_detay jsonb default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.aday_duzenleyebilir(p_musteri) then
    raise exception 'Bu işlem için yetkiniz yok.';
  end if;
  if p_kategori not in ('sac', 'burun', 'gogus', 'dis', 'obezite') then
    raise exception 'Geçersiz işlem kategorisi.';
  end if;
  update public.musteriler
     set kategori = p_kategori,
         kategori_detay = case when p_detay is null then
                            case when kategori = p_kategori then kategori_detay else '{}'::jsonb end
                          else public.kategori_detay_suz(p_kategori, p_detay) end
   where id = p_musteri;
end $$;

-- ---------------------------------------------------------------------
-- Aday havuzu: kategori sütunu eklenir (diğer her şey 005 ile aynı)
-- ---------------------------------------------------------------------
drop function if exists public.lead_havuzu();
create function public.lead_havuzu()
returns table (id uuid, musteri_no integer, ad_maskeli text, telefon_maskeli text,
               is_ortagi text, kaynak text, form_tamamlandi boolean, talep text, sehir text,
               created_at timestamptz, kategori text)
language sql stable security definer set search_path = public as $$
  select m.id, m.musteri_no, public.ad_maskele(m.ad_soyad), public.telefon_maskele(m.telefon),
         coalesce(o.isletme_adi, o.ad_soyad), m.kaynak::text, m.form_tamamlandi, m.talep, m.sehir,
         m.created_at, m.kategori
  from public.musteriler m
  left join public.is_ortaklari o on o.id = m.is_ortagi_id
  where m.sorumlu_id is null and m.durum = 'aktif'
    and public.aktif_rol() in ('ana_yonetici', 'yonetici', 'satis_yoneticisi')
  order by m.created_at
$$;
revoke execute on function public.lead_havuzu() from public, anon;
grant execute on function public.lead_havuzu() to authenticated, service_role;

-- ---------------------------------------------------------------------
-- Fotoğraf kovası: yeni açılar (alt: burun tabanı, gulus: diş, ai_temsili)
-- ---------------------------------------------------------------------
drop policy if exists aday_foto_ekle on storage.objects;
drop policy if exists aday_foto_guncelle on storage.objects;
create policy aday_foto_ekle on storage.objects for insert to authenticated
  with check (bucket_id = 'aday-fotograflari'
              and split_part(name, '/', 2) in ('on', 'arka', 'sol', 'sag', 'alt', 'gulus')
              and public.aday_duzenleyebilir(public.aday_foto_musteri(name)));
create policy aday_foto_guncelle on storage.objects for update to authenticated
  using (bucket_id = 'aday-fotograflari'
         and public.aday_duzenleyebilir(public.aday_foto_musteri(name)))
  with check (bucket_id = 'aday-fotograflari'
              and split_part(name, '/', 2) in ('on', 'arka', 'sol', 'sag', 'alt', 'gulus')
              and public.aday_duzenleyebilir(public.aday_foto_musteri(name)));

-- ---------------------------------------------------------------------
-- Yetkiler (015 kuralı: anon yalnızca açıkça izin verilenleri çalıştırır)
-- ---------------------------------------------------------------------
revoke execute on function public.kategori_adi(text) from public, anon;
revoke execute on function public.kategori_detay_suz(text, jsonb) from public, anon;
revoke execute on function public.kategori_detay_metni(text, jsonb) from public, anon;
revoke execute on function public.ai_gorsel_izni(text, text) from public, anon, authenticated;
revoke execute on function public.qr_basvuru(text, text, text, text, text, text, boolean, text, text, text, smallint, text, jsonb, text[], text, text, text) from public, anon, authenticated;
revoke execute on function public.musteri_kategori_kaydet(uuid, text, jsonb) from public, anon;
grant execute on function public.kategori_adi(text) to authenticated, service_role;
grant execute on function public.kategori_detay_suz(text, jsonb) to authenticated, service_role;
grant execute on function public.kategori_detay_metni(text, jsonb) to authenticated, service_role;
grant execute on function public.ai_gorsel_izni(text, text) to service_role;
grant execute on function public.qr_basvuru(text, text, text, text, text, text, boolean, text, text, text, smallint, text, jsonb, text[], text, text, text) to service_role;
grant execute on function public.musteri_kategori_kaydet(uuid, text, jsonb) to authenticated;
grant execute on function public.qr_ortak_bilgisi(text) to anon, authenticated, service_role;
