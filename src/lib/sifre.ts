export interface SifreKurali {
  ad: string;
  gecerli: (s: string) => boolean;
}

const BUYUK = /[A-ZÇĞİÖŞÜ]/;
const RAKAM = /\d/;
const OZEL = /[^A-Za-z0-9ÇĞİÖŞÜçğıöşü]/;

/** Yeni şifre belirleme kuralları (tasarım: 03 · Yeni Şifre). */
export const SIFRE_KURALLARI: SifreKurali[] = [
  { ad: "En az 8 karakter", gecerli: (s) => s.length >= 8 },
  { ad: "Bir büyük harf", gecerli: (s) => BUYUK.test(s) },
  { ad: "Bir rakam", gecerli: (s) => RAKAM.test(s) },
  { ad: "Bir özel karakter", gecerli: (s) => OZEL.test(s) },
];

/** Davet ile hesap oluşturma kuralları (tasarım: 04 · Davet Kabul). */
export const DAVET_SIFRE_KURALLARI = SIFRE_KURALLARI.slice(0, 3);

export function sifreGecerli(s: string, kurallar = SIFRE_KURALLARI) {
  return kurallar.every((k) => k.gecerli(s));
}

export const EPOSTA_DESENI = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
/** 05XX XXX XX XX biçimindeki cep telefonu */
export function cepTelefonuGecerli(t: string) {
  return /^05\d{9}$/.test(t.replace(/\D/g, ""));
}
