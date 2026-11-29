-- =====================================================================
-- İş ortağına özel QR kodlu başvuru formu
--  * Her iş ortağının mevcut "yonlendirme_kodu" QR bağlantısında kullanılır:
--    /basvuru/<kod>
--  * Giriş gerektirmeyen formdan gelen başvuru, o iş ortağının yönlendirmesi
--    olarak (kaynak = 'berber') aday havuzuna düşer; komisyon akışı aynıdır.
--  * KVKK açık rıza zamanı saklanır.
--  * Kötüye kullanıma karşı IP (özet) ve kod başına saatlik sınır.
-- 011 (aday analizi) ve 012 (teklif kalemleri, döviz) sonrasında uygulanır; onlara bağımlı değildir.
-- =====================================================================

alter table public.musteriler
  add column if not exists qr_basvurusu boolean not null default false,
  add column if not exists kvkk_onay_tarihi timestamptz;

-- Hız sınırı kayıtları (yalnızca sunucu fonksiyonları kullanır; RLS kapalı erişim)
create table if not exists public.qr_basvuru_kayitlari (
  id            bigint generated always as identity primary key,
  ip_ozeti      text not null,
  is_ortagi_id  uuid references public.is_ortaklari (id) on delete cascade,
  created_at    timestamptz not null default now()
);
create index if not exists qr_basvuru_kayitlari_ip on public.qr_basvuru_kayitlari (ip_ozeti, created_at desc);
create index if not exists qr_basvuru_kayitlari_ortak on public.qr_basvuru_kayitlari (is_ortagi_id, created_at desc);
alter table public.qr_basvuru_kayitlari enable row level security;
revoke all on public.qr_basvuru_kayitlari from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Formun üst kısmı için iş ortağının görünen adı (giriş gerektirmez).
-- Yalnızca işletme adı ve geçerlilik döner; başka bilgi açılmaz.
-- ---------------------------------------------------------------------
create or replace function public.qr_ortak_bilgisi(p_kod text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('ad', coalesce(o.isletme_adi, o.ad_soyad),
                            'gecerli', o.durum in ('aktif', 'davet_bekliyor'))
  from public.is_ortaklari o
  where o.yonlendirme_kodu = nullif(trim(p_kod), '')
$$;

-- ---------------------------------------------------------------------
-- QR başvurusu. Yalnızca sunucu (service_role) çağırır; IP sunucuda
-- belirlenir ve burada özetlenerek saklanır.
-- Dönüş: {durum: 'alindi' | 'gecersiz_kod' | 'cok_fazla'}
-- Mükerrer telefon da 'alindi' döner (kayıt varlığı dışarı sızdırılmaz),
-- mevcut kaydın sorumlusuna ve yöneticilere uyarı gider.
-- ---------------------------------------------------------------------
create or replace function public.qr_basvuru(
  p_kod text,
  p_ad_soyad text,
  p_telefon text,
  p_talep text default null,
  p_zaman text default null,
  p_not text default null,
  p_kvkk boolean default false,
  p_ip text default null
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  o public.is_ortaklari;
  v_ip text := encode(sha256(convert_to(coalesce(nullif(trim(p_ip), ''), 'bilinmiyor'), 'UTF8')), 'hex');
  v_mevcut public.musteriler;
  v_yeni public.musteriler;
  v_ad text := left(regexp_replace(trim(coalesce(p_ad_soyad, '')), '\s+', ' ', 'g'), 120);
  v_tel text := left(trim(coalesce(p_telefon, '')), 30);
  v_talep text := left(nullif(trim(p_talep), ''), 60);
  v_zaman text := left(nullif(trim(p_zaman), ''), 60);
  v_not text := left(nullif(trim(p_not), ''), 1000);
  v_metin text;
begin
  if not coalesce(p_kvkk, false) then
    raise exception 'Kişisel verilerin işlenmesine onay vermeniz gerekir.';
  end if;
  if length(v_ad) < 3 or public.telefon_normallestir(v_tel) is null then
    raise exception 'Ad soyad ve geçerli bir telefon numarası girin.';
  end if;

  select * into o from public.is_ortaklari where yonlendirme_kodu = nullif(trim(p_kod), '');
  if not found or o.durum not in ('aktif', 'davet_bekliyor') then
    return jsonb_build_object('durum', 'gecersiz_kod');
  end if;

  -- Eski kayıtları temizle, sınırları uygula: aynı IP saatte 5, aynı kod saatte 30.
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
                                 qr_basvurusu, kvkk_onay_tarihi, olusturan_id)
  values (v_ad, v_tel, v_talep, 'berber', o.id, false, true, now(), null)
  returning * into v_yeni;

  insert into public.satis_surecleri (musteri_id, sorumlu_id, hizmet)
  values (v_yeni.id, null, v_talep);
  insert into public.aktiviteler (musteri_id, kullanici_id, tur, aciklama)
  values (v_yeni.id, null, 'musteri',
          'QR kod başvurusu: ' || v_yeni.ad_soyad || ' (' || coalesce(o.isletme_adi, o.ad_soyad) || ' yönlendirdi)');

  v_metin := concat_ws(E'\n',
    'QR başvuru formundan:',
    case when v_talep is not null then 'İlgilendiği işlem: ' || v_talep end,
    case when v_zaman is not null then 'Ne zaman düşünüyor: ' || v_zaman end,
    case when v_not is not null then 'Müşteri notu: ' || v_not end);
  if v_talep is not null or v_zaman is not null or v_not is not null then
    insert into public.musteri_notlari (musteri_id, kullanici_id, metin, ozel)
    values (v_yeni.id, null, v_metin, true);
  end if;

  insert into public.bildirimler (kullanici_id, baslik, icerik, baglanti)
  select id, 'Yeni müşteri adayı havuza düştü',
         coalesce(o.isletme_adi, o.ad_soyad) || ' QR kodu ile yönlendirdi', '/musteri-adaylari'
  from public.profiller where aktif and rol = 'satis_yoneticisi';
  if o.kullanici_id is not null then
    insert into public.bildirimler (kullanici_id, baslik, icerik, baglanti)
    values (o.kullanici_id, 'QR kodunuzla yeni başvuru',
            public.ad_kisalt(v_yeni.ad_soyad) || ' QR kodunuzla başvurdu. Satış ekibi iletişime geçecek.', '/');
  end if;

  return jsonb_build_object('durum', 'alindi');
end $$;

-- ---------------------------------------------------------------------
-- QR kodu yenileme (eski QR geçersiz olur). Yalnızca yöneticiler.
-- ---------------------------------------------------------------------
create or replace function public.yonlendirme_kodu_yenile(p_ortak uuid)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_kod text;
begin
  if not public.yonetici_mi() then
    raise exception 'Bu işlem yalnızca yöneticilere açıktır.';
  end if;
  update public.is_ortaklari
     set yonlendirme_kodu = substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)
   where id = p_ortak
  returning yonlendirme_kodu into v_kod;
  if v_kod is null then
    raise exception 'İş ortağı bulunamadı.';
  end if;
  return v_kod;
