import { KimlikKart } from "@/components/kimlik/KimlikKart";
import { SifremiUnuttumFormu } from "./SifremiUnuttumFormu";
import { cevir } from "@/lib/i18n";

export const generateMetadata = () => ({ title: cevir("Şifremi Unuttum") });

export default function SifremiUnuttum() {
  return (
    <KimlikKart dipnot="Yardım için şirket yöneticinizle iletişime geçin.">
      <SifremiUnuttumFormu />
    </KimlikKart>
  );
}
