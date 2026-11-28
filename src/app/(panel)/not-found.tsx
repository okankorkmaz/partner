import Link from "next/link";

export default function Bulunamadi() {
  return (
    <div className="mx-auto max-w-lg py-20 text-center">
      <h1 className="text-2xl font-extrabold text-lacivert-900">Sayfa bulunamadı</h1>
      <p className="mt-2 text-soluk">Aradığınız sayfa mevcut değil veya bu sayfayı görüntüleme yetkiniz yok.</p>
      <Link href="/" className="mt-6 inline-block rounded-xl bg-lacivert-900 px-5 py-3 font-semibold text-white">
        Ana Sayfaya Dön
      </Link>
    </div>
  );
}
