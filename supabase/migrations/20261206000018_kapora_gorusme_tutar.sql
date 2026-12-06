-- =====================================================================
-- Teklifte kapora tutarı ve görüşmelerde konuşulan teklif / harcama
--
-- * teklifler.kapora: "Kapora + kalan işlem günü" seçildiğinde elle girilen
--   kapora. Teklif kabul edilince ödeme planı bu tutarla kurulur; girilmemiş
--   eski tekliflerde önceki kural (%20) geçerlidir.
-- * gorusmeler: isteğe bağlı konuşulan teklif tutarı, harcama tutarı ve
--   harcama açıklaması (tek para birimiyle).
-- * Paket fiyatları artık arayüzde önerilmez; işlem fiyatı elle girilir.
--   Bunun için veritabanında değişiklik gerekmez.
-- Tekrar çalıştırmak zararsızdır.
-- =====================================================================

alter table public.teklifler
  add column if not exists kapora numeric(12, 2);
alter table public.teklifler drop constraint if exists teklifler_kapora_pozitif;
alter table public.teklifler
  add constraint teklifler_kapora_pozitif check (kapora is null or kapora > 0);

alter table public.gorusmeler
  add column if not exists teklif_tutari numeric(12, 2),
  add column if not exists harcama_tutari numeric(12, 2),
  add column if not exists harcama_aciklama text,
  add column if not exists para_birimi public.para_birimi not null default 'TRY';
alter table public.gorusmeler drop constraint if exists gorusmeler_tutar_pozitif;
alter table public.gorusmeler
  add constraint gorusmeler_tutar_pozitif
  check ((teklif_tutari is null or teklif_tutari > 0) and (harcama_tutari is null or harcama_tutari > 0));

-- ---------------------------------------------------------------------
-- Teklif kaydetme: kapora parametresi eklenir
-- ---------------------------------------------------------------------
drop function if exists public.teklif_kaydet(uuid, uuid, text, numeric, numeric, text, text, date, text, boolean, text, numeric, jsonb);
create or replace function public.teklif_kaydet(
  p_id uuid, p_musteri uuid, p_paket text, p_normal numeric, p_indirim numeric,
  p_dahil text, p_odeme text, p_gecerlilik date, p_notlar text, p_taslak boolean,
  p_para_birimi text default 'TRY', p_kur numeric default 1, p_kalemler jsonb default null,
  p_kapora numeric default null)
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
  v_kapora_var boolean := coalesce(p_odeme, '') like '%Kapora%';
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

  -- Kapora tutarı yalnızca "Kapora + kalan işlem günü" seçeneğiyle saklanır.
  if not v_kapora_var then
    p_kapora := null;
  else
    p_kapora := round(nullif(p_kapora, 0), 2);
    if p_kapora is null and not p_taslak then raise exception 'Kapora tutarını girin.'; end if;
    if p_kapora is not null and (p_kapora < 0 or p_kapora >= p_normal - p_indirim) then
      raise exception 'Kapora tutarı son fiyattan küçük olmalıdır.';
    end if;
  end if;

  v_oran := p_indirim / p_normal * 100;
  v_durum := case when p_taslak then 'taslak'
                  when v_oran > v_esik and not public.yonetici_mi() then 'onay_bekliyor'
                  else 'sunuldu' end;

  if p_id is null then
    if not public.musteri_tam_erisim(p_musteri) then raise exception 'Bu hasta için teklif oluşturma yetkiniz yok.'; end if;
    select id into v_surec from public.satis_surecleri
     where musteri_id = p_musteri and acik order by created_at desc limit 1;
    if v_surec is null then raise exception 'Hastanın açık satış süreci yok. Önce satış süreci başlatın.'; end if;
    insert into public.teklifler (musteri_id, surec_id, versiyon, paket, normal_fiyat, indirim, dahil_hizmetler,
                                  odeme_secenekleri, gecerlilik, durum, notlar, para_birimi, doviz_kuru, islem_fiyati, kapora)
    values (p_musteri, v_surec, 1, trim(p_paket), p_normal, p_indirim, nullif(trim(p_dahil), ''),
            nullif(trim(p_odeme), ''), p_gecerlilik, v_durum, nullif(trim(p_notlar), ''), v_para, p_kur, v_islem, p_kapora)
    returning * into t;
    v_ozet := 'İlk teklif: ' || t.paket || ', ' || public.para_yaz(t.normal_fiyat, t.para_birimi)
              || case when t.indirim > 0 then ', indirim ' || public.para_yaz(t.indirim, t.para_birimi) else ', indirimsiz' end
              || case when t.para_birimi <> 'TRY' then ', kur ₺' || public.kur_yaz(t.doviz_kuru) else '' end
              || case when t.kapora is not null then ', kapora ' || public.para_yaz(t.kapora, t.para_birimi) else '' end || '.';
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
      case when p_kapora is not null and t.kapora is distinct from p_kapora then 'Kapora ' || public.para_yaz(p_kapora, v_para) || ' oldu' end,
      case when p_kalemler is null and coalesce(t.dahil_hizmetler, '') <> coalesce(trim(p_dahil), '') then 'Dahil hizmetler güncellendi' end,
      case when t.gecerlilik <> p_gecerlilik then 'Geçerlilik ' || to_char(p_gecerlilik, 'DD.MM.YYYY') || ' oldu' end);
    if coalesce(v_ozet, '') = '' then v_ozet := 'Teklif yeniden kaydedildi'; end if;
    v_ozet := v_ozet || '.';
    update public.teklifler
       set paket = trim(p_paket), normal_fiyat = p_normal, indirim = p_indirim,
           dahil_hizmetler = nullif(trim(p_dahil), ''), odeme_secenekleri = nullif(trim(p_odeme), ''),
           gecerlilik = p_gecerlilik, notlar = nullif(trim(p_notlar), ''), durum = v_durum,
           para_birimi = v_para, doviz_kuru = p_kur, islem_fiyati = v_islem, kapora = p_kapora,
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
    -- Teklifte girilen kapora tutarı kullanılır; yoksa son fiyatın %20'si.
    v_kapora := coalesce(case when t.kapora > 0 and t.kapora < t.son_fiyat then t.kapora end,
                         greatest(round(t.son_fiyat * 0.2 / v_adim) * v_adim, v_adim));
    if p_plan = 'kapora' then
      insert into public.odeme_kalemleri (teklif_id, musteri_id, aciklama, tutar, para_birimi, vade) values
        (t.id, t.musteri_id, 'Kapora', v_kapora, t.para_birimi, v_bugun),
        (t.id, t.musteri_id, 'Kalan · işlem günü', t.son_fiyat - v_kapora, t.para_birimi, v_bugun + 14);
    elsif p_plan = 'taksit' then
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


