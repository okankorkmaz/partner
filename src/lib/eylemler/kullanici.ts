"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { supabaseSunucu } from "@/lib/supabase/sunucu";
import { EPOSTA_DESENI, sifreHatasi } from "@/lib/sifre";
import { SERVIS_EKSIK, supabaseServis } from "@/lib/supabase/servis";
import { SIZDIRILMIS_SIFRE_MESAJI, tumOturumlariKapat, zayifSifreMi } from "@/lib/guvenlik";
import type { Sonuc } from "./musteri";

async function koken() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

function hataMetni(m?: string) {
  if (!m) return "İşlem tamamlanamadı.";
  if (/row-level security|permission denied/i.test(m)) return "Bu işlem için yetkiniz yok.";
  if (/davetler_bekleyen_tekil|duplicate key/i.test(m)) return "Bu e-posta için bekleyen bir davet zaten var.";
  return m;
}

export async function davetOlustur(girdi: {
  e_posta: string;
  rol: string;
  hitap: string;
  is_ortagi_id?: string;
  ad_soyad?: string;
  telefon?: string;
}): Promise<Sonuc<{ baglanti: string; son: string }>> {
  const e = girdi.e_posta.trim().toLowerCase();
  const ad = (girdi.ad_soyad ?? "").trim().replace(/\s+/g, " ");
  const tel = (girdi.telefon ?? "").replace(/\D/g, "");
  if (!ad) return { hata: "Ad soyad zorunludur." };
  if (!EPOSTA_DESENI.test(e)) return { hata: "Geçerli bir e-posta adresi girin." };
  if (tel && !/^0?5\d{9}$/.test(tel)) return { hata: "Telefon numarası 05XX XXX XX XX biçiminde olmalı." };
  if (!["yonetici", "satis_yoneticisi", "berber"].includes(girdi.rol)) return { hata: "Rol seçin." };
  if (girdi.rol === "berber" && !girdi.is_ortagi_id) return { hata: "İş ortağı hesabı için iş ortağı kaydını seçin." };
  const supabase = await supabaseSunucu();
  const { data, error } = await supabase
    .from("davetler")
    .insert({
      e_posta: e,
      rol: girdi.rol,
      hitap: girdi.hitap || null,
      is_ortagi_id: girdi.rol === "berber" ? girdi.is_ortagi_id : null,
      ad_soyad: ad,
      telefon: tel ? (tel.startsWith("0") ? tel : "0" + tel) : null,
    })
    .select("token, son_gecerlilik")
    .single();
  if (error) return { hata: hataMetni(error.message) };
  revalidatePath("/kullanicilar");
  return { tamam: true, veri: { baglanti: `${await koken()}/davet/${data.token}`, son: data.son_gecerlilik as string } };
}

export async function davetIptal(id: string): Promise<Sonuc> {
  const supabase = await supabaseSunucu();
  const { error } = await supabase.from("davetler").update({ iptal: true }).eq("id", id);
  if (error) return { hata: hataMetni(error.message) };
  revalidatePath("/kullanicilar");
  return { tamam: true };
}

export async function davetBaglantisi(token: string) {
  return `${await koken()}/davet/${token}`;
}

export async function sifreBaglantisiOlustur(talep: string): Promise<Sonuc<{ baglanti: string }>> {
  const supabase = await supabaseSunucu();
  const { data, error } = await supabase.rpc("sifre_baglantisi_olustur", { p_talep: talep });
  if (error) return { hata: hataMetni(error.message) };
  revalidatePath("/kullanicilar");
  return { tamam: true, veri: { baglanti: `${await koken()}/sifre-yenile?t=${data as string}` } };
}

export async function kullaniciDurumu(id: string, aktif: boolean): Promise<Sonuc> {
  const supabase = await supabaseSunucu();
  const { error } = await supabase.from("profiller").update({ aktif }).eq("id", id);
  if (error) return { hata: hataMetni(error.message) };
  revalidatePath("/kullanicilar");
  return { tamam: true };
}

/** Talep beklemeden kullanıcıya 24 saatlik şifre yenileme bağlantısı */
export async function kullaniciSifreBaglantisi(kullanici: string): Promise<Sonuc<{ baglanti: string }>> {
  const supabase = await supabaseSunucu();
  const { data, error } = await supabase.rpc("kullanici_sifre_baglantisi", { p_kullanici: kullanici });
  if (error) return { hata: hataMetni(error.message) };
  revalidatePath("/kullanicilar");
  return { tamam: true, veri: { baglanti: `${await koken()}/sifre-yenile?t=${data as string}` } };
}

