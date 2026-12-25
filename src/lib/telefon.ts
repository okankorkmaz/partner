/** Veritabanındaki telefon_normallestir ile aynı kural: +90 / baştaki 0 / 00 atılır. */
export function telefonNormallestir(t: string) {
  const d = t.replace(/\D/g, "");
  if (/^90\d{10}$/.test(d)) return d.slice(2);
  if (/^0\d{10}$/.test(d)) return d.slice(1);
  if (d.startsWith("00")) return d.slice(2);
  return d;
}

export function telefonGecerli(t: string) {
  const n = telefonNormallestir(t).length;
  return n >= 10 && n <= 15;
}

/**
 * Broşürden üye olan iş ortakları telefon numarasıyla giriş yapar. Yazılan şey telefon gibi
 * görünüyorsa ("0542 000 00 01", "+90 542…") kayıtlı giriş adına çevrilir; değilse aynen döner.
 */
export function girisKimligi(kimlik: string) {
  return /^[+\d\s().-]+$/.test(kimlik) && telefonGecerli(kimlik) ? telefonNormallestir(kimlik) : kimlik;
}
