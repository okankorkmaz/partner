-- 029: Çok klinikli yapı (Aşama 1: veri ayrımı)
--
-- Her klinik (kiracı) yalnızca kendi verisini görür. Yöntem:
--   1) klinikler tablosu; bugünkü tüm veri 1 numaralı kliniğe (Fynda) atanır.
--   2) Kiracı tablolarına klinik_id eklenir. Her tabloda KISITLAYICI (restrictive) bir RLS kuralı
--      "klinik_id = aktif_klinik()" şartını mevcut kuralların ÜSTÜNE ekler. Klinik içindeki
--      mevcut kurallar (ana yönetici tümünü, diğerleri kendi kayıtlarını görür) aynen kalır.
--   3) SECURITY DEFINER fonksiyonlar bugüne kadar RLS'yi tamamen atlıyordu. Artık "crm_sahibi"
--      adlı, RLS'yi atlayamayan bir rolün sahipliğine geçerler: kullanıcı kurallarını yine atlarlar
--      (crm_sahibi için serbest kural) ama klinik sınırını atlayamazlar.
--   4) Oturumsuz çağrılar (QR formu, partner başvurusu, servis anahtarı) için klinik,
--      işlem başında "crm.klinik" oturum ayarına yazılır; aktif_klinik() oturum yoksa onu okur.
--   5) Platform yöneticisi (okan) klinikleri görür ama başka kliniklerin hasta verisini GÖRMEZ
--      (kullanıcı kararı, 2026-12-19).
--
-- Canlıya uygulamadan önce yedek alın. Tek işlemde çalışır; hata olursa hiçbir şey değişmez.

begin;

-- ---------------------------------------------------------------- klinikler
create table public.klinikler (
  id           uuid primary key default gen_random_uuid(),
  kod          text not null unique check (kod ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$'),
  ad           text not null check (length(trim(ad)) between 2 and 120),
  durum        text not null default 'aktif' check (durum in ('deneme', 'aktif', 'askida', 'kapali')),
  deneme_bitis timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create trigger klinikler_guncellenme before update on public.klinikler
  for each row execute function public.guncellenme_zamani();

-- Bugünkü veri: 1 numaralı klinik (sabit kimlik, tüm ortamlarda aynı).
insert into public.klinikler (id, kod, ad)
values ('00000000-0000-4000-8000-000000000001', 'fynda',
        coalesce((select nullif(trim(deger ->> 'marka'), '') from public.ayarlar where anahtar = 'sirket'), 'Fynda Clinic'));

-- ---------------------------------------------------------------- profiller
alter table public.profiller
  add column klinik_id uuid references public.klinikler (id),
  add column platform_yoneticisi boolean not null default false;
-- Geri doldurma sırasında tetikleyiciler kapatılır (yüzlerce gereksiz denetim kaydı açılmasın).
alter table public.profiller disable trigger user;
update public.profiller set klinik_id = '00000000-0000-4000-8000-000000000001';
-- Platform yöneticisi: okan (klinikleri ve abonelikleri yönetir, diğer kliniklerin hasta verisini görmez).
update public.profiller set platform_yoneticisi = true where lower(kullanici_adi) = 'okan';
alter table public.profiller enable trigger user;
create index profiller_klinik on public.profiller (klinik_id);

-- Oturumdaki kullanıcının kliniği. Oturum yoksa (QR formu, servis anahtarı) işlemin
-- başında yazılan crm.klinik ayarı kullanılır. Oturum varken bu ayar dikkate alınmaz;
-- kliniği olmayan kullanıcı hiçbir kliniğin verisini göremez.
create or replace function public.aktif_klinik()
returns uuid language sql stable security definer set search_path = public as $$
  select case
    when auth.uid() is not null then (select klinik_id from public.profiller where id = auth.uid() and aktif)
    else coalesce(nullif(current_setting('crm.klinik', true), '')::uuid,
                  -- Oturumsuz ve bağlamsız çağrı: sistemde tek klinik varsa o (bugünkü davranış korunur).
                  (select (array_agg(id))[1] from public.klinikler having count(*) = 1))
  end
$$;

create or replace function public.platform_yoneticisi_mi()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select platform_yoneticisi from public.profiller where id = auth.uid() and aktif), false)
$$;

