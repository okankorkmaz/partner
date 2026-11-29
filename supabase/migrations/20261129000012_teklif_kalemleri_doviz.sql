-- =====================================================================
-- Teklif: paket kalemleri (otel, transfer, tercüman…) ve döviz desteği
--
-- * Teklif TL, EUR veya USD olarak hazırlanabilir. TL dışı tekliflerde
--   kur elle girilir (harici kur servisi yok); TL karşılığı saklanır ve
--   panolar, raporlar bu karşılıkla toplanır.
-- * Paket kalemleri ayrı tabloda tutulur. Ücreti 0 olan kalem pakete
--   dahildir, ücretli kalem işlem fiyatına eklenir:
--   normal fiyat = işlem fiyatı + ücretli kalemler.
-- * Tahsilat teklifin para birimi ve kurunu alır.
-- =====================================================================

-- Para birimi simgeli tutar metni (bildirim ve sürüm özetleri için)
create or replace function public.para_yaz(p numeric, p_para public.para_birimi)
returns text language sql immutable set search_path = public as $$
  select case p_para when 'EUR' then '€' when 'USD' then '$' else '₺' end || public.tl_sayi(p)
$$;

-- Kur metni: 37.5000 → 37,5
create or replace function public.kur_yaz(p numeric)
returns text language sql immutable set search_path = public as $$
  select replace(rtrim(rtrim(round(p, 4)::text, '0'), '.'), '.', ',')
$$;

-- ---------------------------------------------------------------------
-- Teklif alanları
-- ---------------------------------------------------------------------
alter table public.teklifler
  add column if not exists doviz_kuru numeric(12, 4) not null default 1,
  add column if not exists islem_fiyati numeric(12, 2);
alter table public.teklifler drop constraint if exists teklifler_kur_pozitif;
alter table public.teklifler drop constraint if exists teklifler_try_kur;
alter table public.teklifler
  add constraint teklifler_kur_pozitif check (doviz_kuru > 0),
  add constraint teklifler_try_kur check (para_birimi <> 'TRY' or doviz_kuru = 1);
alter table public.teklifler
  add column if not exists tl_karsiligi numeric(14, 2)
    generated always as (round((normal_fiyat - indirim) * doviz_kuru, 2)) stored;

alter table public.teklif_surumleri
  add column if not exists para_birimi public.para_birimi not null default 'TRY',
  add column if not exists doviz_kuru numeric(12, 4) not null default 1,
  add column if not exists kalemler jsonb;

alter table public.tahsilatlar
  add column if not exists doviz_kuru numeric(12, 4) not null default 1;
alter table public.tahsilatlar drop constraint if exists tahsilatlar_kur_pozitif;
alter table public.tahsilatlar
  add constraint tahsilatlar_kur_pozitif check (doviz_kuru > 0);
alter table public.tahsilatlar
  add column if not exists tl_karsiligi numeric(14, 2)
    generated always as (round(tutar * doviz_kuru, 2)) stored;
-- Var olan döviz tahsilatları teklifin kurunu alır
update public.tahsilatlar x set doviz_kuru = t.doviz_kuru
  from public.teklifler t where t.id = x.teklif_id and x.doviz_kuru <> t.doviz_kuru;

-- ---------------------------------------------------------------------
-- Paket kalemleri
-- ---------------------------------------------------------------------
create table if not exists public.teklif_kalemleri (
  id         bigint generated always as identity primary key,
  teklif_id  uuid not null references public.teklifler (id) on delete cascade,
  sira       smallint not null default 1,
  ad         text not null check (trim(ad) <> ''),
  detay      text,
  ucret      numeric(12, 2) not null default 0 check (ucret >= 0)
);
create index if not exists teklif_kalemleri_teklif on public.teklif_kalemleri (teklif_id, sira);
alter table public.teklif_kalemleri enable row level security;
-- Okuma teklifin kendi yetkisini izler; yazma yalnızca teklif_kaydet ile.
drop policy if exists teklif_kalem_oku on public.teklif_kalemleri;
create policy teklif_kalem_oku on public.teklif_kalemleri for select
  using (exists (select 1 from public.teklifler t where t.id = teklif_id));
revoke all on public.teklif_kalemleri from anon;
revoke insert, update, delete on public.teklif_kalemleri from authenticated;
grant select on public.teklif_kalemleri to authenticated;
grant all on public.teklif_kalemleri to service_role;

-- Var olan tekliflerin "Dahil hizmetler" metni pakete dahil kalemlere aktarılır
insert into public.teklif_kalemleri (teklif_id, sira, ad, ucret)
select t.id, x.n, trim(x.ad), 0
  from public.teklifler t
  cross join lateral unnest(string_to_array(t.dahil_hizmetler, ', ')) with ordinality as x(ad, n)
 where coalesce(trim(t.dahil_hizmetler), '') <> ''
   and trim(x.ad) <> ''
   and not exists (select 1 from public.teklif_kalemleri k where k.teklif_id = t.id);
update public.teklifler set islem_fiyati = normal_fiyat where islem_fiyati is null;

