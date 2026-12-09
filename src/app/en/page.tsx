import { AnaSayfa, siteMetadata } from "@/components/site/Site";

export const metadata = siteMetadata("en");

export default function Sayfa() {
  return <AnaSayfa dil="en" />;
}