-- ---------------------------------------------------------------- crm_sahibi rolü
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'crm_sahibi') then
    create role crm_sahibi nologin nobypassrls;
  end if;
end $$;
grant crm_sahibi to postgres;
grant authenticated to crm_sahibi;
grant usage, create on schema public to crm_sahibi;
grant all on all tables in schema public to crm_sahibi;
grant all on all sequences in schema public to crm_sahibi;
grant execute on all functions in schema public to crm_sahibi;
alter default privileges in schema public grant all on tables to crm_sahibi;
alter default privileges in schema public grant all on sequences to crm_sahibi;
alter default privileges in schema public grant execute on functions to crm_sahibi;

-- ---------------------------------------------------------------- klinik bağlamı tetikleyicisi
-- Yeni satıra klinik_id verilmemişse oturumdaki klinik yazılır. Oturumsuz işlemde (servis
-- anahtarı) satırın kliniği crm.klinik'e yazılır; böylece ardından çalışan tetikleyiciler
-- (bildirim, denetim, geçmiş) aynı kliniğe kayıt açar. Oturumdaki kullanıcı satırı başka
-- kliniğe taşıyamaz.
create or replace function public.klinik_baglami()
returns trigger language plpgsql set search_path = public as $$
declare
  v_klinik uuid;
begin
  if tg_op = 'DELETE' then
    v_klinik := old.klinik_id;
  else
    if new.klinik_id is null then
      -- Sistemde tek klinik varken (bugünkü durum) eski kod yolları kliniği vermeden de çalışır.
      new.klinik_id := coalesce(public.aktif_klinik(),
                                (select (array_agg(id))[1] from public.klinikler having count(*) = 1));
    end if;
    if tg_op = 'UPDATE' and new.klinik_id is distinct from old.klinik_id
       and old.klinik_id is not null and auth.uid() is not null then
      raise exception 'Kayıt başka bir kliniğe taşınamaz.';
    end if;
    v_klinik := new.klinik_id;
  end if;
  if auth.uid() is null and v_klinik is not null then
    perform set_config('crm.klinik', v_klinik::text, true);
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;

-- ---------------------------------------------------------------- kiracı tabloları
do $$
declare
  t text;
  -- hiz_siniri ve giris_denemeleri bilinçli olarak klinik dışı (IP / e-posta bazlı genel sınırlar).
  tablolar text[] := array[
    'ai_gorsel_kayitlari', 'aktiviteler', 'asama_gecmisi', 'ayarlar', 'bildirimler', 'davetler',
    'denetim_kayitlari', 'destek_talepleri', 'doktorlar', 'etiketler', 'gorev_hatirlatmalari',
    'gorev_yorumlari', 'gorevler', 'gorusmeler', 'is_ortagi_subeleri', 'is_ortaklari',
    'komisyon_anlasmalari', 'komisyon_odemeleri', 'komisyonlar', 'musteri_etiketleri',
    'musteri_notlari', 'musteri_ozel_alanlari', 'musteriler', 'odeme_kalemleri',
    'ortak_adayi_gecmisi', 'ortak_adaylari', 'qr_basvuru_kayitlari', 'randevu_turleri', 'randevular',
    'riza_kayitlari', 'satis_asamalari', 'satis_surecleri', 'sifre_talepleri', 'tahsilatlar',
    'teklif_kalemleri', 'teklif_surumleri', 'teklifler'];