-- ---------------------------------------------------------------------
-- Teklif kaydetme (para birimi, kur ve kalemlerle)
-- ---------------------------------------------------------------------
drop function if exists public.teklif_kaydet(uuid, uuid, text, numeric, numeric, text, text, date, text, boolean);
create or replace function public.teklif_kaydet(
  p_id uuid, p_musteri uuid, p_paket text, p_normal numeric, p_indirim numeric,
  p_dahil text, p_odeme text, p_gecerlilik date, p_notlar text, p_taslak boolean,
  p_para_birimi text default 'TRY', p_kur numeric default 1, p_kalemler jsonb default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  t public.teklifler;
  v_surec uuid;
  v_durum public.teklif_durumu;
  v_esik numeric := public.ayar_sayi('genel', 'indirim_esigi', 15);
  v_oran numeric;
  v_ozet text;
  v_yeni_surum boolean := false;
  v_para public.para_birimi;
  v_islem numeric := p_normal;
  v_ek numeric := 0;
  v_kalemler jsonb := '[]'::jsonb;
  v_eski_kalemler jsonb;
  k jsonb;
begin
  if coalesce(trim(p_paket), '') = '' then raise exception 'Paket seçin.'; end if;
  if coalesce(p_normal, 0) <= 0 then raise exception 'İşlem fiyatı sıfırdan büyük olmalıdır.'; end if;

  -- Para birimi ve kur: TL dışı tekliflerde 1 birimin TL karşılığı elle girilir.
  begin
    v_para := coalesce(nullif(p_para_birimi, ''), 'TRY')::public.para_birimi;
  exception when others then
    raise exception 'Geçersiz para birimi.';
  end;
  if v_para = 'TRY' then
    p_kur := 1;
  elsif coalesce(p_kur, 0) <= 0 then
    raise exception 'Döviz kuru girin (1 % kaç TL).', v_para;
  end if;

  -- Paket kalemleri: ücret 0 ise pakete dahil, değilse işlem fiyatına eklenir.
  if p_kalemler is not null then
    if jsonb_typeof(p_kalemler) <> 'array' then raise exception 'Paket kalemleri geçersiz.'; end if;
    for k in select * from jsonb_array_elements(p_kalemler) loop
      continue when coalesce(trim(k ->> 'ad'), '') = '';
      if coalesce((k ->> 'ucret')::numeric, 0) < 0 then raise exception 'Kalem ücreti negatif olamaz.'; end if;
      v_kalemler := v_kalemler || jsonb_build_array(jsonb_build_object(
        'ad', trim(k ->> 'ad'), 'detay', nullif(trim(k ->> 'detay'), ''),
        'ucret', round(coalesce((k ->> 'ucret')::numeric, 0), 2)));
      v_ek := v_ek + round(coalesce((k ->> 'ucret')::numeric, 0), 2);
    end loop;
    if jsonb_array_length(v_kalemler) > 30 then raise exception 'En fazla 30 paket kalemi eklenebilir.'; end if;
    -- Eski ekranlarla uyum için "Dahil hizmetler" metni kalemlerden üretilir.
    select string_agg(x ->> 'ad' || coalesce(' (' || (x ->> 'detay') || ')', ''), ', ')
      into p_dahil from jsonb_array_elements(v_kalemler) x;
  end if;
  p_normal := v_islem + v_ek;
  p_indirim := coalesce(p_indirim, 0);
  if p_indirim < 0 or p_indirim >= p_normal then raise exception 'İndirim normal fiyattan küçük olmalıdır.'; end if;
  if p_gecerlilik is null or p_gecerlilik <= (now() at time zone 'Europe/Istanbul')::date then
    raise exception 'Geçerlilik tarihi bugünden sonra olmalıdır.';
  end if;
  if not p_taslak and coalesce(trim(p_odeme), '') = '' then raise exception 'En az bir ödeme seçeneği seçin.'; end if;

  v_oran := p_indirim / p_normal * 100;
  v_durum := case when p_taslak then 'taslak'
                  when v_oran > v_esik and not public.yonetici_mi() then 'onay_bekliyor'
                  else 'sunuldu' end;

  if p_id is null then
    if not public.musteri_tam_erisim(p_musteri) then raise exception 'Bu müşteri için teklif oluşturma yetkiniz yok.'; end if;
    select id into v_surec from public.satis_surecleri
     where musteri_id = p_musteri and acik order by created_at desc limit 1;
    if v_surec is null then raise exception 'Müşterinin açık satış süreci yok. Önce satış süreci başlatın.'; end if;
    insert into public.teklifler (musteri_id, surec_id, versiyon, paket, normal_fiyat, indirim, dahil_hizmetler,
                                  odeme_secenekleri, gecerlilik, durum, notlar, para_birimi, doviz_kuru, islem_fiyati)
    values (p_musteri, v_surec, 1, trim(p_paket), p_normal, p_indirim, nullif(trim(p_dahil), ''),
            nullif(trim(p_odeme), ''), p_gecerlilik, v_durum, nullif(trim(p_notlar), ''), v_para, p_kur, v_islem)
    returning * into t;
    v_ozet := 'İlk teklif: ' || t.paket || ', ' || public.para_yaz(t.normal_fiyat, t.para_birimi)
              || case when t.indirim > 0 then ', indirim ' || public.para_yaz(t.indirim, t.para_birimi) else ', indirimsiz' end
              || case when t.para_birimi <> 'TRY' then ', kur ₺' || public.kur_yaz(t.doviz_kuru) else '' end || '.';
  else
    select * into t from public.teklifler where id = p_id for update;
    if not found or not public.musteri_tam_erisim(t.musteri_id) then raise exception 'Teklif bulunamadı.'; end if;
    if t.durum not in ('taslak', 'sunuldu', 'onay_bekliyor') then raise exception 'Kabul, ret veya süresi dolmuş teklif düzenlenemez.'; end if;
    v_yeni_surum := t.durum <> 'taslak';
    select coalesce(jsonb_agg(jsonb_build_object('ad', x.ad, 'detay', x.detay, 'ucret', x.ucret) order by x.sira), '[]'::jsonb)
      into v_eski_kalemler from public.teklif_kalemleri x where x.teklif_id = t.id;
    v_ozet := concat_ws('; ',
      case when t.paket <> trim(p_paket) then 'Paket ' || trim(p_paket) || ' olarak değişti' end,
      case when t.para_birimi <> v_para then 'Para birimi ' || v_para::text || ' oldu' end,
      case when t.para_birimi = v_para and v_para <> 'TRY' and t.doviz_kuru <> p_kur then 'Kur ₺' || public.kur_yaz(p_kur) || ' oldu' end,
      case when t.normal_fiyat <> p_normal then 'Normal fiyat ' || public.para_yaz(p_normal, v_para) || ' oldu' end,
      case when t.indirim <> p_indirim then 'İndirim ' || public.para_yaz(p_indirim, v_para) || ' olarak güncellendi' end,
      case when p_kalemler is not null and v_eski_kalemler is distinct from v_kalemler then 'Paket kalemleri güncellendi' end,
      case when coalesce(t.odeme_secenekleri, '') <> coalesce(trim(p_odeme), '') then 'Ödeme seçenekleri güncellendi' end,
      case when p_kalemler is null and coalesce(t.dahil_hizmetler, '') <> coalesce(trim(p_dahil), '') then 'Dahil hizmetler güncellendi' end,
      case when t.gecerlilik <> p_gecerlilik then 'Geçerlilik ' || to_char(p_gecerlilik, 'DD.MM.YYYY') || ' oldu' end);
    if coalesce(v_ozet, '') = '' then v_ozet := 'Teklif yeniden kaydedildi'; end if;
    v_ozet := v_ozet || '.';
    update public.teklifler
       set paket = trim(p_paket), normal_fiyat = p_normal, indirim = p_indirim,
           dahil_hizmetler = nullif(trim(p_dahil), ''), odeme_secenekleri = nullif(trim(p_odeme), ''),
           gecerlilik = p_gecerlilik, notlar = nullif(trim(p_notlar), ''), durum = v_durum,
           para_birimi = v_para, doviz_kuru = p_kur, islem_fiyati = v_islem,
           versiyon = versiyon + case when v_yeni_surum then 1 else 0 end,
           onaylayan_id = null, onay_tarihi = null, guncellendi = now()
     where id = t.id
     returning * into t;
  end if;

  if p_kalemler is not null then
    delete from public.teklif_kalemleri where teklif_id = t.id;
    insert into public.teklif_kalemleri (teklif_id, sira, ad, detay, ucret)
    select t.id, x.n, x.v ->> 'ad', x.v ->> 'detay', (x.v ->> 'ucret')::numeric
      from jsonb_array_elements(v_kalemler) with ordinality as x(v, n);
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('ad', x.ad, 'detay', x.detay, 'ucret', x.ucret) order by x.sira), '[]'::jsonb)
    into v_kalemler from public.teklif_kalemleri x where x.teklif_id = t.id;

  if v_yeni_surum or p_id is null or not exists (select 1 from public.teklif_surumleri where teklif_id = t.id and versiyon = t.versiyon) then
    insert into public.teklif_surumleri (teklif_id, versiyon, paket, normal_fiyat, indirim, dahil_hizmetler, odeme_secenekleri, gecerlilik, ozet,
                                         para_birimi, doviz_kuru, kalemler)
    values (t.id, t.versiyon, t.paket, t.normal_fiyat, t.indirim, t.dahil_hizmetler, t.odeme_secenekleri, t.gecerlilik, v_ozet,
            t.para_birimi, t.doviz_kuru, v_kalemler);
  else
    update public.teklif_surumleri
       set paket = t.paket, normal_fiyat = t.normal_fiyat, indirim = t.indirim, dahil_hizmetler = t.dahil_hizmetler,
           odeme_secenekleri = t.odeme_secenekleri, gecerlilik = t.gecerlilik, created_at = now(),
           para_birimi = t.para_birimi, doviz_kuru = t.doviz_kuru, kalemler = v_kalemler
     where teklif_id = t.id and versiyon = t.versiyon;
  end if;

  if v_durum = 'sunuldu' then
    update public.satis_surecleri s set asama_id = (select id from public.satis_asamalari where sira = 7)
     where s.id = t.surec_id and s.acik and (select sira from public.satis_asamalari a where a.id = s.asama_id) < 7;
  elsif v_durum = 'onay_bekliyor' then
    perform public.yoneticilere_bildir('Teklif onay bekliyor',
      'TKL-' || lpad(t.teklif_no::text, 4, '0') || ' %' || to_char(v_oran, 'FM990D0') || ' indirimle onayınızı bekliyor.', '/teklif-ve-odemeler');
  end if;

  return jsonb_build_object('id', t.id, 'teklif_no', t.teklif_no, 'durum', t.durum, 'versiyon', t.versiyon);
