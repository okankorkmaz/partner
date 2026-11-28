-- Güvenlik danışmanı bulgularına göre sıkılaştırma.

-- Sabit search_path
alter function public.guncellenme_zamani() set search_path = public;
alter function public.denetim_degistirilemez() set search_path = public;
alter function public.telefon_normallestir(text) set search_path = public;

-- Yalnızca diğer fonksiyonların/tetikleyicilerin kullandığı fonksiyonlar API'den çağrılamaz.
revoke execute on function public.yoneticilere_bildir(text, text, text) from authenticated;
revoke execute on function public.yeni_kullanici_profili() from authenticated;
revoke execute on function public.profil_koruma() from authenticated;
revoke execute on function public.denetim_yaz() from authenticated;
revoke execute on function public.musteri_koruma() from authenticated;
revoke execute on function public.asama_kaydet() from authenticated;
revoke execute on function public.asama_gecmisi_yaz() from authenticated;
revoke execute on function public.randevu_kontrol() from authenticated;
revoke execute on function public.gorev_kontrol() from authenticated;
revoke execute on function public.tahsilat_kontrol() from authenticated;