begin
  foreach t in array tablolar loop
    execute format('alter table public.%I add column klinik_id uuid references public.klinikler (id)', t);
    -- Geri doldurma sırasında tetikleyiciler kapalı (denetim, koruma, güncellenme zamanı).
    execute format('alter table public.%I disable trigger user', t);
    execute format('update public.%I set klinik_id = %L', t, '00000000-0000-4000-8000-000000000001');
    execute format('alter table public.%I enable trigger user', t);
    execute format('alter table public.%I alter column klinik_id set default public.aktif_klinik()', t);
    -- Denetim kaydı, henüz kliniği atanmamış bir kullanıcı için de yazılabilmeli.
    if t <> 'denetim_kayitlari' then
      execute format('alter table public.%I alter column klinik_id set not null', t);
    end if;
    execute format('create index %I on public.%I (klinik_id)', t || '_klinik', t);
  end loop;

  foreach t in array tablolar || array['profiller'] loop
    execute format('create trigger a0_klinik_baglami before insert or update or delete on public.%I
                    for each row execute function public.klinik_baglami()', t);
    execute format('create policy klinik_siniri on public.%I as restrictive for all
                    using (klinik_id = (select public.aktif_klinik()))
                    with check (klinik_id = (select public.aktif_klinik()))', t);
    execute format('create policy crm_sahibi_erisim on public.%I for all to crm_sahibi
                    using (true) with check (true)', t);
  end loop;
end $$;

-- Satış süreci aşaması: varsayılan değer (asama_id = 1) 1 numaralı kliniğin aşamasıdır.
-- Başka kliniğin aşaması gelirse aynı sıradaki kendi aşamasıyla değiştirilir.
create or replace function public.surec_klinik_asamasi()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.asama_id is null or not exists (select 1 from public.satis_asamalari
                                          where id = new.asama_id and klinik_id = new.klinik_id) then
    new.asama_id := coalesce(
      (select k.id from public.satis_asamalari k
        where k.klinik_id = new.klinik_id
          and k.sira = coalesce((select a.sira from public.satis_asamalari a where a.id = new.asama_id), 1)),
      new.asama_id);
  end if;
  return new;
end $$;
create trigger a1_surec_klinik_asamasi before insert or update of asama_id on public.satis_surecleri
  for each row execute function public.surec_klinik_asamasi();
revoke all on function public.surec_klinik_asamasi() from public, anon, authenticated;

-- Klinik başına benzersiz olması gerekenler
alter table public.ayarlar drop constraint ayarlar_pkey, add primary key (klinik_id, anahtar);
alter table public.satis_asamalari drop constraint satis_asamalari_ad_key, add constraint satis_asamalari_ad_key unique (klinik_id, ad);
alter table public.etiketler drop constraint etiketler_ad_key, add constraint etiketler_ad_key unique (klinik_id, ad);
alter table public.randevu_turleri drop constraint randevu_turleri_ad_key, add constraint randevu_turleri_ad_key unique (klinik_id, ad);
alter table public.musteri_ozel_alanlari drop constraint musteri_ozel_alanlari_ad_key, add constraint musteri_ozel_alanlari_ad_key unique (klinik_id, ad);
drop index public.musteriler_telefon_tekil;
create unique index musteriler_telefon_tekil on public.musteriler (klinik_id, telefon_norm) where durum <> 'birlesik';
-- Kullanıcı adı ve e-posta şimdilik tüm platformda benzersiz kalır (giriş ekranı klinik sormaz).

-- Herkese açık bağlantılardaki (QR, partner başvurusu) kodun ait olduğu klinik.
create or replace function public.kod_klinigi(p_kod text)
returns uuid language sql stable security definer set search_path = public as $$
  select klinik_id from public.is_ortaklari where yonlendirme_kodu = nullif(trim(p_kod), '')
$$;

-- ---------------------------------------------------------------- klinikler RLS
alter table public.klinikler enable row level security;
create policy klinik_oku on public.klinikler for select
  using (id = (select public.aktif_klinik()) or (select public.platform_yoneticisi_mi()));
revoke all on public.klinikler from anon, authenticated;
grant select on public.klinikler to authenticated;
grant select on public.klinikler to crm_sahibi;

-- Platform yöneticisi yetkisi ve klinik ataması yalnızca veritabanından (SQL/servis) değiştirilir.
create or replace function public.profil_klinik_koruma()
returns trigger language plpgsql set search_path = public as $$
begin
  if auth.uid() is not null and (new.platform_yoneticisi is distinct from old.platform_yoneticisi
                                 or (old.klinik_id is not null and new.klinik_id is distinct from old.klinik_id)) then
    raise exception 'Bu alanı değiştirme yetkiniz yok.';
  end if;
  return new;
end $$;
create trigger profil_klinik_koruma before update on public.profiller
  for each row execute function public.profil_klinik_koruma();

-- ---------------------------------------------------------------- RLS yardımcıları (postgres sahipliğinde kalır)
-- Bu fonksiyonlar RLS kurallarının içinde çağrıldığı için RLS'yi atlamaya devam eder;
-- bu yüzden klinik şartı açıkça eklenir.
create or replace function public.musteri_tam_erisim(p_musteri uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select (p_musteri is null and public.yonetici_mi()) or exists (
    select 1 from public.musteriler m
     where m.id = p_musteri and m.klinik_id = public.aktif_klinik()
       and (public.yonetici_mi() or (m.sorumlu_id = auth.uid() and public.satisci_mi()))
  )
$$;

create or replace function public.aday_duzenleyebilir(p_musteri uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.aktif_rol() in ('ana_yonetici', 'yonetici', 'satis_yoneticisi')
     and (public.musteri_tam_erisim(p_musteri) or exists (
           select 1 from public.musteriler m
            where m.id = p_musteri and m.klinik_id = public.aktif_klinik()
              and m.olusturan_id = auth.uid()
              and m.created_at > now() - interval '1 hour'));
$$;

create or replace function public.ortak_adayi_yetkili(p_aday uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select (p_aday is null and public.yonetici_mi()) or exists (
    select 1 from public.ortak_adaylari a
     where a.id = p_aday and a.klinik_id = public.aktif_klinik()
       and (public.yonetici_mi() or (public.satisci_mi() and a.sorumlu_id = auth.uid()))
  )
$$;

-- benim_is_ortagi_id: is_ortaklari.kullanici_id zaten tekil ve kullanıcıya bağlı; klinik şartı yine de eklenir.
create or replace function public.benim_is_ortagi_id()
returns uuid language sql stable security definer set search_path = public as $$
  select o.id from public.is_ortaklari o
  where o.kullanici_id = auth.uid() and o.klinik_id = public.aktif_klinik() and public.aktif_rol() = 'berber'
$$;

-- ---------------------------------------------------------------- denetim (postgres sahipliğinde kalır)
create or replace function public.denetim_yaz()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_satir jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
begin
  insert into public.denetim_kayitlari (kullanici_id, islem, tablo, kayit_id, onceki, yeni, klinik_id)
  values (
    auth.uid(),
    lower(tg_op),
    tg_table_name,
    v_satir ->> 'id',
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end,
    coalesce((v_satir ->> 'klinik_id')::uuid, public.aktif_klinik())
  );
  return coalesce(new, old);
end $$;

-- ---------------------------------------------------------------- yeni kullanıcı (auth tetikleyicisi)
create or replace function public.yeni_kullanici_profili()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  ilk boolean;
  istenen_rol public.kullanici_rolu;
  v_klinik uuid;
begin
  select not exists (select 1 from public.profiller) into ilk;
  begin
    istenen_rol := (new.raw_app_meta_data ->> 'rol')::public.kullanici_rolu;
  exception when others then
    istenen_rol := null;
  end;
  begin
    v_klinik := (new.raw_app_meta_data ->> 'klinik_id')::uuid;
  exception when others then
    v_klinik := null;
  end;
  if ilk then
    v_klinik := (select id from public.klinikler order by created_at limit 1);
  end if;
  -- Klinik bilinmiyorsa: tek klinik varsa o; birden çok klinik varsa profil kliniksiz açılır,
  -- hiçbir veri göremez ve hesabı açan sunucu eylemi kliniği ayrıca yazar.
  v_klinik := coalesce(v_klinik, public.aktif_klinik(),
                       (select (array_agg(id))[1] from public.klinikler having count(*) = 1));

  insert into public.profiller (id, ad_soyad, e_posta, rol, aktif, klinik_id)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'ad_soyad', split_part(coalesce(new.email, ''), '@', 1)),
    new.email,
    case when ilk then 'ana_yonetici' else coalesce(istenen_rol, 'musteri') end,
    ilk or coalesce((new.raw_app_meta_data ->> 'aktif')::boolean, false),
    v_klinik
  );
  return new;
end $$;

-- ---------------------------------------------------------------- auth tablosuna dokunanlar (postgres)
create or replace function public.kullanici_listesi()
returns table (id uuid, ad_soyad text, e_posta text, kullanici_adi text, telefon text, rol text, aktif boolean,
               son_giris timestamptz, created_at timestamptz, is_ortagi text)
language sql stable security definer set search_path = public as $$
  select p.id, p.ad_soyad, p.e_posta, p.kullanici_adi, p.telefon, p.rol::text, p.aktif, u.last_sign_in_at, p.created_at,
         (select coalesce(o.isletme_adi, o.ad_soyad) from public.is_ortaklari o
           where o.kullanici_id = p.id and o.klinik_id = p.klinik_id limit 1)
  from public.profiller p
  join auth.users u on u.id = p.id
  where public.yonetici_mi() and p.rol <> 'musteri' and p.klinik_id = public.aktif_klinik()
  order by p.ad_soyad
$$;

create or replace function public.kullanici_sifre_baglantisi(p_kullanici uuid)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_talep uuid;
  v_eposta text;
begin
  if not public.yonetici_mi() then
    raise exception 'Şifre bağlantısı oluşturma yetkiniz yok.';
  end if;
  select coalesce(p.e_posta, u.email) into v_eposta
    from public.profiller p join auth.users u on u.id = p.id
   where p.id = p_kullanici and p.rol <> 'musteri' and p.klinik_id = public.aktif_klinik();
  if v_eposta is null then
    raise exception 'Kullanıcı bulunamadı veya e-posta adresi yok.';
  end if;
  update public.sifre_talepleri set durum = 'iptal'
   where kullanici_id = p_kullanici and durum in ('bekliyor', 'baglanti_hazir');
  insert into public.sifre_talepleri (kullanici_id, e_posta) values (p_kullanici, v_eposta) returning id into v_talep;
  return public.sifre_baglantisi_olustur(v_talep);
end $$;

-- ---------------------------------------------------------------- oturumsuz çağrılar
create or replace function public.sifre_talebi_olustur(p_e_posta text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_profil public.profiller;
  v_kimlik text := lower(trim(coalesce(p_e_posta, '')));
begin
  if v_kimlik = '' or length(v_kimlik) > 254 then return; end if;
  select * into v_profil from public.profiller
   where aktif and klinik_id is not null
     and (lower(e_posta) = v_kimlik or lower(kullanici_adi) = v_kimlik)
   limit 1;
  -- Hesabın varlığı dışarıya sızdırılmaz; sonuç her durumda aynıdır.
  if not found then return; end if;
  perform set_config('crm.klinik', v_profil.klinik_id::text, true);
  if (select count(*) from public.sifre_talepleri
       where kullanici_id = v_profil.id and created_at > now() - interval '1 hour') >= 3 then
    return;
  end if;
  update public.sifre_talepleri set durum = 'iptal'
   where kullanici_id = v_profil.id and durum in ('bekliyor', 'baglanti_hazir');
  insert into public.sifre_talepleri (kullanici_id, e_posta, klinik_id)
  values (v_profil.id, coalesce(v_profil.e_posta, v_profil.kullanici_adi), v_profil.klinik_id);
  insert into public.bildirimler (kullanici_id, baslik, icerik, baglanti, klinik_id)
  select id, 'Şifre yenileme talebi', v_profil.ad_soyad || ' şifre yenileme bağlantısı istiyor.', '/kullanicilar', klinik_id
  from public.profiller
  where aktif and rol = 'ana_yonetici' and klinik_id = v_profil.klinik_id
    and id <> v_profil.id;
end $$;

create or replace function public.qr_ortak_bilgisi(p_kod text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('ad', coalesce(o.isletme_adi, o.ad_soyad),
                            'gecerli', o.durum in ('aktif', 'davet_bekliyor') and k.durum in ('deneme', 'aktif'),
                            'klinik', coalesce(nullif(trim(s.deger ->> 'marka'), ''), k.ad),
                            'kategoriler', coalesce(a.deger -> 'kategoriler', '["sac"]'::jsonb),
                            'ai', coalesce((a.deger ->> 'ai_gorsel')::boolean, false))
  from public.is_ortaklari o
  join public.klinikler k on k.id = o.klinik_id
  left join public.ayarlar a on a.klinik_id = o.klinik_id and a.anahtar = 'estetik'
  left join public.ayarlar s on s.klinik_id = o.klinik_id and s.anahtar = 'sirket'
  where o.yonlendirme_kodu = nullif(trim(p_kod), '')
$$;

create or replace function public.ai_gorsel_izni(p_kod text, p_ip text)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_klinik uuid := public.kod_klinigi(p_kod);
  a jsonb;
  v_ip text := encode(sha256(convert_to(coalesce(nullif(trim(p_ip), ''), 'bilinmiyor'), 'UTF8')), 'hex');
  v_sinir int;
begin
  if v_klinik is null or not exists (select 1 from public.is_ortaklari
                  where yonlendirme_kodu = nullif(trim(p_kod), '') and durum in ('aktif', 'davet_bekliyor')) then
    return 'gecersiz_kod';
  end if;
  a := coalesce((select deger from public.ayarlar where klinik_id = v_klinik and anahtar = 'estetik'), '{}'::jsonb);
  v_sinir := coalesce((a ->> 'ai_gunluk_sinir')::int, 50);
  if not coalesce((a ->> 'ai_gorsel')::boolean, false) then return 'kapali'; end if;
  delete from public.ai_gorsel_kayitlari where created_at < now() - interval '2 days';
  if (select count(*) from public.ai_gorsel_kayitlari
       where ip_ozeti = v_ip and created_at > now() - interval '1 hour') >= 3 then
    return 'cok_fazla';
  end if;
  if (select count(*) from public.ai_gorsel_kayitlari
       where klinik_id = v_klinik and created_at > now() - interval '1 day') >= v_sinir then
    return 'gunluk_sinir';
  end if;
  insert into public.ai_gorsel_kayitlari (ip_ozeti, kod, klinik_id) values (v_ip, left(p_kod, 40), v_klinik);
  return 'tamam';
end $$;

-- QR başvurusu: mevcut gövde qr_basvuru_ic adıyla crm_sahibi'ye geçer; yeni qr_basvuru
-- kodun kliniğini bulup bağlamı kurar ve onu çağırır. Böylece başvuru, mükerrer telefon
-- kontrolü ve bildirimler yalnızca o kliniğin içinde kalır.
alter function public.qr_basvuru(text, text, text, text, text, text, boolean, text, text, text, smallint, text, jsonb, text[], text, text, text)
  rename to qr_basvuru_ic;

create function public.qr_basvuru(p_kod text, p_ad_soyad text, p_telefon text, p_talep text default null, p_zaman text default null,
  p_not text default null, p_kvkk boolean default false, p_ip text default null, p_cinsiyet text default null,
  p_derece text default null, p_sure smallint default null, p_kategori text default 'sac', p_detay jsonb default null,
  p_rizalar text[] default null, p_riza_surumu text default null, p_dil text default null, p_saat_dilimi text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_klinik uuid := public.kod_klinigi(p_kod);
begin
  if v_klinik is null or not exists (select 1 from public.klinikler where id = v_klinik and durum in ('deneme', 'aktif')) then
    return jsonb_build_object('durum', 'gecersiz_kod');
  end if;
  perform set_config('crm.klinik', v_klinik::text, true);
  return public.qr_basvuru_ic(p_kod, p_ad_soyad, p_telefon, p_talep, p_zaman, p_not, p_kvkk, p_ip, p_cinsiyet,
                              p_derece, p_sure, p_kategori, p_detay, p_rizalar, p_riza_surumu, p_dil, p_saat_dilimi);
end $$;

-- Partner başvurusu: hangi kliniğe ait olduğu bağlantıdaki klinik kodundan gelir.
-- Kod verilmezse 1 numaralı klinik (bugün basılı broşürlerdeki bağlantı bozulmasın diye).
alter function public.ortak_basvuru(text, text, text, text, text, text, text, text, boolean, text, text)
  rename to ortak_basvuru_ic;

create function public.ortak_basvuru(p_isletme_turu text, p_isletme_adi text, p_ad_soyad text, p_telefon text,
  p_ulke text default 'TR', p_sehir text default null, p_not text default null, p_kaynak text default null,
  p_kvkk boolean default false, p_ip text default null, p_dil text default null, p_klinik text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_klinik uuid := (select id from public.klinikler
                     where kod = coalesce(nullif(lower(trim(p_klinik)), ''), 'fynda') and durum in ('deneme', 'aktif'));
begin
  if v_klinik is null then
    raise exception 'Başvuru bağlantısı geçersiz.';
  end if;
  perform set_config('crm.klinik', v_klinik::text, true);
  return public.ortak_basvuru_ic(p_isletme_turu, p_isletme_adi, p_ad_soyad, p_telefon, p_ulke, p_sehir, p_not,
                                 p_kaynak, p_kvkk, p_ip, p_dil);
end $$;

-- ---------------------------------------------------------------- yeni klinik açma (servis anahtarı)
-- Aşama 2'deki kayıt ekranı bunu kullanacak. Satış aşamaları ve randevu türleri (iş akışı
-- bunlara sıra numarasıyla bağlı) 1 numaralı klinikten kopyalanır; ayarlar varsayılanlarla açılır.
create or replace function public.klinik_olustur(p_ad text, p_kod text, p_durum text default 'deneme', p_deneme_gun int default 14)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
  v_sablon uuid := '00000000-0000-4000-8000-000000000001';
begin
  insert into public.klinikler (ad, kod, durum, deneme_bitis)
  values (trim(p_ad), lower(trim(p_kod)), p_durum,
          case when p_durum = 'deneme' then now() + make_interval(days => greatest(p_deneme_gun, 1)) end)
  returning id into v_id;
  perform set_config('crm.klinik', v_id::text, true);

  insert into public.satis_asamalari (ad, sira, grup, aktif, klinik_id)
  select ad, sira, grup, aktif, v_id from public.satis_asamalari where klinik_id = v_sablon order by sira;
  insert into public.randevu_turleri (ad, sure_dakika, aktif, klinik_id)
  select ad, sure_dakika, aktif, v_id from public.randevu_turleri where klinik_id = v_sablon order by id;

  insert into public.ayarlar (klinik_id, anahtar, deger) values
    (v_id, 'sirket', jsonb_build_object('unvan', '', 'marka', trim(p_ad), 'vergi_dairesi', '', 'vergi_no', '',
                                        'telefon', '', 'e_posta', '', 'adres', '', 'klinikler', '[]'::jsonb)),
    (v_id, 'genel', jsonb_build_object('saat_dilimi', 'Europe/Istanbul', 'para_birimi', 'TRY', 'tarih_bicimi', 'kisa',
      'ilk_iletisim_saat', 24, 'gunluk_sahiplenme', 10, 'indirim_esigi', 15, 'teklif_gecerlilik_gun', 14,
      'komisyon_odeme_gunu', 'ilk_is_gunu', 'oturum_zaman_asimi', 30, 'giris_siniri', '5_15',
      'bildirim_aday', true, 'bildirim_tahsilat', true, 'bildirim_itiraz', true, 'bildirim_gorev', false)),
    (v_id, 'estetik', jsonb_build_object('ai_gorsel', false, 'kategoriler', jsonb_build_array('sac'), 'ai_gunluk_sinir', 50));
  return v_id;
end $$;

-- ---------------------------------------------------------------- sahiplik değişimi
-- RLS kurallarında kullanılan yardımcılar, auth şemasına dokunanlar, oturumsuz giriş/QR
-- fonksiyonları ve denetim tetikleyicisi postgres'te kalır (yukarıda klinik şartı açıkça eklendi).
-- Geri kalan tüm SECURITY DEFINER fonksiyonlar crm_sahibi'ye geçer ve klinik sınırına tabi olur.
do $$
declare
  f regprocedure;
  postgres_kalan text[] := array[
    'aktif_rol', 'aktif_klinik', 'platform_yoneticisi_mi', 'kod_klinigi', 'yonetici_mi', 'satisci_mi',
    'ana_yonetici_mi', 'benim_is_ortagi_id', 'musteri_tam_erisim', 'aday_duzenleyebilir', 'ortak_adayi_yetkili',
    'denetim_yaz', 'yeni_kullanici_profili', 'kullanici_listesi', 'kullanici_sifre_baglantisi',
    'kullanici_oturumlarini_kapat', 'kullanici_adi_eposta', 'sifre_talebi_olustur', 'davet_bilgisi',
    'sifre_baglantisi_bilgisi', 'giris_durumu', 'giris_basarisiz', 'giris_basarili', 'hiz_siniri_kontrol',
    'qr_ortak_bilgisi', 'ai_gorsel_izni', 'qr_basvuru', 'ortak_basvuru', 'klinik_olustur', 'surec_klinik_asamasi'];
begin
  for f in
    select p.oid::regprocedure from pg_proc p
     where p.pronamespace = 'public'::regnamespace and p.prosecdef
       and p.proname <> all (postgres_kalan)
  loop
    execute format('alter function %s owner to crm_sahibi', f);
  end loop;
end $$;

-- ---------------------------------------------------------------- çağırma yetkileri
revoke all on function public.qr_basvuru_ic(text, text, text, text, text, text, boolean, text, text, text, smallint, text, jsonb, text[], text, text, text) from public, anon, authenticated, service_role;
revoke all on function public.ortak_basvuru_ic(text, text, text, text, text, text, text, text, boolean, text, text) from public, anon, authenticated, service_role;
revoke all on function public.qr_basvuru(text, text, text, text, text, text, boolean, text, text, text, smallint, text, jsonb, text[], text, text, text) from public, anon, authenticated;
grant execute on function public.qr_basvuru(text, text, text, text, text, text, boolean, text, text, text, smallint, text, jsonb, text[], text, text, text) to service_role;
revoke all on function public.ortak_basvuru(text, text, text, text, text, text, text, text, boolean, text, text, text) from public, anon, authenticated;
grant execute on function public.ortak_basvuru(text, text, text, text, text, text, text, text, boolean, text, text, text) to service_role;
revoke all on function public.klinik_olustur(text, text, text, int) from public, anon, authenticated;
grant execute on function public.klinik_olustur(text, text, text, int) to service_role;
revoke all on function public.kod_klinigi(text) from public, anon, authenticated;
revoke all on function public.klinik_baglami() from public, anon, authenticated;
revoke all on function public.profil_klinik_koruma() from public, anon, authenticated;
grant execute on function public.aktif_klinik() to authenticated, service_role, crm_sahibi;
grant execute on function public.platform_yoneticisi_mi() to authenticated, service_role, crm_sahibi;
revoke execute on function public.aktif_klinik() from anon;
revoke execute on function public.platform_yoneticisi_mi() from anon;
grant execute on all functions in schema public to crm_sahibi;

commit;
