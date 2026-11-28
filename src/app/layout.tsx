import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const govde = Plus_Jakarta_Sans({
  subsets: ["latin", "latin-ext"],
  variable: "--font-govde",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Proje 1 – Saç Ekimi CRM", template: "%s | Proje 1" },
  description: "Saç Ekimi CRM ve İş Ortağı Yönetimi",
};

export default function KokYerlesim({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="tr" className={govde.variable}>
      <body>{children}</body>
    </html>
  );
}