end $$;


create or replace function public.teklif_durum(p_id uuid, p_islem text, p_plan text default 'pesin')
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  t public.teklifler;
  v_bugun date := (now() at time zone 'Europe/Istanbul')::date;
  v_kapora numeric;
  v_kalan numeric;
  v_taksit numeric;
  v_adim numeric;
begin
  select * into t from public.teklifler where id = p_id for update;
  if not found or not public.musteri_tam_erisim(t.musteri_id) then raise exception 'Teklif bulunamadı.'; end if;

  if p_islem = 'onayla' then
    if not public.yonetici_mi() then raise exception 'İndirim onayını yalnızca yöneticiler verebilir.'; end if;
    if t.durum <> 'onay_bekliyor' then raise exception 'Bu teklif onay beklemiyor.'; end if;
    update public.teklifler set durum = 'sunuldu', onaylayan_id = auth.uid(), onay_tarihi = now(), guncellendi = now() where id = p_id;
    update public.satis_surecleri s set asama_id = (select id from public.satis_asamalari where sira = 7)
     where s.id = t.surec_id and s.acik and (select sira from public.satis_asamalari a where a.id = s.asama_id) < 7;
    if t.olusturan_id is not null and t.olusturan_id <> auth.uid() then
      insert into public.bildirimler (kullanici_id, baslik, icerik, baglanti)
      values (t.olusturan_id, 'Teklif onaylandı', 'TKL-' || lpad(t.teklif_no::text, 4, '0') || ' sunulabilir.', '/teklif-ve-odemeler');
    end if;
  elsif p_islem = 'ret' then
    if t.durum not in ('sunuldu', 'onay_bekliyor', 'taslak') then raise exception 'Bu teklifin durumu değiştirilemez.'; end if;
    update public.teklifler set durum = 'ret', guncellendi = now() where id = p_id;
  elsif p_islem = 'kabul' then
    if t.durum <> 'sunuldu' then raise exception 'Yalnızca sunulmuş teklif kabul edilebilir.'; end if;
    if exists (select 1 from public.teklifler x where x.surec_id = t.surec_id and x.id <> t.id and x.durum = 'kabul') then
      raise exception 'Bu satış sürecinde kabul edilmiş başka bir teklif var.';
    end if;
    update public.teklifler set durum = 'kabul', guncellendi = now() where id = p_id;
    -- Aynı süreçteki diğer açık teklifler geçersiz olur.
    update public.teklifler set durum = 'gecersiz', guncellendi = now()
     where surec_id = t.surec_id and id <> t.id and durum in ('taslak', 'sunuldu', 'onay_bekliyor');
    update public.odeme_kalemleri set durum = 'iptal' where teklif_id = t.id and durum = 'bekliyor';
    -- Kapora yuvarlama adımı: TL için 1.000, döviz için 100
    v_adim := case when t.para_birimi = 'TRY' then 1000 else 100 end;
    if p_plan = 'kapora' then
      v_kapora := greatest(round(t.son_fiyat * 0.2 / v_adim) * v_adim, v_adim);
      insert into public.odeme_kalemleri (teklif_id, musteri_id, aciklama, tutar, para_birimi, vade) values
        (t.id, t.musteri_id, 'Kapora', v_kapora, t.para_birimi, v_bugun),
        (t.id, t.musteri_id, 'Kalan · işlem günü', t.son_fiyat - v_kapora, t.para_birimi, v_bugun + 14);
    elsif p_plan = 'taksit' then
      v_kapora := greatest(round(t.son_fiyat * 0.2 / v_adim) * v_adim, v_adim);
      v_kalan := t.son_fiyat - v_kapora;
      v_taksit := floor(v_kalan / 3);
      insert into public.odeme_kalemleri (teklif_id, musteri_id, aciklama, tutar, para_birimi, vade) values
        (t.id, t.musteri_id, 'Kapora', v_kapora, t.para_birimi, v_bugun),
        (t.id, t.musteri_id, '1. taksit', v_kalan - 2 * v_taksit, t.para_birimi, v_bugun + 30),
        (t.id, t.musteri_id, '2. taksit', v_taksit, t.para_birimi, v_bugun + 60),
        (t.id, t.musteri_id, '3. taksit', v_taksit, t.para_birimi, v_bugun + 90);
    else
      insert into public.odeme_kalemleri (teklif_id, musteri_id, aciklama, tutar, para_birimi, vade)
      values (t.id, t.musteri_id, 'Peşin ödeme', t.son_fiyat, t.para_birimi, v_bugun);
    end if;
    update public.satis_surecleri s set asama_id = (select id from public.satis_asamalari where sira = 8)
     where s.id = t.surec_id and s.acik and (select sira from public.satis_asamalari a where a.id = s.asama_id) < 8;
  else
    raise exception 'Geçersiz işlem.';
  end if;
  return jsonb_build_object('teklif_no', t.teklif_no);
end $$;