revoke execute on function public.teklif_kaydet(uuid, uuid, text, numeric, numeric, text, text, date, text, boolean, text, numeric, jsonb, numeric) from public, anon;
grant execute on function public.teklif_kaydet(uuid, uuid, text, numeric, numeric, text, text, date, text, boolean, text, numeric, jsonb, numeric) to authenticated, service_role;

-- ---------------------------------------------------------------------
-- Teklif listesi: kapora sütunu (sona eklenir)
-- ---------------------------------------------------------------------
create or replace view public.teklif_listesi with (security_invoker = true) as
select t.id, t.teklif_no, t.versiyon, t.musteri_id, m.ad_soyad, m.musteri_no, t.surec_id, s.surec_no,
       t.paket, t.normal_fiyat, t.indirim, t.son_fiyat, t.para_birimi::text as para_birimi,
       t.dahil_hizmetler, t.odeme_secenekleri, t.gecerlilik, t.notlar,
       case when t.durum = 'sunuldu' and t.gecerlilik < (now() at time zone 'Europe/Istanbul')::date then 'gecersiz' else t.durum::text end as durum,
       t.olusturan_id, p.ad_soyad as hazirlayan, t.created_at, t.guncellendi,
       t.doviz_kuru, t.tl_karsiligi, t.islem_fiyati,
       coalesce((select jsonb_agg(jsonb_build_object('ad', k.ad, 'detay', k.detay, 'ucret', k.ucret) order by k.sira)
                   from public.teklif_kalemleri k where k.teklif_id = t.id), '[]'::jsonb) as kalemler,
       t.kapora
from public.teklifler t
join public.musteriler m on m.id = t.musteri_id
left join public.satis_surecleri s on s.id = t.surec_id
left join public.profiller p on p.id = t.olusturan_id;

-- ---------------------------------------------------------------------
-- Görüşme sonrası: aktivite metninde konuşulan tutarlar da yazılır
-- ---------------------------------------------------------------------
create or replace function public.gorusme_sonrasi()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_kuruldu smallint := (select id from public.satis_asamalari where sira = 3);
begin
  insert into public.aktiviteler (musteri_id, kullanici_id, tur, aciklama)
  values (new.musteri_id, new.kullanici_id, 'gorusme',
          new.tur || ' görüşmesi kaydedildi'
          || case when new.teklif_tutari is not null then ' · konuşulan teklif ' || public.para_yaz(new.teklif_tutari, new.para_birimi) else '' end
          || case when new.harcama_tutari is not null then ' · harcama ' || public.para_yaz(new.harcama_tutari, new.para_birimi) else '' end);

  if new.sonuc <> 'ulasilamadi' then
    perform set_config('crm.sistem', '1', true);
    update public.musteriler
       set ilk_iletisim_tarihi = coalesce(ilk_iletisim_tarihi, new.tarih),
           iletisim_son_tarih = null
     where id = new.musteri_id;
    update public.satis_surecleri
       set asama_id = v_kuruldu
     where musteri_id = new.musteri_id and acik
       and asama_id in (select id from public.satis_asamalari where sira in (1, 2));
    perform set_config('crm.sistem', '', true);
  end if;
  return new;
end $$;

notify pgrst, 'reload schema';
