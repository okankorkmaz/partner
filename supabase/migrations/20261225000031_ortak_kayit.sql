-- =====================================================================
-- 031: Broşür QR koduyla iş ortağı üyeliği
--  * /partner-basvuru formu artık yalnızca aday kaydı düşürmez: işletme bilgilerini
--    girer, şifresini belirler ve hesabı hemen açılır (kendi QR kodunu panelden alır).
--  * ortak_kayit: sunucunun açtığı kullanıcıya iş ortağı kaydını bağlar. Partner Adayları
--    kaydı da "İş ortağı oldu" olarak tutulur (kaynak etiketi ve KVKK onayı için).
--  * Giriş adı telefon numarasıdır (telefon_normallestir ile sadeleşmiş hâli).
--  * Komisyon anlaşması sonradan girilir. İlk anlaşma girilene kadar onaylanan satışların
--    komisyonu, ilk anlaşma kaydedildiğinde o anlaşmaya göre açılır.
-- 030 sonrasında, yeni kod yayına girmeden ÖNCE uygulanır. Eski kod çalışmaya devam eder
-- (ortak_basvuru yerinde kalır).
-- =====================================================================

begin;

-- E-postası olmayan hesaplarda (ör. telefonla açılan iş ortağı) girişte kullanılacak adres
-- profilde değil auth kaydındadır.
create or replace function public.kullanici_adi_eposta(p_kullanici_adi text)
returns text language sql stable security definer set search_path = public as $$
  select u.email::text from public.profiller p
  join auth.users u on u.id = p.id
  where lower(p.kullanici_adi) = lower(trim(p_kullanici_adi)) and p.aktif
  limit 1
$$;