/** Süresi dolan daveti aynı bilgilerle yeniden oluşturur; eski bağlantı geçersiz olur. */
export async function davetYenile(id: string): Promise<Sonuc<{ baglanti: string; son: string }>> {
  const supabase = await supabaseSunucu();
  const { data: d, error: e1 } = await supabase.from("davetler").select("e_posta, rol, hitap, is_ortagi_id, ad_soyad, telefon").eq("id", id).single();
  if (e1 || !d) return { hata: "Davet bulunamadı." };
  const { error: e2 } = await supabase.from("davetler").update({ iptal: true }).eq("id", id);
  if (e2) return { hata: hataMetni(e2.message) };
  return davetOlustur({ e_posta: d.e_posta, rol: d.rol, hitap: d.hitap ?? "", is_ortagi_id: d.is_ortagi_id ?? undefined, ad_soyad: d.ad_soyad ?? d.e_posta.split("@")[0], telefon: d.telefon ?? "" });
}

// ---------------------------------------------------------------------------
// Panel içinden hesap açma ve şifre belirleme (yalnızca yöneticiler)
// ---------------------------------------------------------------------------

/**
 * Oturumdaki kullanıcının aktif rolü ve kliniği; giriş yoksa veya kliniği yoksa null.
 * Servis anahtarı RLS'yi atladığı için aşağıdaki her sorgu bu klinikle ayrıca sınırlanır.
 */
async function cagiranRol(): Promise<{ id: string; rol: string; klinik: string } | null> {
  const supabase = await supabaseSunucu();
  const { data } = await supabase.auth.getClaims();
  const id = data?.claims?.sub;
  if (!id) return null;
  const [{ data: rol }, { data: klinik }] = await Promise.all([supabase.rpc("aktif_rol"), supabase.rpc("aktif_klinik")]);
  return rol && klinik ? { id, rol: rol as string, klinik: klinik as string } : null;
}

const KULLANICI_ADI_DESENI = /^[a-z0-9._-]{3,30}$/;

export async function kullaniciOlustur(girdi: {
  ad_soyad: string;
  kullanici_adi: string;
  e_posta?: string;
  telefon?: string;
  rol: string;
  hitap?: string;
  is_ortagi_id?: string;
  sifre: string;
}): Promise<Sonuc<{ kullanici_adi: string }>> {
  const cagiran = await cagiranRol();
  if (!cagiran || cagiran.rol !== "ana_yonetici") return { hata: "Bu işlem için yetkiniz yok." };

  const ad = (girdi.ad_soyad ?? "").trim().replace(/\s+/g, " ").slice(0, 120);
  const kAdi = (girdi.kullanici_adi ?? "").trim().toLocaleLowerCase("tr-TR");
  const eposta = (girdi.e_posta ?? "").trim().toLowerCase();
  const tel = (girdi.telefon ?? "").replace(/\D/g, "");
  if (!ad) return { hata: "Ad soyad zorunludur." };
  if (!KULLANICI_ADI_DESENI.test(kAdi)) return { hata: "Kullanıcı adı 3-30 karakter olmalı; yalnızca küçük harf (a-z), rakam, nokta, tire ve alt çizgi içerebilir." };
  if (eposta && !EPOSTA_DESENI.test(eposta)) return { hata: "Geçerli bir e-posta adresi girin." };
  if (tel && !/^0?5\d{9}$/.test(tel)) return { hata: "Telefon numarası 05XX XXX XX XX biçiminde olmalı." };
  if (!["yonetici", "satis_yoneticisi", "berber"].includes(girdi.rol)) return { hata: "Rol seçin." };
  if (girdi.rol === "yonetici" && cagiran.rol !== "ana_yonetici") return { hata: "Yönetici hesabını yalnızca Ana Yönetici oluşturabilir." };
  if (girdi.rol === "berber" && !girdi.is_ortagi_id) return { hata: "İş ortağı hesabı için iş ortağı kaydını seçin." };
  if (girdi.hitap && !["Bey", "Hanım"].includes(girdi.hitap)) return { hata: "Hitap geçersiz." };
  const sifreSorunu = sifreHatasi(girdi.sifre ?? "", kAdi);
  if (sifreSorunu) return { hata: sifreSorunu };

  const servis = supabaseServis();
  if (!servis) return { hata: SERVIS_EKSIK };

  const kacis = (m: string) => m.replace(/[\\%_]/g, (c) => "\\" + c);
  const { data: ayniAd } = await servis.from("profiller").select("id").ilike("kullanici_adi", kacis(kAdi)).limit(1);
  if (ayniAd?.length) return { hata: "Bu kullanıcı adı kullanılıyor." };
  if (eposta) {
    const { data: ayniEposta } = await servis.from("profiller").select("id").ilike("e_posta", kacis(eposta)).limit(1);
    if (ayniEposta?.length) return { hata: "Bu e-posta ile kayıtlı bir kullanıcı var." };
  }
  if (girdi.rol === "berber") {
    const { data: ortak } = await servis.from("is_ortaklari").select("id, kullanici_id, durum").eq("id", girdi.is_ortagi_id!).eq("klinik_id", cagiran.klinik).maybeSingle();
    if (!ortak || ortak.kullanici_id || ortak.durum === "sonlandirildi") return { hata: "Seçilen iş ortağı kaydının zaten bir hesabı var veya kayıt sonlandırılmış." };
  }

  // E-postası olmayan hesaplar için girişte kullanılmayan yer tutucu adres (ör. okan@proje1.local)
  const authEposta = eposta || `${kAdi}@proje1.local`;
  const { data: olusan, error } = await servis.auth.admin.createUser({
    email: authEposta,
    password: girdi.sifre,
    email_confirm: true,
    app_metadata: { rol: girdi.rol, aktif: true, klinik_id: cagiran.klinik },
    user_metadata: { ad_soyad: ad },
  });
  if (error || !olusan.user) {
    if (zayifSifreMi(error)) return { hata: SIZDIRILMIS_SIFRE_MESAJI };
    return { hata: /already|exists|registered/i.test(error?.message ?? "") ? "Bu e-posta ile kayıtlı bir hesap var." : "Hesap oluşturulamadı. Lütfen yeniden deneyin." };
  }
  const uid = olusan.user.id;
  const { error: profilHatasi } = await servis
    .from("profiller")
    .update({
      ad_soyad: ad,
      kullanici_adi: kAdi,
      e_posta: eposta || null,
      telefon: tel ? (tel.startsWith("0") ? tel : "0" + tel).replace(/^(\d{4})(\d{3})(\d{2})(\d{2})$/, "$1 $2 $3 $4") : null,
      hitap: girdi.hitap || null,
      rol: girdi.rol,
      aktif: true,
      klinik_id: cagiran.klinik,
    })
    .eq("id", uid);
  if (profilHatasi) {
    // Yarım kalan hesabı geri al
    await servis.auth.admin.deleteUser(uid);
    return { hata: "Hesap oluşturulamadı (profil kaydedilemedi). Lütfen yeniden deneyin." };
  }
  if (girdi.rol === "berber") {
    await servis.from("is_ortaklari").update({ kullanici_id: uid, durum: "aktif" }).eq("id", girdi.is_ortagi_id!).eq("klinik_id", cagiran.klinik);
  }
  revalidatePath("/kullanicilar");
  return { tamam: true, veri: { kullanici_adi: kAdi } };
}

