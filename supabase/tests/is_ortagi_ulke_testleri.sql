-- İş ortağı ülke alanı testleri.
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
-- Ülke verilmezse Türkiye
select is_ortagi_olustur('Makas Berber', 'Ali Usta', '0542 000 00 01', p_sehir => 'İstanbul', p_ilce => 'Kadıköy', p_model => 'sabit', p_tutar => 1000);
-- Yurt dışı; küçük harf kod büyütülür, ilçe isteğe bağlı
select is_ortagi_olustur('Berlin Barber', 'Hans', '0543 000 00 02', p_sehir => 'Berlin', p_model => 'sabit', p_tutar => 1000, p_ulke => 'de');
do $$
begin
  if (select ulke from is_ortagi_listesi where ad = 'Makas Berber') <> 'TR' then raise exception 'varsayılan ülke TR olmalı'; end if;
  if (select ulke from is_ortagi_listesi where ad = 'Berlin Barber') <> 'DE' then raise exception 'ülke DE olmalı'; end if;
  begin
    perform is_ortagi_olustur('Hatalı', 'X', '0544 000 00 03', p_model => 'sabit', p_tutar => 1, p_ulke => 'Almanya');
    raise exception 'geçersiz ülke kabul edildi';
  exception when raise_exception then
    if sqlerrm <> 'Geçerli bir ülke seçin.' then raise; end if;
  end;
  -- Düzenleme ekranı tabloyu doğrudan günceller
  update is_ortaklari set ulke = 'GB' where isletme_adi = 'Berlin Barber';
  if (select ulke from is_ortagi_listesi where ad = 'Berlin Barber') <> 'GB' then raise exception 'ülke güncellenemedi'; end if;
  begin
    update is_ortaklari set ulke = 'gb' where isletme_adi = 'Berlin Barber';
    raise exception 'küçük harf kod kabul edildi';
  exception when check_violation then null;
  end;
end $$;
reset role;
select 'is_ortagi_ulke: tamam';