-- ---------------------------------------------------------------------
-- Klinik sınırı içinde çalışan gövde (crm_sahibi)
-- ---------------------------------------------------------------------
create or replace function public.ortak_kayit_ic(
  p_kullanici uuid, p_isletme_turu text, p_isletme_adi text, p_ad_soyad text, p_telefon text,
  p_ulke text, p_sehir text, p_kaynak text, p_ip text, p_dil text
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  -- Hesap yönetici onayı beklemeden açılır. Onay istenirse 'beklemede' yapmak yeterlidir:
  -- yönetici iş ortağını "Aktif" yapana kadar QR kodu ve yönlendirme kapalı kalır.
  c_durum constant public.berber_durumu := 'aktif';
  v_ip text := encode(sha256(convert_to(coalesce(nullif(trim(p_ip), ''), 'bilinmiyor'), 'UTF8')), 'hex');
  v_tur text := case when p_isletme_turu in ('berber', 'guzellik_merkezi', 'influencer') then p_isletme_turu else 'diger' end;
  v_isletme text := left(regexp_replace(trim(coalesce(p_isletme_adi, '')), '\s+', ' ', 'g'), 120);
  v_ad text := left(regexp_replace(trim(coalesce(p_ad_soyad, '')), '\s+', ' ', 'g'), 120);
  v_tel text := left(trim(coalesce(p_telefon, '')), 30);
  v_norm text := public.telefon_normallestir(v_tel);
  v_ulke text := case when upper(trim(p_ulke)) ~ '^[A-Z]{2}$' then upper(trim(p_ulke)) else 'TR' end;
  v_sehir text := left(nullif(trim(p_sehir), ''), 80);
  v_kaynak text := left(nullif(regexp_replace(lower(trim(coalesce(p_kaynak, ''))), '[^a-z0-9-]', '', 'g'), ''), 40);
  v_dil text := case when p_dil in ('tr', 'en', 'it', 'fr', 'pl', 'de') then p_dil end;
  v_mevcut record;
  v_aday public.ortak_adaylari;
  v_ortak uuid;
  v_no integer;
begin
  if length(v_isletme) < 2 then
    raise exception 'İşletme adını yazın.';
  end if;
  if length(v_ad) < 3 or v_norm is null or length(v_norm) not between 10 and 15 then
    raise exception 'Ad soyad ve geçerli bir telefon numarası girin.';
  end if;

  -- Aynı IP saatte 5 (hasta QR formuyla ortak sayaç), kliniğin tamamında saatte 60 kayıt.
  delete from public.qr_basvuru_kayitlari where created_at < now() - interval '2 days';
  if (select count(*) from public.qr_basvuru_kayitlari
       where ip_ozeti = v_ip and created_at > now() - interval '1 hour') >= 5
     or (select count(*) from public.ortak_adaylari
          where kvkk_onay_tarihi > now() - interval '1 hour') >= 60 then
    return jsonb_build_object('durum', 'cok_fazla');
  end if;
  insert into public.qr_basvuru_kayitlari (ip_ozeti, is_ortagi_id) values (v_ip, null);

  -- Telefon zaten bir iş ortağında kayıtlı: telefon doğrulanmadığı için hesap o kayda
  -- kendiliğinden BAĞLANMAZ (yönlendirme ve komisyon bilgileri açılırdı). Ana Yöneticiye bildirilir.
  select id, coalesce(isletme_adi, ad_soyad) as ad into v_mevcut
    from public.is_ortaklari where telefon_norm = v_norm limit 1;
  if found then
    insert into public.bildirimler (kullanici_id, baslik, icerik, baglanti)
    select id, 'Partner başvurusu: mevcut iş ortağı',
           v_mevcut.ad || ' broşür QR formundan yeniden üye olmak istedi (' || v_isletme || ').', '/is-ortaklari/' || v_mevcut.id
      from public.profiller where aktif and rol = 'ana_yonetici';
    return jsonb_build_object('durum', 'kayitli');
  end if;

  insert into public.is_ortaklari (kullanici_id, ad_soyad, isletme_adi, telefon, ulke, sehir, isletme_turu, durum)
  values (p_kullanici, v_ad, v_isletme, v_tel, v_ulke, v_sehir,
          case v_tur when 'berber' then 'Berber' when 'guzellik_merkezi' then 'Güzellik merkezi'
                     when 'influencer' then 'İnfluencer / YouTuber' else 'Diğer' end, c_durum)
  returning id, ortak_no into v_ortak, v_no;
  insert into public.is_ortagi_subeleri (is_ortagi_id, ad, adres, sorumlu)
  values (v_ortak, 'Merkez', v_sehir, v_ad);

  -- Aday kaydı: daha önce başvurmuşsa o kayıt kapanır, yoksa sonuçlanmış olarak açılır.
  select * into v_aday from public.ortak_adaylari
   where telefon_norm = v_norm and asama <> 'donustu' order by created_at desc limit 1 for update;
  if found then
    update public.ortak_adaylari
       set asama = 'donustu', is_ortagi_id = v_ortak, olumsuz_nedeni = null,
           kaynak = coalesce(v_kaynak, kaynak), kvkk_onay_tarihi = now()
     where id = v_aday.id;
    if v_aday.sorumlu_id is not null then
      insert into public.bildirimler (kullanici_id, baslik, icerik, baglanti)
      values (v_aday.sorumlu_id, 'Partner adayınız iş ortağı oldu', v_isletme || ' iş ortağı olarak kaydedildi.',
              '/partner-adaylari?aday=' || v_aday.id);
    end if;
  else
    insert into public.ortak_adaylari (isletme_turu, isletme_adi, ad_soyad, telefon, ulke, sehir, kaynak,
                                       kvkk_onay_tarihi, dil, asama, is_ortagi_id)
    values (v_tur, v_isletme, v_ad, v_tel, v_ulke, v_sehir, v_kaynak, now(), v_dil, 'donustu', v_ortak)
    returning * into v_aday;
  end if;
  insert into public.ortak_adayi_gecmisi (aday_id, kullanici_id, tur, metin)
  values (v_aday.id, null, 'sistem', 'Broşür QR koduyla üye oldu: ' || v_isletme);

  insert into public.bildirimler (kullanici_id, baslik, icerik, baglanti)
  select id, 'Yeni iş ortağı üye oldu', v_isletme || ' broşür QR koduyla üye oldu. Komisyon anlaşmasını girin.',
         '/is-ortaklari/' || v_ortak || '?sekme=komisyon'
    from public.profiller where aktif and rol = 'ana_yonetici';

  return jsonb_build_object('durum', 'olusturuldu', 'id', v_ortak, 'ortak_no', v_no);
end $$;

-- ---------------------------------------------------------------------
-- Dış fonksiyon: yalnızca sunucu (service_role). Kliniği belirler, gövdeyi çağırır ve
-- yalnızca kayıt açıldıysa kullanıcıyı etkinleştirir.
-- Dönüş: {durum: 'olusturuldu' | 'kayitli' | 'cok_fazla'}. Son ikisinde sunucu kullanıcıyı siler.
-- ---------------------------------------------------------------------
create or replace function public.ortak_kayit(
  p_kullanici uuid, p_isletme_turu text, p_isletme_adi text, p_ad_soyad text, p_telefon text,
  p_ulke text default 'TR', p_sehir text default null, p_kaynak text default null,
  p_kvkk boolean default false, p_ip text default null, p_dil text default null, p_klinik text default null
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_klinik uuid := (select id from public.klinikler
                     where kod = coalesce(nullif(lower(trim(p_klinik)), ''), 'fynda') and durum in ('deneme', 'aktif'));
  v_sonuc jsonb;
begin
  if v_klinik is null then
    raise exception 'Başvuru bağlantısı geçersiz.';
  end if;
  if not coalesce(p_kvkk, false) then
    raise exception 'Kişisel verilerin işlenmesine onay vermeniz gerekir.';
  end if;
  -- Yalnızca bu iş için yeni açılmış, henüz etkin olmayan hesap bağlanabilir.
  if not exists (select 1 from public.profiller p where p.id = p_kullanici and not p.aktif
                  and not exists (select 1 from public.is_ortaklari o where o.kullanici_id = p.id)) then
    raise exception 'Hesap bulunamadı.';
  end if;
  perform set_config('crm.klinik', v_klinik::text, true);
  update public.profiller
     set klinik_id = v_klinik, rol = 'berber', e_posta = null, telefon = left(trim(p_telefon), 30),
         ad_soyad = left(regexp_replace(trim(p_ad_soyad), '\s+', ' ', 'g'), 120),
         kullanici_adi = public.telefon_normallestir(p_telefon)
   where id = p_kullanici;
  v_sonuc := public.ortak_kayit_ic(p_kullanici, p_isletme_turu, p_isletme_adi, p_ad_soyad, p_telefon,
                                   p_ulke, p_sehir, p_kaynak, p_ip, p_dil);
  if v_sonuc ->> 'durum' = 'olusturuldu' then
    update public.profiller set aktif = true where id = p_kullanici;
  end if;
  return v_sonuc;
end $$;

-- ---------------------------------------------------------------------
-- İş ortağının İLK komisyon anlaşması girildiğinde, anlaşma yokken onaylanmış satışların
-- komisyonu açılır (kurallar komisyon_surec_sonrasi ile aynıdır). Sonraki anlaşmalar
-- geçmiş satışları etkilemez; ileri tarihli ilk anlaşma da geçmişe uygulanmaz.
-- ---------------------------------------------------------------------
create or replace function public.komisyon_ilk_anlasma_sonrasi()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.model = 'komisyonsuz' or new.baslangic > (now() at time zone 'Europe/Istanbul')::date
     or exists (select 1 from public.komisyon_anlasmalari where is_ortagi_id = new.is_ortagi_id and id <> new.id) then
    return new;
  end if;
  insert into public.komisyonlar (is_ortagi_id, musteri_id, anlasma_id, surec_id, tutar, para_birimi, durum, hak_edis_tarihi)
  select new.is_ortagi_id, x.musteri_id, new.id, x.surec_id, x.tutar, new.para_birimi,
         (case when x.hak then 'hak_edildi' else 'bekleyen' end)::public.komisyon_durumu,
         case when x.hak then now() end
    from (
      select s.id as surec_id, s.musteri_id,
             case when new.model = 'yuzde' then round(coalesce(t.fiyat, 0) * new.yuzde / 100, 2) else new.tutar end as tutar,
             case when coalesce(new.hak_edis_kosulu, 'islem_tamamlandi') = 'islem_tamamlandi' then a.sira >= 11
                  else exists (select 1 from public.tahsilatlar th where th.musteri_id = s.musteri_id and th.durum = 'onaylandi') end as hak
        from public.satis_surecleri s
        join public.musteriler m on m.id = s.musteri_id and m.is_ortagi_id = new.is_ortagi_id and m.kaynak = 'berber'
        join public.satis_asamalari a on a.id = s.asama_id and a.sira >= 9 and a.grup <> 'kayip'
        left join lateral (
          select case when tk.para_birimi = new.para_birimi then tk.son_fiyat
                      when new.para_birimi = 'TRY' then tk.tl_karsiligi end as fiyat
            from public.teklifler tk where tk.surec_id = s.id and tk.durum <> 'taslak'
           order by tk.versiyon desc limit 1) t on true
       where not exists (select 1 from public.komisyonlar k where k.surec_id = s.id and k.durum <> 'iptal')
    ) x
   where coalesce(x.tutar, 0) > 0;
  return new;
end $$;
drop trigger if exists komisyon_anlasmalari_ilk on public.komisyon_anlasmalari;
create trigger komisyon_anlasmalari_ilk after insert on public.komisyon_anlasmalari
  for each row execute function public.komisyon_ilk_anlasma_sonrasi();

-- ---------------------------------------------------------------------
-- Sahiplik ve yetkiler
-- ---------------------------------------------------------------------
alter function public.ortak_kayit_ic(uuid, text, text, text, text, text, text, text, text, text) owner to crm_sahibi;
alter function public.komisyon_ilk_anlasma_sonrasi() owner to crm_sahibi;
revoke all on function public.ortak_kayit_ic(uuid, text, text, text, text, text, text, text, text, text) from public, anon, authenticated, service_role;
revoke all on function public.komisyon_ilk_anlasma_sonrasi() from public, anon, authenticated;
revoke all on function public.ortak_kayit(uuid, text, text, text, text, text, text, text, boolean, text, text, text) from public, anon, authenticated;
grant execute on function public.ortak_kayit(uuid, text, text, text, text, text, text, text, boolean, text, text, text) to service_role;

notify pgrst, 'reload schema';

commit;
