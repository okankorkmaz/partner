"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { supabaseSunucu } from "@/lib/supabase/sunucu";
import { HATIRLA_CEREZI } from "@/lib/supabase/ortam";
import { EPOSTA_DESENI } from "@/lib/sifre";
import { girisKimligi } from "@/lib/telefon";
import { DIL_CEREZI, dilGecerli } from "@/lib/i18n";
import { dilCereziYaz } from "@/lib/eylemler/dil";
import { SERVIS_EKSIK, supabaseServis } from "@/lib/supabase/servis";
import { HIZ_SINIRI_MESAJI, hizSiniri } from "@/lib/guvenlik";

export interface GirisDurumu {
  hata?: string;
  alan?: { eposta?: boolean; sifre?: boolean };
  eposta?: string;
}

interface KilitDurumu {
  kilitli: boolean;
  kilit_bitis: string | null;
  kalan_hak: number;
}

function kilitMesaji(bitis: string | null) {
  const dk = bitis ? Math.max(1, Math.ceil((new Date(bitis).getTime() - Date.now()) / 60000)) : 15;
  return `Çok sayıda hatalı deneme yapıldı. Hesabınız ${dk} dakika boyunca kilitlendi.`;
}

export async function girisYap(_onceki: GirisDurumu, form: FormData): Promise<GirisDurumu> {
  const kimlik = String(form.get("eposta") ?? "").trim().toLocaleLowerCase("tr-TR");
  const sifre = String(form.get("sifre") ?? "");
  const hatirla = form.get("hatirla") === "on";

  const alan = { eposta: kimlik.includes("@") ? !EPOSTA_DESENI.test(kimlik) : kimlik.length < 2, sifre: !sifre };
  if (alan.eposta || alan.sifre) return { alan, eposta: kimlik };

  // IP başına: 15 dakikada en çok 20 giriş denemesi (hesap kilidinden bağımsız).
  if (!(await hizSiniri("giris", 20, 15 * 60))) return { hata: HIZ_SINIRI_MESAJI, eposta: kimlik };

  // Kullanıcı adı araması ve deneme sayacı yalnızca sunucu anahtarıyla yapılır;
  // dışarıdan doğrudan API çağrısıyla e-posta öğrenilemez, hesap kilitlenemez.
  const servis = supabaseServis();
  if (!servis) return { hata: SERVIS_EKSIK, eposta: kimlik };
  const supabase = await supabaseSunucu();
  let eposta = kimlik;
  if (!kimlik.includes("@")) {
    const { data } = await servis.rpc("kullanici_adi_eposta", { p_kullanici_adi: girisKimligi(kimlik) });
    eposta = (data as string | null)?.toLowerCase() ?? `${kimlik}@kullanici-adi.yok`;
  }
  const { data: durum } = await servis.rpc("giris_durumu", { p_e_posta: eposta });
  const kilit = durum as KilitDurumu | null;
  if (kilit?.kilitli) return { hata: kilitMesaji(kilit.kilit_bitis), eposta: kimlik };

  const cerezler = await cookies();
  cerezler.set(HATIRLA_CEREZI, hatirla ? "1" : "0", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    ...(hatirla ? { maxAge: 60 * 60 * 24 * 365 } : {}),
  });

  const { data: oturum, error } = await supabase.auth.signInWithPassword({ email: eposta, password: sifre });
  if (error) {
    if (error.status === 429) {
      return { hata: "Çok fazla deneme yapıldı. Lütfen birkaç dakika sonra tekrar deneyin.", eposta: kimlik };
    }
    const { data } = await servis.rpc("giris_basarisiz", { p_e_posta: eposta });
    const sonuc = data as KilitDurumu | null;
    if (sonuc?.kilitli) return { hata: kilitMesaji(sonuc.kilit_bitis), alan: { eposta: true, sifre: true }, eposta: kimlik };
    const kalan = sonuc?.kalan_hak ?? 0;
    return {
      hata:
        kalan > 0 && kalan <= 3
          ? `E-posta / kullanıcı adı veya şifre hatalı. ${kalan} deneme hakkınız kaldı; ardından hesabınız 15 dakika kilitlenir.`
          : "E-posta / kullanıcı adı veya şifre hatalı.",
      alan: { eposta: true, sifre: true },
      eposta: kimlik,
    };
  }
  await supabase.rpc("giris_basarili");
  // Arayüz dili: bu tarayıcıda seçilmişse hesaba yazılır, değilse hesabın tercihi uygulanır.
  const secilen = cerezler.get(DIL_CEREZI)?.value;
  const hesaptaki = oturum.user?.user_metadata?.dil;
  if (dilGecerli(secilen)) {
    if (secilen !== hesaptaki) await supabase.auth.updateUser({ data: { dil: secilen } });
  } else if (dilGecerli(hesaptaki)) await dilCereziYaz(hesaptaki);
  redirect("/");
}

export async function cikisYap() {
  const supabase = await supabaseSunucu();
  await supabase.auth.signOut();
  redirect("/giris");
}
