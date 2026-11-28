"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { supabaseSunucu } from "@/lib/supabase/sunucu";
import { HATIRLA_CEREZI } from "@/lib/supabase/ortam";

export interface GirisDurumu {
  hata?: string;
}

const GENEL_HATA = "Kullanıcı adı / e-posta veya şifre hatalı.";

export async function girisYap(_onceki: GirisDurumu, form: FormData): Promise<GirisDurumu> {
  const kimlik = String(form.get("kimlik") ?? "").trim();
  const sifre = String(form.get("sifre") ?? "");
  const hatirla = form.get("hatirla") === "on";

  if (!kimlik || !sifre) return { hata: "Lütfen kullanıcı adı / e-posta ve şifrenizi girin." };

  const cerezler = await cookies();
  cerezler.set(HATIRLA_CEREZI, hatirla ? "1" : "0", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    ...(hatirla ? { maxAge: 60 * 60 * 24 * 365 } : {}),
  });

  const supabase = await supabaseSunucu();
  let eposta = kimlik;
  if (!kimlik.includes("@")) {
    const { data } = await supabase.rpc("kullanici_adi_eposta", { p_kullanici_adi: kimlik });
    if (!data) return { hata: GENEL_HATA };
    eposta = data as string;
  }

  const { error } = await supabase.auth.signInWithPassword({ email: eposta, password: sifre });
  if (error) {
    if (error.status === 429) return { hata: "Çok fazla deneme yapıldı. Lütfen birkaç dakika sonra tekrar deneyin." };
    return { hata: GENEL_HATA };
  }
  redirect("/");
}

export async function demoGirisi(): Promise<GirisDurumu> {
  const eposta = process.env.DEMO_EPOSTA;
  const sifre = process.env.DEMO_SIFRE;
  if (!eposta || !sifre) return { hata: "Demo girişi bu kurulumda etkin değil." };
  const cerezler = await cookies();
  cerezler.set(HATIRLA_CEREZI, "0", { httpOnly: true, sameSite: "lax", path: "/" });
  const supabase = await supabaseSunucu();
  const { error } = await supabase.auth.signInWithPassword({ email: eposta, password: sifre });
  if (error) return { hata: "Demo hesabına şu anda giriş yapılamıyor." };
  redirect("/");
}

export async function cikisYap() {
  const supabase = await supabaseSunucu();
  await supabase.auth.signOut();
  redirect("/giris");
}