end $$;

-- ---------------------------------------------------------------------
-- Yönetici ana sayfası: hangi iş ortağı hangi müşteriyi yönlendirdi.
-- ---------------------------------------------------------------------
create or replace function public.ortak_yonlendirmeleri(p_baslangic date default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_bas timestamptz := coalesce(p_baslangic::timestamp at time zone 'Europe/Istanbul',
                                date_trunc('month', now() at time zone 'Europe/Istanbul') at time zone 'Europe/Istanbul');
begin
  if not public.yonetici_mi() then
    raise exception 'Yetkisiz erişim.';
  end if;
  return jsonb_build_object(
    'toplam', (select count(*) from public.musteriler
                where is_ortagi_id is not null and durum <> 'birlesik' and created_at >= v_bas),
    'qr', (select count(*) from public.musteriler
            where is_ortagi_id is not null and qr_basvurusu and durum <> 'birlesik' and created_at >= v_bas),
    'liste', coalesce((select jsonb_agg(x order by x.created_at desc) from (
      select m.id, m.musteri_no, m.ad_soyad, m.created_at, m.qr_basvurusu as qr,
             m.is_ortagi_id, coalesce(o.isletme_adi, o.ad_soyad) as ortak,
             p.ad_soyad as sorumlu,
             (select a.ad from public.satis_surecleri s join public.satis_asamalari a on a.id = s.asama_id
               where s.musteri_id = m.id order by s.acik desc, s.created_at desc limit 1) as asama
      from public.musteriler m
      join public.is_ortaklari o on o.id = m.is_ortagi_id
      left join public.profiller p on p.id = m.sorumlu_id
      where m.durum <> 'birlesik' and m.created_at >= v_bas
      order by m.created_at desc limit 10) x), '[]'::jsonb)
  );
end $$;

-- Yetkiler
revoke execute on function public.qr_ortak_bilgisi(text) from public;
revoke execute on function public.qr_basvuru(text, text, text, text, text, text, boolean, text) from public, anon, authenticated;
revoke execute on function public.yonlendirme_kodu_yenile(uuid) from public, anon;
revoke execute on function public.ortak_yonlendirmeleri(date) from public, anon;
grant execute on function public.qr_ortak_bilgisi(text) to anon, authenticated, service_role;
grant execute on function public.qr_basvuru(text, text, text, text, text, text, boolean, text) to service_role;
grant execute on function public.yonlendirme_kodu_yenile(uuid) to authenticated;
grant execute on function public.ortak_yonlendirmeleri(date) to authenticated;
grant all on public.qr_basvuru_kayitlari to service_role;
