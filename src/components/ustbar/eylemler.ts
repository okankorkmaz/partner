"use server";

import { revalidatePath } from "next/cache";
import { supabaseSunucu } from "@/lib/supabase/sunucu";

export async function tumunuOkunduSay() {
  const supabase = await supabaseSunucu();
  await supabase.rpc("bildirimleri_okundu_say");
  revalidatePath("/", "layout");
}