/** Yönetici, başka bir kullanıcının şifresini doğrudan belirler; kullanıcının tüm oturumları kapanır. */
export async function kullaniciSifresiBelirle(kullanici: string, sifre: string): Promise<Sonuc> {
  const cagiran = await cagiranRol();
  if (!cagiran || cagiran.rol !== "ana_yonetici") return { hata: "Bu işlem için yetkiniz yok." };
  if (kullanici === cagiran.id) return { hata: "Kendi şifrenizi buradan değiştiremezsiniz." };

  const servis = supabaseServis();
  if (!servis) return { hata: SERVIS_EKSIK };
  const { data: hedef } = await servis.from("profiller").select("id, rol, kullanici_adi").eq("id", kullanici).eq("klinik_id", cagiran.klinik).maybeSingle();
  if (!hedef || hedef.rol === "musteri") return { hata: "Kullanıcı bulunamadı." };
  if (hedef.rol === "ana_yonetici" && cagiran.rol !== "ana_yonetici") return { hata: "Ana Yönetici şifresini yalnızca Ana Yönetici belirleyebilir." };
  if (hedef.rol === "yonetici" && cagiran.rol !== "ana_yonetici") return { hata: "Yönetici şifresini yalnızca Ana Yönetici belirleyebilir." };
  const sifreSorunu = sifreHatasi(sifre ?? "", hedef.kullanici_adi);
  if (sifreSorunu) return { hata: sifreSorunu };

  const { data: k, error } = await servis.auth.admin.updateUserById(kullanici, { password: sifre });
  if (error || !k.user) return { hata: zayifSifreMi(error) ? SIZDIRILMIS_SIFRE_MESAJI : "Şifre güncellenemedi. Lütfen yeniden deneyin." };
  const eposta = (k.user.email ?? "").toLowerCase();
  // Açık şifre yenileme bağlantılarını geçersiz kıl, giriş kilidini kaldır, oturumları kapat.
  await servis.from("sifre_talepleri").update({ durum: "iptal", token: null }).eq("kullanici_id", kullanici).in("durum", ["bekliyor", "baglanti_hazir"]);
  if (eposta) await servis.from("giris_denemeleri").delete().eq("e_posta", eposta);
  await tumOturumlariKapat(kullanici, eposta, sifre);
  revalidatePath("/kullanicilar");
  return { tamam: true };
}

