import type { Metadata } from "next";
import { KimlikKart } from "@/components/kimlik/KimlikKart";
import { SifremiUnuttumFormu } from "./SifremiUnuttumFormu";

export const metadata: Metadata = { title: "Şifremi Unuttum" };

export default function SifremiUnuttum() {
  return (
    <KimlikKart dipnot="Yardım için şirket yöneticinizle iletişime geçin.">
      <SifremiUnuttumFormu />
    </KimlikKart>
  );
}
