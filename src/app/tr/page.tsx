import { AnaSayfa, siteMetadata } from "@/components/site/Site";

export const metadata = siteMetadata("tr");

export default function Sayfa() {
  return <AnaSayfa dil="tr" />;
}
