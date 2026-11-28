import Link from "next/link";

export default function Bulunamadi() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-4 text-center">
      <h1 className="text-2xl font-extrabold text-lacivert-900">Sayfa bulunamadı</h1>
      <p className="mt-2 text-soluk">Aradığınız sayfa mevcut değil.</p>
      <Link href="/" className="mt-6 rounded-xl bg-lacivert-900 px-5 py-3 font-semibold text-white">
        Ana Sayfaya Dön
      </Link>
    </main>
  );
}
