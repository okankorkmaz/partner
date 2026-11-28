-- Tasarım uyumu: yeni başvuru kaynakları ve görüşme sonucu.
-- Enum değerleri ayrı bir migration'da eklenir; aynı işlem içinde kullanılamazlar.
alter type public.musteri_kaynagi add value if not exists 'telefon';
alter type public.musteri_kaynagi add value if not exists 'tavsiye';
alter type public.gorusme_sonucu add value if not exists 'olumsuz';
