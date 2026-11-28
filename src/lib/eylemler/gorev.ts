"use server";

import { revalidatePath } from "next/cache";
import { supabaseSunucu } from "@/lib/supabase/sunucu";

/** Görevi tamamlandı olarak işaretler (RLS: yalnızca yetkili kullanıcı). */
export async function gorevTamamla(form: FormData) {
  const id = String(form.get("id") ?? "");
  if (!id) return;
  const supabase = await supabaseSunucu();
  await supabase.from("gorevler").update({ durum: "tamamlandi" }).eq("id", id);
  revalidatePath("/", "layout");
}
