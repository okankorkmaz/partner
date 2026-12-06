export interface SifreKurali {
  ad: string;
  gecerli: (s: string) => boolean;
}

const HARF = /[A-Za-zÇĞİÖŞÜçğıöşü]/;
const RAKAM = /\d/;

/** Herkesin bildiği, ilk denenen şifreler (küçük harfe çevrilmiş hâliyle karşılaştırılır). */
const YAYGIN_SIFRELER = new Set([
  "12345678", "123456789", "1234567890", "password", "password1", "password123", "qwerty123", "qwertyuiop",
  "abc12345", "abcd1234", "1q2w3e4r", "1qaz2wsx", "sifre123", "şifre123", "parola123", "admin123",
  "123456aa", "aa123456", "11111111", "00000000", "asdf1234", "zxcv1234", "galatasaray1", "fenerbahce1",
  "besiktas1", "trabzon61", "istanbul34", "turkiye123", "klinik123", "proje123",
]);

/**
 * Tek şifre kuralı: tüm ekranlarda (davet, şifre yenileme, yöneticinin belirlediği şifre) aynıdır.
 * Uzunluk + giriş kilidi + hız sınırı, "büyük harf / özel karakter" zorunluluğundan daha fazla
 * koruma sağlar (NIST SP 800-63B); bu yüzden büyük harf ve özel karakter zorunlu değildir.
 */
export const SIFRE_KURALLARI: SifreKurali[] = [
  { ad: "En az 8 karakter", gecerli: (s) => s.length >= 8 && s.length <= 72 },
  { ad: "En az bir harf", gecerli: (s) => HARF.test(s) },
  { ad: "Bir rakam", gecerli: (s) => RAKAM.test(s) },
];

export const SIFRE_KURAL_METNI = "En az 8 karakter, en az bir harf ve bir rakam.";

export function sifreGecerli(s: string, kurallar = SIFRE_KURALLARI) {
  return kurallar.every((k) => k.gecerli(s));
}

/** Kural dışı veya çok yaygın şifre için hata metni; uygunsa null. */
export function sifreHatasi(s: string, kullaniciAdi?: string | null): string | null {
  if (!sifreGecerli(s)) return "Şifre tüm kuralları karşılamalıdır.";
  const k = s.toLocaleLowerCase("tr-TR");
  if (YAYGIN_SIFRELER.has(k)) return "Bu şifre çok yaygın; tahmin edilmesi zor bir şifre seçin.";
  if (kullaniciAdi && kullaniciAdi.length >= 3 && k.includes(kullaniciAdi.toLocaleLowerCase("tr-TR"))) {
    return "Şifre kullanıcı adını içermemelidir.";
  }
  return null;
}

/** Yönetici için okunması kolay, güçlü rastgele şifre (ör. "Kartal-Mavi-4821-Liman"). */
export function rastgeleSifre() {
  const kelimeler = "Kartal Mavi Deniz Orman Yildiz Gunes Bulut Nehir Toprak Ruzgar Lale Zeytin Cinar Pusula Liman Kale Marti Vadi Ceviz Fener Kumsal Yaprak Kaya Gemi Ada Pinar Dalga Elma Kiraz Sedir Tepe Koru".split(" ");
  const r = new Uint32Array(4);
  crypto.getRandomValues(r);
  const k = (i: number) => kelimeler[r[i] % kelimeler.length];
  return `${k(0)}-${k(1)}-${1000 + (r[3] % 9000)}-${k(2)}`;
}

export const EPOSTA_DESENI = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
/** 05XX XXX XX XX biçimindeki cep telefonu */
export function cepTelefonuGecerli(t: string) {
  return /^05\d{9}$/.test(t.replace(/\D/g, ""));
}
