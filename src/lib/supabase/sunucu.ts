import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { HATIRLA_CEREZI, SUPABASE_KEY, SUPABASE_URL, cerezSecenekleri } from "./ortam";

/** Sunucu bileşenleri ve sunucu eylemleri için Supabase istemcisi (RLS kullanıcı oturumuyla çalışır). */
export async function supabaseSunucu() {
  const cerezler = await cookies();
  const hatirla = cerezler.get(HATIRLA_CEREZI)?.value !== "0";
  return createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll() {
        return cerezler.getAll();
      },
      setAll(yazilacaklar) {
        try {
          yazilacaklar.forEach(({ name, value, options }) =>
            cerezler.set(name, value, cerezSecenekleri(options, hatirla)),
          );
        } catch {
          // Sunucu bileşeninden çağrıldığında çerez yazılamaz; oturum yenileme proxy'de yapılır.
        }
      },
    },
  });
}
