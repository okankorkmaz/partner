"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import type { MenuOgesi } from "@/lib/menu";
import { MenuIkonu } from "./Ikon";
import { Logo } from "./Logo";

interface Props {
  ogeler: Pick<MenuOgesi, "yol" | "ad" | "ikon">[];
  rozetler: Record<string, number>;
}

export function YanMenu({ ogeler, rozetler }: Props) {
  const yol = usePathname();
  const [acik, setAcik] = useState(false);

  const icerik = (
    <nav className="flex h-full flex-col bg-gradient-to-b from-lacivert-900 via-lacivert-900 to-lacivert-950 text-white">
      <div className="flex flex-col items-center px-6 pb-6 pt-8 text-center">
        <Logo acik />
      </div>
      <ul className="flex-1 space-y-1 overflow-y-auto px-3 pb-4">
        {ogeler.map((o) => {
          const aktif = o.yol === "/" ? yol === "/" : yol === o.yol || yol.startsWith(o.yol + "/");
          const rozet = rozetler[o.yol];
          return (
            <li key={o.yol}>
              <Link
                href={o.yol}
                onClick={() => setAcik(false)}
                aria-current={aktif ? "page" : undefined}
                className={`flex items-center gap-3 rounded-xl px-4 py-3 text-[15px] font-medium transition ${
                  aktif
                    ? "bg-gradient-to-r from-altin-600 to-altin-400 text-white shadow-lg shadow-black/20"
                    : "text-white/85 hover:bg-white/8 hover:text-white"
                }`}
              >
                <MenuIkonu ad={o.ikon} className="h-5 w-5 shrink-0" />
                <span className="flex-1 truncate">{o.ad}</span>
                {rozet ? (
                  <span className="grid h-5 min-w-5 place-items-center rounded-full bg-red-600 px-1.5 text-xs font-bold text-white">
                    {rozet > 99 ? "99+" : rozet}
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="m-4 hidden rounded-2xl border border-white/10 bg-white/5 p-5 lg:block">
        <p className="text-sm leading-relaxed text-white/90">
          Daha Güçlü
          <br />
          Daha Özgüvenli
          <br />
          Bir Siz…
        </p>
        <div className="mt-3 h-0.5 w-16 rounded bg-altin-500" />
      </div>
    </nav>
  );

  return (
    <>
      {/* Masaüstü */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[272px] lg:block">{icerik}</aside>

      {/* Mobil */}
      <button
        type="button"
        onClick={() => setAcik(true)}
        className="fixed left-3 top-3.5 z-40 grid h-11 w-11 place-items-center rounded-xl bg-lacivert-900 text-white shadow-kart lg:hidden"
        aria-label="Menüyü aç"
      >
        <Menu className="h-5 w-5" />
      </button>
      {acik && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Ana menü">
          <div className="absolute inset-0 bg-lacivert-950/60" onClick={() => setAcik(false)} />
          <div className="absolute inset-y-0 left-0 w-[280px] max-w-[85vw]">
            {icerik}
            <button
              type="button"
              onClick={() => setAcik(false)}
              className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-lg text-white/80 hover:bg-white/10"
              aria-label="Menüyü kapat"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
