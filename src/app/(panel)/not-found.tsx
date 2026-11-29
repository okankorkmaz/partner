import Link from "next/link";
import { SearchX } from "lucide-react";
import { cevir } from "@/lib/i18n";

export default function Bulunamadi() {
  return (
    <section className="card mx-auto mt-6 flex w-full max-w-lg flex-col items-center gap-2 px-6 py-16 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-2xl bg-altin-100 text-altin-metin">
        <SearchX className="h-7 w-7" />
      </span>
      <h1 className="h-baslik m-0 mt-1.5 text-xl font-extrabold">{cevir("Sayfa bulunamadı")}</h1>
      <p className="m-0 text-sm text-soluk">{cevir("Aradığınız sayfa mevcut değil veya bu sayfayı görüntüleme yetkiniz yok.")}</p>
      <Link href="/" className="btn btn-p mt-3">
        {cevir("Ana Sayfaya Dön")}
      </Link>
    </section>
  );
}