/**
 * Kullanıcının rolünü değiştirir (Ana Yönetici ve Yönetici).
 * - Ana Yönetici rolü buradan verilemez; Ana Yönetici hesabının rolü buradan değiştirilemez.
 * - Yönetici rolünü yalnızca Ana Yönetici verebilir veya geri alabilir (hesap açma kuralıyla aynı).
 * - İş Ortağı rolünden çıkan hesabın iş ortağı kaydıyla bağı kaldırılır; kayıt ve yönlendirmeleri silinmez.
 * - İş Ortağı rolüne geçen hesap, hesabı olmayan bir iş ortağı kaydına bağlanır.
 */
export async function kullaniciRolDegistir(kullanici: string, rol: string, is_ortagi_id?: string): Promise<Sonuc> {
  const cagiran = await cagiranRol();
  if (!cagiran || cagiran.rol !== "ana_yonetici") return { hata: "Bu işlem için yetkiniz yok." };
  if (kullanici === cagiran.id) return { hata: "Kendi rolünüzü değiştiremezsiniz." };
  if (!["yonetici", "satis_yoneticisi", "berber"].includes(rol)) return { hata: "Rol seçin." };
  if (rol === "berber" && !is_ortagi_id) return { hata: "İş ortağı rolü için bağlanacak iş ortağı kaydını seçin." };

  const servis = supabaseServis();
  if (!servis) return { hata: SERVIS_EKSIK };
  const { data: hedef } = await servis.from("profiller").select("id, rol").eq("id", kullanici).eq("klinik_id", cagiran.klinik).maybeSingle();
  if (!hedef || hedef.rol === "musteri") return { hata: "Kullanıcı bulunamadı." };
  if (hedef.rol === "ana_yonetici") return { hata: "Ana Yönetici hesabının rolü buradan değiştirilemez." };
  if ((hedef.rol === "yonetici" || rol === "yonetici") && cagiran.rol !== "ana_yonetici")
    return { hata: "Yönetici rolünü yalnızca Ana Yönetici verebilir veya kaldırabilir." };

  const { data: eskiOrtak } = await servis.from("is_ortaklari").select("id").eq("kullanici_id", kullanici).eq("klinik_id", cagiran.klinik).maybeSingle();
  const ayniOrtak = rol === "berber" && eskiOrtak?.id === is_ortagi_id;
  if (hedef.rol === rol && (rol !== "berber" || ayniOrtak)) return { tamam: true };

  if (rol === "berber" && !ayniOrtak) {
    const { data: ortak } = await servis.from("is_ortaklari").select("id, kullanici_id, durum").eq("id", is_ortagi_id!).eq("klinik_id", cagiran.klinik).maybeSingle();
    if (!ortak || ortak.kullanici_id || ortak.durum === "sonlandirildi")
      return { hata: "Seçilen iş ortağı kaydının zaten bir hesabı var veya kayıt sonlandırılmış." };
  }

  // Önce eski iş ortağı bağı kaldırılır (iş ortağı kaydında tek hesap kuralı).
  if (eskiOrtak && !ayniOrtak) {
    const { error } = await servis.from("is_ortaklari").update({ kullanici_id: null }).eq("id", eskiOrtak.id);
    if (error) return { hata: "İş ortağı bağlantısı kaldırılamadı. Lütfen yeniden deneyin." };
  }
  const { error: rolHatasi } = await servis.from("profiller").update({ rol }).eq("id", kullanici).eq("klinik_id", cagiran.klinik);
  if (rolHatasi) {
    if (eskiOrtak && !ayniOrtak) await servis.from("is_ortaklari").update({ kullanici_id: kullanici }).eq("id", eskiOrtak.id);
    return { hata: "Rol değiştirilemedi. Lütfen yeniden deneyin." };
  }
  if (rol === "berber" && !ayniOrtak) {
    await servis.from("is_ortaklari").update({ kullanici_id: kullanici, durum: "aktif" }).eq("id", is_ortagi_id!).eq("klinik_id", cagiran.klinik);
  }
  await servis.auth.admin.updateUserById(kullanici, { app_metadata: { rol } });
  // Servis anahtarıyla yapıldığı için denetim kaydına işlemi yapan yönetici ayrıca yazılır.
  await servis.from("denetim_kayitlari").insert({
    kullanici_id: cagiran.id,
    klinik_id: cagiran.klinik,
    islem: "rol_degistirme",
    tablo: "profiller",
    kayit_id: kullanici,
    onceki: { rol: hedef.rol, is_ortagi_id: eskiOrtak?.id ?? null },
    yeni: { rol, is_ortagi_id: rol === "berber" ? is_ortagi_id : null },
  });
  revalidatePath("/kullanicilar");
  return { tamam: true };
}
