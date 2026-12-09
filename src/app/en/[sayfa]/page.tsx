import { KategoriSayfasi, kategoriMetadata, kategoriParametreleri } from "@/components/site/Site";

export const dynamicParams = false;
export const generateStaticParams = () => kategoriParametreleri("en");

export async function generateMetadata({ params }: { params: Promise<{ sayfa: string }> }) {
  return kategoriMetadata("en", (await params).sayfa);
}

export default async function Sayfa({ params }: { params: Promise<{ sayfa: string }> }) {
  return <KategoriSayfasi dil="en" slug={(await params).sayfa} />;
}