create or replace function public.tahsilat_kaydet(
  p_teklif uuid, p_tur text, p_tutar numeric, p_yontem text, p_tarih date, p_referans text,
  p_teslim_alan uuid, p_aciklama text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  t public.teklifler;
  v_kalan numeric;
  v_no integer;
  v_id uuid;
  v_kalem uuid;
begin
  select * into t from public.teklifler where id = p_teklif;
  if not found or t.durum <> 'kabul' then raise exception 'Kabul edilmiş bir teklif seçin.'; end if;
  if not public.musteri_tam_erisim(t.musteri_id) then raise exception 'Bu müşteri için tahsilat kaydetme yetkiniz yok.'; end if;
  if coalesce(p_tutar, 0) <= 0 then raise exception 'Tutar girin.'; end if;
  v_kalan := public.teklif_kalan(p_teklif);
  if p_tutar > v_kalan then
    raise exception 'Tutar kalan bakiyeyi (%) aşamaz.', public.para_yaz(v_kalan, t.para_birimi);
  end if;
  if p_yontem not in ('Nakit', 'Havale / EFT', 'Kredi kartı (fiziki POS)') then raise exception 'Ödeme yöntemi seçin.'; end if;
  if coalesce(trim(p_referans), '') = '' then raise exception 'Makbuz, dekont veya slip numarası zorunludur.'; end if;
  if p_yontem = 'Nakit' and p_teslim_alan is null then raise exception 'Nakit tahsilatta teslim alan kişi zorunludur.'; end if;
  if p_tarih is null or p_tarih > (now() at time zone 'Europe/Istanbul')::date then raise exception 'Tahsilat tarihi ileri bir tarih olamaz.'; end if;
  select id into v_kalem from public.odeme_kalemleri
   where teklif_id = p_teklif and durum not in ('odendi', 'iptal') order by vade limit 1;
  insert into public.tahsilatlar (musteri_id, odeme_kalemi_id, teklif_id, tutar, para_birimi, doviz_kuru, tarih, yontem, tur, referans, teslim_alan_id, aciklama)
  values (t.musteri_id, v_kalem, p_teklif, p_tutar, t.para_birimi, t.doviz_kuru, p_tarih, p_yontem, coalesce(p_tur, 'Ara ödeme'),
          trim(p_referans), case when p_yontem = 'Nakit' then p_teslim_alan end, nullif(trim(p_aciklama), ''))
  returning id, tahsilat_no into v_id, v_no;
  perform public.yoneticilere_bildir('Tahsilat onay bekliyor',
    'THS-' || lpad(v_no::text, 4, '0') || ' · ' || public.para_yaz(p_tutar, t.para_birimi) || ' onayınızı bekliyor.', '/teklif-ve-odemeler/tahsilatlar');
  return jsonb_build_object('id', v_id, 'tahsilat_no', v_no);
end $$;


-- Komisyon: döviz teklifte TL anlaşmanın yüzdesi TL karşılığı üzerinden
create or replace function public.komisyon_surec_sonrasi()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_sira smallint;
  v_grup public.asama_grubu;
  v_ortak uuid;
  a public.komisyon_anlasmalari;
  v_fiyat numeric;
  v_tutar numeric;
begin
  if tg_op = 'UPDATE' and new.asama_id is not distinct from old.asama_id then return new; end if;
  select sira, grup into v_sira, v_grup from public.satis_asamalari where id = new.asama_id;
  select is_ortagi_id into v_ortak from public.musteriler where id = new.musteri_id and kaynak = 'berber';
  if v_ortak is null then return new; end if;

  if v_grup = 'kayip' then
    update public.komisyonlar set durum = 'iptal', aciklama = coalesce(aciklama, 'Satış gerçekleşmedi')
     where surec_id = new.id and durum = 'bekleyen';
    return new;
  end if;

  if v_sira >= 9 and not exists (select 1 from public.komisyonlar where surec_id = new.id and durum <> 'iptal') then
    a := public.gecerli_anlasma(v_ortak, (now() at time zone 'Europe/Istanbul')::date);
    if a.id is not null and a.model <> 'komisyonsuz' then
      select case when t.para_birimi = a.para_birimi then t.son_fiyat
                  when a.para_birimi = 'TRY' then t.tl_karsiligi end
        into v_fiyat from public.teklifler t
       where t.surec_id = new.id and t.durum <> 'taslak'
       order by t.versiyon desc limit 1;
      v_tutar := case a.model
                   when 'sabit' then a.tutar
                   when 'yuzde' then round(coalesce(v_fiyat, 0) * a.yuzde / 100, 2)
                   else a.tutar end;
      if coalesce(v_tutar, 0) > 0 then
        insert into public.komisyonlar (is_ortagi_id, musteri_id, anlasma_id, surec_id, tutar, para_birimi, durum)
        values (v_ortak, new.musteri_id, a.id, new.id, v_tutar, a.para_birimi, 'bekleyen');
      end if;
    end if;
  end if;

  if v_sira >= 11 then
    update public.komisyonlar k
       set durum = 'hak_edildi', hak_edis_tarihi = now()
      from public.komisyon_anlasmalari ka
     where k.surec_id = new.id and k.durum = 'bekleyen' and ka.id = k.anlasma_id
       and coalesce(ka.hak_edis_kosulu, 'islem_tamamlandi') = 'islem_tamamlandi';
  end if;
  return new;
end $$;


-- Ana sayfa özeti: onaylı tahsilat TL karşılığıyla (dövizli tahsilatlar da dahil)
create or replace function public.ana_sayfa_ozeti(p_baslangic date default null)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_rol public.kullanici_rolu := public.aktif_rol();
  v_uid uuid := auth.uid();
  v_bas timestamptz := coalesce(p_baslangic::timestamp at time zone 'Europe/Istanbul',
                                date_trunc('month', now() at time zone 'Europe/Istanbul') at time zone 'Europe/Istanbul');
  v_yonetici boolean := public.yonetici_mi();
  v_onay smallint := (select id from public.satis_asamalari where sira = 9);
  v_ortak uuid;
  sonuc jsonb;
begin
  if v_rol is null then
    raise exception 'Yetkisiz erişim.';
  end if;

  if v_rol in ('ana_yonetici', 'yonetici', 'satis_yoneticisi') then
    with kapsam as (
      select m.* from public.musteriler m
      where m.durum <> 'birlesik' and (v_yonetici or m.sorumlu_id = v_uid)
    ),
    surecler as (
      select s.*, a.grup, a.sira from public.satis_surecleri s
      join public.satis_asamalari a on a.id = s.asama_id
      where s.musteri_id in (select id from kapsam)
    ),
    gecis as (
      select h.*, ya.sira as yeni_sira, ya.ad as yeni_ad, s.musteri_id, s.sorumlu_id
      from public.asama_gecmisi h
      join public.satis_surecleri s on s.id = h.surec_id
      join public.satis_asamalari ya on ya.id = h.yeni_asama_id
      where s.musteri_id in (select id from kapsam)
    ),
    aylar as (
      select generate_series(date_trunc('month', now() at time zone 'Europe/Istanbul') - interval '5 months',
                             date_trunc('month', now() at time zone 'Europe/Istanbul'), interval '1 month') as ay
    )
    select jsonb_build_object(
      'rol', v_rol,
      'donem_baslangic', v_bas,
      'kartlar', jsonb_build_object(
        'toplam_musteri', (select count(*) from kapsam where durum = 'aktif'),
        'donem_yeni_musteri', (select count(*) from kapsam where created_at >= v_bas),
        'havuz', (select count(*) from public.musteriler where sorumlu_id is null and durum = 'aktif'),
        'donem_yeni_aday', (select count(*) from public.musteriler where durum <> 'birlesik' and created_at >= v_bas),
        'aktif_surec', (select count(*) from surecler where acik),
        'donem_yeni_surec', (select count(*) from surecler where created_at >= v_bas),
        'donem_randevu', (select count(*) from public.randevular r
                           where r.baslangic >= v_bas and r.baslangic <= now() and r.durum <> 'iptal'
                             and (v_yonetici or r.sorumlu_id = v_uid)),
        'donem_islem', (select count(*) from public.randevular r
                         join public.randevu_turleri t on t.id = r.tur_id
                         where r.baslangic >= v_bas and r.baslangic <= now() and r.durum <> 'iptal'
                           and t.ad = 'Saç Ekimi İşlemi' and (v_yonetici or r.sorumlu_id = v_uid)),
        'aktif_is_ortagi', (select count(*) from public.is_ortaklari where durum = 'aktif'),
        'donem_yeni_is_ortagi', (select count(*) from public.is_ortaklari where created_at >= v_bas),
        'bekleyen_gorev', (select count(*) from public.gorevler g
                           where g.durum in ('yapilacak', 'devam_ediyor', 'beklemede') and not g.arsiv
                             and g.ust_gorev_id is null and (v_yonetici or g.sorumlu_id = v_uid))
      ),
      'performans', jsonb_build_object(
        'aylik', (select jsonb_agg(jsonb_build_object(
                    'ay', to_char(ay, 'YYYY-MM'),
                    'onaylanan', (select count(*) from gecis
                                   where yeni_sira = 9 and date_trunc('month', created_at at time zone 'Europe/Istanbul') = ay))
                  order by ay) from aylar),
        'donem_onaylanan', (select count(*) from gecis where yeni_sira = 9 and created_at >= v_bas),
        'donem_tahsilat', coalesce((select sum(t.tl_karsiligi) from public.tahsilatlar t
                                     where t.durum = 'onaylandi'
                                       and t.tarih >= (v_bas at time zone 'Europe/Istanbul')::date
                                       and t.musteri_id in (select id from kapsam)), 0),
        'donusum_orani', (select round(100.0 * count(*) filter (where exists (
                                      select 1 from gecis g where g.surec_id = s.id and g.yeni_sira = 9))
                                   / nullif(count(*), 0), 1)
                            from surecler s where s.created_at > now() - interval '180 days')
      ),
      'asama_dagilimi', (select jsonb_agg(jsonb_build_object(
                            'ad', a.ad, 'sira', a.sira, 'grup', a.grup,
                            'sayi', (select count(*) from surecler s where s.asama_id = a.id))
                          order by a.sira)
                         from public.satis_asamalari a where a.aktif and a.grup <> 'kayip'),
      'donem_kayip', jsonb_build_object(
        'kaybedildi', (select count(*) from gecis where yeni_ad = 'Kaybedildi' and created_at >= v_bas),
        'iptal', (select count(*) from gecis where yeni_ad = 'İptal' and created_at >= v_bas)
      ),
      'yaklasan_randevular', coalesce((
        select jsonb_agg(x order by x.baslangic) from (
          select r.id, r.musteri_id, m.ad_soyad, r.baslangic, r.durum, t.ad as tur, p.ad_soyad as sorumlu
          from public.randevular r
          join public.musteriler m on m.id = r.musteri_id
          join public.randevu_turleri t on t.id = r.tur_id
          left join public.profiller p on p.id = r.sorumlu_id
          where r.baslangic >= now() and r.durum in ('talep_edildi', 'onaylandi')
            and (v_yonetici or r.sorumlu_id = v_uid)
          order by r.baslangic limit 5
        ) x), '[]'::jsonb),
      'bekleyen_gorevler', coalesce((
        select jsonb_agg(x) from (
          select g.id, g.baslik, g.son_tarih, g.oncelik, g.musteri_id, p.ad_soyad as sorumlu
          from public.gorevler g
          left join public.profiller p on p.id = g.sorumlu_id
          where g.durum in ('yapilacak', 'devam_ediyor', 'beklemede') and not g.arsiv
            and g.ust_gorev_id is null and (v_yonetici or g.sorumlu_id = v_uid)
          order by g.son_tarih nulls last, g.created_at limit 5
        ) x), '[]'::jsonb),
      'son_islemler', coalesce((
        select jsonb_agg(x order by x.created_at desc) from (
          select a.id, a.tur, a.aciklama, a.created_at, a.musteri_id, p.ad_soyad as kullanici
          from public.aktiviteler a
          left join public.profiller p on p.id = a.kullanici_id
          where v_yonetici or a.kullanici_id = v_uid or a.musteri_id in (select id from kapsam)
          order by a.created_at desc limit 6
        ) x), '[]'::jsonb),
      'satis_yoneticileri', case when v_yonetici then coalesce((
        select jsonb_agg(x order by x.onaylanan desc, x.aktif desc) from (
          select p.id, p.ad_soyad,
                 (select count(*) from surecler s where s.sorumlu_id = p.id and s.acik) as aktif,
                 (select count(*) from gecis g where g.sorumlu_id = p.id and g.yeni_sira = 9
                    and g.created_at >= v_bas) as onaylanan,
                 coalesce((select sum(t.tl_karsiligi) from public.tahsilatlar t
                            join public.musteriler m on m.id = t.musteri_id
                           where m.sorumlu_id = p.id and t.durum = 'onaylandi'
                             and t.tarih >= (v_bas at time zone 'Europe/Istanbul')::date), 0) as tahsilat
          from public.profiller p where p.aktif and p.rol = 'satis_yoneticisi'
        ) x), '[]'::jsonb) end,
      'is_ortaklari', case when v_yonetici then coalesce((
        select jsonb_agg(x order by x.yonlendirme desc, x.satis desc) from (
          select o.id, coalesce(o.isletme_adi, o.ad_soyad) as ad,
                 (select count(*) from public.musteriler m
                   where m.is_ortagi_id = o.id and m.created_at >= v_bas and m.durum <> 'birlesik') as yonlendirme,
                 (select count(distinct g.surec_id) from gecis g
                    join public.musteriler m on m.id = g.musteri_id
                   where m.is_ortagi_id = o.id and g.yeni_sira = 9 and g.created_at >= v_bas) as satis,
                 coalesce((select sum(k.tutar) from public.komisyonlar k
                            where k.is_ortagi_id = o.id and k.durum in ('bekleyen', 'hak_edildi')
                              and k.para_birimi = 'TRY'), 0) as bekleyen_komisyon
          from public.is_ortaklari o where o.durum = 'aktif'
          order by 3 desc, 4 desc limit 4
        ) x), '[]'::jsonb) end
    ) into sonuc;
    return sonuc;
  end if;

  if v_rol = 'berber' then
    v_ortak := public.benim_is_ortagi_id();
    select jsonb_build_object(
      'rol', v_rol,
      'kartlar', jsonb_build_object(
        'toplam_yonlendirme', (select count(*) from public.musteriler where is_ortagi_id = v_ortak and durum <> 'birlesik'),
        'bu_ay_yonlendirme', (select count(*) from public.musteriler
                               where is_ortagi_id = v_ortak and created_at >= v_bas and durum <> 'birlesik'),
        'satisa_donusen', (select count(distinct s.musteri_id) from public.satis_surecleri s
                            join public.satis_asamalari a on a.id = s.asama_id
                            join public.musteriler m on m.id = s.musteri_id
                           where m.is_ortagi_id = v_ortak and a.grup in ('satis', 'kapanis')),
        'komisyon', coalesce((
          select jsonb_object_agg(para_birimi || '_' || durum, toplam) from (
            select para_birimi, durum, sum(tutar) toplam from public.komisyonlar
             where is_ortagi_id = v_ortak and durum <> 'iptal'
             group by para_birimi, durum) k), '{}'::jsonb)
      ),
      'son_yonlendirmeler', coalesce((
        select jsonb_agg(x) from (select * from public.yonlendirmelerim() limit 6) x), '[]'::jsonb),
      'yonlendirme_kodu', (select yonlendirme_kodu from public.is_ortaklari where id = v_ortak)
    ) into sonuc;
    return sonuc;
  end if;

  select jsonb_build_object(
    'rol', v_rol,
    'randevular', coalesce((
      select jsonb_agg(x order by x.baslangic) from (
        select r.id, r.baslangic, r.durum, t.ad as tur
        from public.randevular r
        join public.musteriler m on m.id = r.musteri_id
        join public.randevu_turleri t on t.id = r.tur_id
        where m.portal_kullanici_id = v_uid and r.baslangic >= date_trunc('day', now())
        order by r.baslangic limit 5) x), '[]'::jsonb),
    'asama', (select a.ad from public.satis_surecleri s
               join public.satis_asamalari a on a.id = s.asama_id
               join public.musteriler m on m.id = s.musteri_id
              where m.portal_kullanici_id = v_uid order by s.created_at desc limit 1),
    'odemeler', coalesce((
      select jsonb_agg(x order by x.vade) from (
        select o.aciklama, o.tutar, o.para_birimi, o.vade, o.durum
        from public.odeme_kalemleri o
        join public.musteriler m on m.id = o.musteri_id
        where m.portal_kullanici_id = v_uid and o.durum <> 'iptal') x), '[]'::jsonb)
  ) into sonuc;
  return sonuc;
end $$;


-- Raporlar: teklif ve tahsilat tutarları TL karşılığıyla toplanır
create or replace function public.rapor(p_tur text, p_bas date, p_bit date)
returns jsonb language plpgsql stable security invoker set search_path = public as $$
declare
  b timestamptz := (p_bas::timestamp at time zone 'Europe/Istanbul');
  e timestamptz := ((p_bit + 1)::timestamp at time zone 'Europe/Istanbul');
  uz interval := (p_bit + 1)::timestamp - p_bas::timestamp;
  ob timestamptz := b - ((p_bit + 1)::timestamp - p_bas::timestamp);
  r jsonb;
begin
  if public.aktif_rol() not in ('ana_yonetici', 'yonetici', 'satis_yoneticisi') then
    raise exception 'Raporları görüntüleme yetkiniz yok.';
  end if;

  if p_tur = 'genel' then
    select jsonb_build_object(
      'yeni_musteri', (select count(*) from public.musteriler where created_at >= b and created_at < e and durum <> 'birlesik'),
      'yeni_musteri_once', (select count(*) from public.musteriler where created_at >= ob and created_at < b and durum <> 'birlesik'),
      'onayli_satis', (select count(distinct h.surec_id) from public.asama_gecmisi h join public.satis_asamalari a on a.id = h.yeni_asama_id where a.sira = 9 and h.created_at >= b and h.created_at < e),
      'onayli_satis_once', (select count(distinct h.surec_id) from public.asama_gecmisi h join public.satis_asamalari a on a.id = h.yeni_asama_id where a.sira = 9 and h.created_at >= ob and h.created_at < b),
      'tahsilat', (select coalesce(sum(tl_karsiligi), 0) from public.tahsilatlar where durum = 'onaylandi' and tarih >= p_bas and tarih <= p_bit),
      'komisyon', (select coalesce(sum(tutar), 0) from public.komisyon_odemeleri where durum = 'odendi' and tarih >= p_bas and tarih <= p_bit),
      'komisyon_ortak', (select count(distinct is_ortagi_id) from public.komisyon_odemeleri where durum = 'odendi' and tarih >= p_bas and tarih <= p_bit),
      'aylik', (select coalesce(jsonb_agg(jsonb_build_object('ay', to_char(ay, 'YYYY-MM'), 'deger', deger) order by ay), '[]')
                  from (select date_trunc('month', g) as ay,
                               (select coalesce(sum(t.tl_karsiligi), 0) from public.tahsilatlar t where t.durum = 'onaylandi'
                                  and date_trunc('month', t.tarih) = date_trunc('month', g)) as deger
                          from generate_series(date_trunc('month', p_bit) - interval '5 months', date_trunc('month', p_bit), interval '1 month') g) z),
      'karsilastirma', jsonb_build_array(
        jsonb_build_object('ad', 'Sahiplenilen aday', 'simdi', (select count(*) from public.musteriler where sahiplenme_tarihi >= b and sahiplenme_tarihi < e), 'once', (select count(*) from public.musteriler where sahiplenme_tarihi >= ob and sahiplenme_tarihi < b)),
        jsonb_build_object('ad', 'Gerçekleşen randevu', 'simdi', (select count(*) from public.randevular where durum = 'tamamlandi' and baslangic >= b and baslangic < e), 'once', (select count(*) from public.randevular where durum = 'tamamlandi' and baslangic >= ob and baslangic < b)),
        jsonb_build_object('ad', 'Sunulan teklif', 'simdi', (select count(*) from public.teklifler where created_at >= b and created_at < e and durum <> 'taslak'), 'once', (select count(*) from public.teklifler where created_at >= ob and created_at < b and durum <> 'taslak')),
        jsonb_build_object('ad', 'Kaybedilen süreç', 'simdi', (select count(distinct h.surec_id) from public.asama_gecmisi h join public.satis_asamalari a on a.id = h.yeni_asama_id where a.grup = 'kayip' and h.created_at >= b and h.created_at < e), 'once', (select count(distinct h.surec_id) from public.asama_gecmisi h join public.satis_asamalari a on a.id = h.yeni_asama_id where a.grup = 'kayip' and h.created_at >= ob and h.created_at < b))
      )) into r;

  elsif p_tur = 'satis' then
    with ss as (select s.*, a.sira, a.grup from public.satis_surecleri s join public.satis_asamalari a on a.id = s.asama_id where s.created_at >= b and s.created_at < e)
    select jsonb_build_object(
      'acilan', (select count(*) from ss),
      'onayli', (select count(*) from ss where sira between 9 and 12),
      'kayip', (select count(*) from ss where grup = 'kayip'),
      'iptal', (select count(*) from ss s join public.satis_asamalari a on a.id = s.asama_id where a.sira = 13),
      'ort_sure', (select round(avg(extract(epoch from h.created_at - s.created_at) / 86400)) from public.asama_gecmisi h
                    join public.satis_asamalari a on a.id = h.yeni_asama_id join public.satis_surecleri s on s.id = h.surec_id
                    where a.sira = 9 and h.created_at >= b and h.created_at < e),
      'ort_tutar', (select round(avg(t.tl_karsiligi)) from public.teklifler t where t.durum = 'kabul' and t.guncellendi >= b and t.guncellendi < e),
      'huni', (select coalesce(jsonb_agg(jsonb_build_object('ad', a.ad, 'deger', (select count(*) from ss where ss.sira >= a.sira and ss.grup <> 'kayip')) order by a.sira), '[]')
                 from public.satis_asamalari a where a.sira in (1, 3, 4, 6, 7, 9)),
      'kisiler', (select coalesce(jsonb_agg(z order by z.tutar desc), '[]') from (
                    select p.ad_soyad as ad,
                           (select count(*) from public.musteriler m where m.sorumlu_id = p.id and m.sahiplenme_tarihi >= b and m.sahiplenme_tarihi < e) as aday,
                           (select count(*) from public.teklifler t where t.olusturan_id = p.id and t.created_at >= b and t.created_at < e and t.durum <> 'taslak') as teklif,
                           (select count(*) from public.teklifler t where t.olusturan_id = p.id and t.durum = 'kabul' and t.guncellendi >= b and t.guncellendi < e) as satis,
                           (select coalesce(sum(t.tl_karsiligi), 0) from public.teklifler t where t.olusturan_id = p.id and t.durum = 'kabul' and t.guncellendi >= b and t.guncellendi < e) as tutar
                    from public.profiller p where p.aktif and p.rol = 'satis_yoneticisi') z)
    ) into r;

  elsif p_tur = 'musteri' then
    select jsonb_build_object(
      'toplam', (select count(*) from public.musteriler where durum not in ('birlesik')),
      'aktif', (select count(*) from public.musteriler where durum = 'aktif'),
      'yeni', (select count(*) from public.musteriler where created_at >= b and created_at < e and durum <> 'birlesik'),
      'pasif', (select count(*) from public.musteriler where durum = 'pasif'),
      'arsiv', (select count(*) from public.musteriler where durum = 'arsiv'),
      'kaynak', (select coalesce(jsonb_agg(jsonb_build_object('ad', kaynak, 'deger', n) order by n desc), '[]')
                   from (select kaynak::text, count(*) n from public.musteriler where durum <> 'birlesik' group by kaynak) z),
      'sehir', (select coalesce(jsonb_agg(jsonb_build_object('ad', ad, 'musteri', n, 'yeni', yeni) order by n desc), '[]')
                  from (select coalesce(nullif(trim(sehir), ''), 'Belirtilmemiş') as ad, count(*) n,
                               count(*) filter (where created_at >= b and created_at < e) as yeni
                          from public.musteriler where durum <> 'birlesik' group by 1 order by 2 desc limit 8) z)
    ) into r;

  elsif p_tur = 'ortak' then
    select jsonb_build_object(
      'aktif', (select count(*) from public.is_ortaklari where durum = 'aktif'),
      'yeni', (select count(*) from public.is_ortaklari where created_at >= b and created_at < e),
      'yonlendirme', (select count(*) from public.musteriler where is_ortagi_id is not null and created_at >= b and created_at < e),
      'satis', (select count(*) from public.komisyonlar where created_at >= b and created_at < e and durum <> 'iptal'),
      'ort_komisyon', (select round(avg(tutar)) from public.komisyonlar where created_at >= b and created_at < e and durum <> 'iptal' and tutar > 0),
      'ortaklar', (select coalesce(jsonb_agg(z order by z.yonlendirme desc), '[]') from (
                     select coalesce(o.isletme_adi, o.ad_soyad) as ad,
                            (select count(*) from public.musteriler m where m.is_ortagi_id = o.id and m.created_at >= b and m.created_at < e) as yonlendirme,
                            (select count(*) from public.komisyonlar k where k.is_ortagi_id = o.id and k.created_at >= b and k.created_at < e and k.durum <> 'iptal') as satis,
                            (select coalesce(sum(k.tutar), 0) from public.komisyonlar k where k.is_ortagi_id = o.id and k.created_at >= b and k.created_at < e and k.durum <> 'iptal') as komisyon
                     from public.is_ortaklari o where o.durum <> 'sonlandirildi') z where z.yonlendirme > 0 or z.satis > 0)
    ) into r;

  elsif p_tur = 'randevu' then
    select jsonb_build_object(
      'toplam', (select count(*) from public.randevular where baslangic >= b and baslangic < e),
      'gerceklesen', (select count(*) from public.randevular where baslangic >= b and baslangic < e and durum = 'tamamlandi'),
      'gelmedi', (select count(*) from public.randevular where baslangic >= b and baslangic < e and durum = 'iptal' and iptal_nedeni = 'Müşteri gelmedi'),
      'iptal', (select count(*) from public.randevular where baslangic >= b and baslangic < e and durum = 'iptal' and coalesce(iptal_nedeni, '') <> 'Müşteri gelmedi'),
      'haftalik', (select coalesce(jsonb_agg(jsonb_build_object('hafta', to_char(h, 'YYYY-MM-DD'), 'deger',
                     (select count(*) from public.randevular r where r.baslangic >= h and r.baslangic < h + interval '7 days' and r.baslangic < e)) order by h), '[]')
                     from generate_series(b, e - interval '1 second', interval '7 days') h),
      'turler', (select coalesce(jsonb_agg(z order by z.toplam desc), '[]') from (
                   select t.ad, count(r.id) as toplam,
                          count(r.id) filter (where r.durum = 'tamamlandi') as gerceklesen,
                          count(r.id) filter (where r.durum = 'iptal' and r.iptal_nedeni = 'Müşteri gelmedi') as gelmedi,
                          count(r.id) filter (where r.durum = 'iptal' and coalesce(r.iptal_nedeni, '') <> 'Müşteri gelmedi') as iptal
                   from public.randevu_turleri t left join public.randevular r on r.tur_id = t.id and r.baslangic >= b and r.baslangic < e
                   group by t.ad) z)
    ) into r;

  elsif p_tur = 'gorev' then
    select jsonb_build_object(
      'acik', (select count(*) from public.gorevler where durum not in ('tamamlandi', 'iptal')),
      'yuksek', (select count(*) from public.gorevler where durum not in ('tamamlandi', 'iptal') and oncelik = 'yuksek'),
      'geciken', (select count(*) from public.gorevler where durum not in ('tamamlandi', 'iptal') and son_tarih < now()),
      'tamamlanan', (select count(*) from public.gorevler where durum = 'tamamlandi' and updated_at >= b and updated_at < e),
      'kisiler', (select coalesce(jsonb_agg(z order by z.acik desc), '[]') from (
                    select p.ad_soyad as ad,
                           count(g.id) filter (where g.durum not in ('tamamlandi', 'iptal')) as acik,
                           count(g.id) filter (where g.durum not in ('tamamlandi', 'iptal') and g.son_tarih < now()) as geciken,
                           count(g.id) filter (where g.durum = 'tamamlandi' and g.updated_at >= b and g.updated_at < e) as tamamlanan
                    from public.profiller p join public.gorevler g on g.sorumlu_id = p.id
                    group by p.ad_soyad) z)
    ) into r;

  elsif p_tur = 'tahsilat' then
    select jsonb_build_object(
      'onayli', (select coalesce(sum(tl_karsiligi), 0) from public.tahsilatlar where durum = 'onaylandi' and tarih between p_bas and p_bit),
      'bekleyen', (select coalesce(sum(tl_karsiligi), 0) from public.tahsilatlar where durum = 'onay_bekliyor'),
      'bekleyen_adet', (select count(*) from public.tahsilatlar where durum = 'onay_bekliyor'),
      'reddedilen', (select coalesce(sum(tl_karsiligi), 0) from public.tahsilatlar where durum = 'reddedildi' and tarih between p_bas and p_bit),
      'reddedilen_adet', (select count(*) from public.tahsilatlar where durum = 'reddedildi' and tarih between p_bas and p_bit),
      'kalan', (select coalesce(sum(public.teklif_kalan(t.id) * t.doviz_kuru), 0) from public.teklifler t where t.durum = 'kabul'),
      'yontem', (select coalesce(jsonb_agg(jsonb_build_object('ad', yontem, 'deger', n) order by n desc), '[]')
                   from (select yontem, sum(tl_karsiligi) n from public.tahsilatlar where durum = 'onaylandi' and tarih between p_bas and p_bit group by yontem) z),
      'aylik', (select coalesce(jsonb_agg(jsonb_build_object('ay', to_char(ay, 'YYYY-MM'), 'onayli', onayli, 'adet', adet, 'nakit', nakit) order by ay desc), '[]')
                  from (select date_trunc('month', tarih) ay, sum(tl_karsiligi) onayli, count(*) adet,
                               coalesce(sum(tl_karsiligi) filter (where yontem = 'Nakit'), 0) nakit
                          from public.tahsilatlar where durum = 'onaylandi' and tarih > p_bit - 180 and tarih <= p_bit group by 1) z)
    ) into r;

  elsif p_tur = 'komisyon' then
    select jsonb_build_object(
      'hak_edilen', (select coalesce(sum(tutar), 0) from public.komisyonlar where durum = 'hak_edildi'),
      'bekleyen', (select coalesce(sum(tutar), 0) from public.komisyonlar where durum = 'bekleyen'),
      'odenen', (select coalesce(sum(tutar), 0) from public.komisyon_odemeleri where durum = 'odendi' and tarih between p_bas and p_bit),
      'itiraz', (select coalesce(sum(tutar), 0) from public.komisyonlar where itiraz_acik),
      'itiraz_adet', (select count(*) from public.komisyonlar where itiraz_acik),
      'aylik', (select coalesce(jsonb_agg(jsonb_build_object('ay', to_char(ay, 'YYYY-MM'), 'deger', deger) order by ay), '[]')
                  from (select date_trunc('month', g) as ay,
                               (select coalesce(sum(o.tutar), 0) from public.komisyon_odemeleri o where o.durum = 'odendi'
                                  and date_trunc('month', o.tarih) = date_trunc('month', g)) as deger
                          from generate_series(date_trunc('month', p_bit) - interval '5 months', date_trunc('month', p_bit), interval '1 month') g) z),
      'modeller', (select coalesce(jsonb_agg(z), '[]') from (
                     select a.model::text as model, count(distinct a.id) as anlasma, count(k.id) filter (where k.durum <> 'iptal') as hak_edis,
                            coalesce(sum(k.tutar) filter (where k.durum = 'odendi'), 0) as odenen
                     from public.komisyon_anlasmalari a left join public.komisyonlar k on k.anlasma_id = a.id
                     group by a.model) z)
    ) into r;
  else
    raise exception 'Bilinmeyen rapor.';
  end if;
  return r;
end $$;


-- ---------------------------------------------------------------------
-- Görünümler (yeni sütunlar sona eklenir)
-- ---------------------------------------------------------------------
create or replace view public.teklif_listesi with (security_invoker = true) as
select t.id, t.teklif_no, t.versiyon, t.musteri_id, m.ad_soyad, m.musteri_no, t.surec_id, s.surec_no,
       t.paket, t.normal_fiyat, t.indirim, t.son_fiyat, t.para_birimi::text as para_birimi,
       t.dahil_hizmetler, t.odeme_secenekleri, t.gecerlilik, t.notlar,
       case when t.durum = 'sunuldu' and t.gecerlilik < (now() at time zone 'Europe/Istanbul')::date then 'gecersiz' else t.durum::text end as durum,
       t.olusturan_id, p.ad_soyad as hazirlayan, t.created_at, t.guncellendi,
       t.doviz_kuru, t.tl_karsiligi, t.islem_fiyati,
       coalesce((select jsonb_agg(jsonb_build_object('ad', k.ad, 'detay', k.detay, 'ucret', k.ucret) order by k.sira)
                   from public.teklif_kalemleri k where k.teklif_id = t.id), '[]'::jsonb) as kalemler
from public.teklifler t
join public.musteriler m on m.id = t.musteri_id
left join public.satis_surecleri s on s.id = t.surec_id
left join public.profiller p on p.id = t.olusturan_id;

create or replace view public.satis_panosu with (security_invoker = true) as
select s.id, s.surec_no, s.musteri_id, m.musteri_no, m.ad_soyad, s.hizmet,
       s.asama_id, a.sira, a.grup::text as grup, a.ad as asama_adi, s.acik,
       s.sorumlu_id, p.ad_soyad as sorumlu_adi,
       m.kaynak::text as kaynak, m.is_ortagi_id, coalesce(o.isletme_adi, o.ad_soyad) as is_ortagi_adi,
       t.son_fiyat as teklif_tutari, t.para_birimi::text as teklif_para_birimi,
       coalesce((select max(h.created_at) from public.asama_gecmisi h where h.surec_id = s.id),
                s.created_at) as asama_tarihi,
       s.kayip_nedeni, s.created_at,
       t.tl_karsiligi as teklif_tl_karsiligi
from public.satis_surecleri s
join public.musteriler m on m.id = s.musteri_id
join public.satis_asamalari a on a.id = s.asama_id
left join public.profiller p on p.id = s.sorumlu_id
left join public.is_ortaklari o on o.id = m.is_ortagi_id
left join lateral (
  select t.son_fiyat, t.para_birimi, t.tl_karsiligi from public.teklifler t
   where t.surec_id = s.id and t.durum <> 'taslak' order by t.versiyon desc limit 1
) t on true
where m.durum <> 'birlesik';

create or replace view public.tahsilat_listesi with (security_invoker = true) as
select x.id, x.tahsilat_no, x.tarih, x.musteri_id, m.ad_soyad, x.teklif_id, t.teklif_no, t.paket,
       x.tur, x.yontem, x.tutar, x.para_birimi::text as para_birimi, x.referans, x.aciklama,
       x.durum::text as durum, x.ret_gerekcesi, x.olusturan_id, po.ad_soyad as kaydeden,
       x.onaylayan_id, pn.ad_soyad as onaylayan, x.onay_tarihi, x.teslim_alan_id, pt.ad_soyad as teslim_alan, x.created_at,
       x.doviz_kuru, x.tl_karsiligi
from public.tahsilatlar x
join public.musteriler m on m.id = x.musteri_id
left join public.teklifler t on t.id = x.teklif_id
left join public.profiller po on po.id = x.olusturan_id
left join public.profiller pn on pn.id = x.onaylayan_id
left join public.profiller pt on pt.id = x.teslim_alan_id;

revoke all on public.teklif_listesi, public.satis_panosu, public.tahsilat_listesi from anon;
grant select on public.teklif_listesi, public.satis_panosu, public.tahsilat_listesi to authenticated;

-- Yetkiler
revoke execute on function public.para_yaz(numeric, public.para_birimi) from public, anon;
revoke execute on function public.kur_yaz(numeric) from public, anon;
grant execute on function public.kur_yaz(numeric) to authenticated;
grant execute on function public.para_yaz(numeric, public.para_birimi) to authenticated;
revoke execute on function public.teklif_kaydet(uuid, uuid, text, numeric, numeric, text, text, date, text, boolean, text, numeric, jsonb) from public, anon;
grant execute on function public.teklif_kaydet(uuid, uuid, text, numeric, numeric, text, text, date, text, boolean, text, numeric, jsonb) to authenticated;
