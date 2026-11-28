"use server";

import { createClient } from "@supabase/supabase-js";
import { supabaseSunucu } from "@/lib/supabase/sunucu";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/supabase/ortam";
import { SERVIS_EKSIK, supabaseServis } from "@/lib/supabase/servis";
import { EPOSTA_DESENI, sifreGecerli } from "@/lib/sifre";

export interface TalepDurumu {
  hata?: boolean;
  gonderildi?: boolean;
  eposta?: string;
}

/** Talep yöneticilere iletilir. Hesabın var olup olmadığı dışarıya açıklanmaz. */
export async function sifreTalebiGonder(_o: TalepDurumu, form: FormData): Promise<TalepDurumu> {
  const eposta = String(form.get("eposta") ?? "").trim();
  if (!EPOSTA_DESENI.test(eposta)) return { hata: true, eposta };
  const supabase = await supabaseSunucu();
  await supabase.rpc("sifre_talebi_olustur", { p_e_posta: eposta });
  return { gonderildi: true, eposta };
}

export interface YeniSifreDurumu {
  hata?: string;
  tamam?: boolean;
}

export async function yeniSifreKaydet(_o: YeniSifreDurumu, form: FormData): Promise<YeniSifreDurumu> {
  const token = String(form.get("token") ?? "");
  const sifre = String(form.get("sifre") ?? "");
  const tekrar = String(form.get("tekrar") ?? "");
  if (!sifreGecerli(sifre)) return { hata: "Şifre tüm kuralları karşılamalıdır." };
  if (sifre !== tekrar) return { hata: "Şifreler eşleşmiyor." };

  const servis = supabaseServis();
  if (!servis) return { hata: SERVIS_EKSIK };

  const { data: talep } = await servis
    .from("sifre_talepleri")
    .select("id, kullanici_id, e_posta, durum, token_son")
    .eq("token", token)
    .maybeSingle();
  if (!talep || talep.durum !== "baglanti_hazir" || new Date(talep.token_son) < new Date()) {
    return { hata: "Bağlantının süresi doldu. Yeni bir talep oluşturun." };
  }

  const { error } = await servis.auth.admin.updateUserById(talep.kullanici_id, { password: sifre });
  if (error) return { hata: "Şifre güncellenemedi. Lütfen yeniden deneyin." };

  await servis
    .from("sifre_talepleri")
    .update({ durum: "tamamlandi", tamamlanma: new Date().toISOString(), token: null })
    .eq("id", talep.id);
  await servis.from("giris_denemeleri").delete().eq("e_posta", talep.e_posta.toLowerCase());

  // Tüm cihazlardaki oturumları kapat: yeni şifreyle geçici oturum açıp hepsini sonlandır.
  const gecici = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error: girisHatasi } = await gecici.auth.signInWithPassword({ email: talep.e_posta, password: sifre });
  if (!girisHatasi) await gecici.auth.signOut({ scope: "global" });

  return { tamam: true };
}
