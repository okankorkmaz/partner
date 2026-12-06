-- Teklif kapora tutarı ve görüşme tutarları testleri.
\set ON_ERROR_STOP 1
\set QUIET 1

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000001', 'ana@test.local', '{"ad_soyad":"Ana Yönetici"}');

create or replace function pg_temp.ol(uid text) returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claim.sub', uid, false);
  execute 'set role authenticated';
end $$;
grant execute on function pg_temp.ol(text) to public;

select pg_temp.ol('00000000-0000-0000-0000-000000000001');
select musteri_olustur('Ayşe Kaya', '0532 111 22 33');

do $$
declare
  m uuid := (select id from musteriler limit 1);
  g date := (now() at time zone 'Europe/Istanbul')::date + 10;
  r jsonb;
  t uuid;
begin
  if not exists (select 1 from satis_surecleri where musteri_id = m and acik) then
    raise exception 'açık süreç yok';
  end if;
  -- Kapora seçili ama tutar yok: sunulamaz
  begin
    perform teklif_kaydet(null, m, 'FUE 4.000 greft', 100000, 0, null, 'Peşin · Kapora + kalan işlem günü', g, null, false, 'TRY', 1, '[]'::jsonb, null);
    raise exception 'kaporasız kabul edildi';
  exception when raise_exception then
    if sqlerrm <> 'Kapora tutarını girin.' then raise; end if;
  end;
  -- Kapora son fiyattan büyük olamaz
  begin
    perform teklif_kaydet(null, m, 'FUE 4.000 greft', 100000, 10000, null, 'Kapora + kalan işlem günü', g, null, false, 'TRY', 1, '[]'::jsonb, 90000);
    raise exception 'büyük kapora kabul edildi';
  exception when raise_exception then
    if sqlerrm <> 'Kapora tutarı son fiyattan küçük olmalıdır.' then raise; end if;
  end;
  -- Kapora seçili değilse tutar saklanmaz
  r := teklif_kaydet(null, m, 'FUE 4.000 greft', 100000, 0, null, 'Peşin', g, null, true, 'TRY', 1, '[]'::jsonb, 5000);
  if (select kapora from teklifler where id = (r ->> 'id')::uuid) is not null then raise exception 'peşinde kapora saklandı'; end if;
  -- Geçerli kapora
  r := teklif_kaydet(null, m, 'FUE 4.000 greft', 100000, 0, null, 'Kapora + kalan işlem günü', g, null, false, 'EUR', 37.5, '[]'::jsonb, 7500);
  t := (r ->> 'id')::uuid;
  if (select kapora from teklif_listesi where id = t) <> 7500 then raise exception 'kapora listede yok'; end if;
  perform teklif_durum(t, 'kabul', 'kapora');
  if (select tutar from odeme_kalemleri where teklif_id = t and aciklama = 'Kapora') <> 7500 then raise exception 'plan kaporası yanlış'; end if;
  if (select tutar from odeme_kalemleri where teklif_id = t and aciklama = 'Kalan · işlem günü') <> 92500 then raise exception 'kalan yanlış'; end if;

  -- Görüşmede konuşulan teklif ve harcama
  insert into gorusmeler (musteri_id, tur, sonuc, notlar, teklif_tutari, harcama_tutari, harcama_aciklama, para_birimi)
  values (m, 'Telefon', 'basarili', 'Fiyat konuşuldu', 2500, 150, 'Kargo', 'EUR');
  if not exists (select 1 from aktiviteler where musteri_id = m and aciklama = 'Telefon görüşmesi kaydedildi · konuşulan teklif €2.500 · harcama €150') then
    raise exception 'aktivite metni: %', (select string_agg(aciklama, ' | ') from aktiviteler where tur = 'gorusme');
  end if;
  begin
    insert into gorusmeler (musteri_id, tur, sonuc, harcama_tutari) values (m, 'Telefon', 'basarili', -5);
    raise exception 'negatif harcama kabul edildi';
  exception when check_violation then null;
  end;
end $$;
reset role;
select 'kapora_gorusme: tamam';
