import {
  BarChart3, Bell, CalendarDays, ClipboardCheck, ClipboardList, FileText, Handshake, House,
  Link2, Route, Settings, TrendingUp, UserRoundSearch, Users, Wallet,
} from "lucide-react";
import type { IkonAdi } from "@/lib/menu";

const IKONLAR = {
  "ana-sayfa": House,
  musteriler: Users,
  lead: UserRoundSearch,
  satis: TrendingUp,
  berberler: Handshake,
  randevular: CalendarDays,
  gorevler: ClipboardCheck,
  teklif: FileText,
  raporlar: BarChart3,
  ayarlar: Settings,
  bildirimler: Bell,
  yonlendirme: Link2,
  komisyon: Wallet,
  surec: Route,
  odeme: ClipboardList,
} satisfies Record<IkonAdi, unknown>;

export function MenuIkonu({ ad, className }: { ad: IkonAdi; className?: string }) {
  const I = IKONLAR[ad];
  return <I className={className} aria-hidden="true" />;
}
