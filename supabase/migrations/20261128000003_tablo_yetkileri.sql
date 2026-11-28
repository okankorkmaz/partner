-- Bu Supabase projesinde tablolar Data API rollerine otomatik açılmıyor.
-- Erişim RLS politikalarıyla sınırlandığı için oturum açmış kullanıcıya tablo
-- yetkisi verilir; anonim kullanıcı tablolara hiç erişemez (yalnızca izinli RPC'ler).
grant usage on schema public to authenticated, anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
revoke all on all tables in schema public from anon;
