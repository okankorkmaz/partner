import { KategoriSayfasi, kategoriMetadata, kategoriParametreleri } from "@/components/site/Site";

export const dynamicParams = false;
export const generateStaticParams = () => kategoriParametreleri("tr");

export async function generateMetadata({ params }: { params: Promise<{ sayfa: string }> }) {
  return kategoriMetadata("tr", (await params).sayfa);
}

export default async function Sayfa({ params }: { params: Promise<{ sayfa: string }> }) {
  return <KategoriSayfasi dil="tr" slug={(await params).sayfa} />;
}
