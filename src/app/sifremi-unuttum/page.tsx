import { cookies } from "next/headers";
import { KimlikKart } from "@/components/kimlik/KimlikKart";
import { SifremiUnuttumFormu } from "./SifremiUnuttumFormu";
import { cevir } from "@/lib/i18n";

export const generateMetadata = () => ({ title: cevir("Şifremi Unuttum") });

export default async function SifremiUnuttum() {
  // Dil tercihi istek çerezindedir; bu ekranı derleme sırasında dondurma.
  await cookies();
  return (
    <KimlikKart dipnot="Yardım için şirket yöneticinizle iletişime geçin.">
      <SifremiUnuttumFormu />
    </KimlikKart>
  );
}
