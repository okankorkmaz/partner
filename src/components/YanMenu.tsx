"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import type { MenuOgesi } from "@/lib/menu";
import { MenuIkonu } from "./Ikon";
import { LogoIsaret } from "./Logo";
import { useMarka } from "./MarkaSaglayici";
import { cevir } from "@/lib/i18n";

export type MenuSatiri = Pick<MenuOgesi, "yol" | "ad" | "ikon" | "kisaAd">;

export function aktifMi(yol: string, oge: string) {
  return oge === "/" ? yol === "/" : yol === oge || yol.startsWith(oge + "/");
}

function MenuIcerigi({
  ogeler,
  rozetler,
  baslik,
  dar,
  degistir,
  kapat,
}: {
  ogeler: MenuSatiri[];
  rozetler: Record<string, number>;
  baslik: string;
  dar: boolean;
  degistir?: () => void;
  kapat?: () => void;
}) {
  const yol = usePathname();
  const marka = useMarka();
  return (
    <nav
      aria-label={cevir("Ana menü")}
      className="flex h-full flex-col gap-1.5 overflow-y-auto bg-lacivert-900 px-3.5 py-5 text-white"
      style={{ width: dar ? 76 : 264 }}
    >
      <div className={`flex items-center gap-3 px-1.5 pb-[18px] pt-1 ${dar ? "justify-center" : "justify-between"}`}>
        <Link href="/" onClick={kapat} className="flex items-center gap-3 text-white no-underline hover:text-white">
          <LogoIsaret boyut={36} />
          {!dar && (
            <span className="flex flex-col">
              <span className="h-baslik text-lg font-extrabold tracking-[.01em]">{cevir(marka)}</span>
              <span className="text-[11px] text-yan-ikon">{cevir("Saç Ekimi CRM")}</span>
            </span>
          )}
        </Link>
        {!dar && degistir && (
          <button
            type="button"
            onClick={degistir}
            aria-label={cevir("Menüyü daralt")}
            className="grid h-8 w-8 place-items-center rounded-lg border border-lacivert-700 text-yan-ikon hover:text-white"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M11 17l-5-5 5-5M18 17l-5-5 5-5" />
            </svg>
          </button>
        )}
      </div>
      {dar && degistir && (
        <button
          type="button"
          onClick={degistir}
          aria-label={cevir("Menüyü genişlet")}
          className="mx-auto mb-2 grid h-8 w-12 place-items-center rounded-lg border border-lacivert-700 text-yan-ikon hover:text-white"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M13 17l5-5-5-5M6 17l5-5-5-5" />
          </svg>
        </button>
      )}
      {!dar && <p className="m-0 mx-2.5 mb-1.5 text-[11px] font-semibold tracking-[.08em] text-[#8E9BB8]">{cevir(baslik)}</p>}
      {ogeler.map((o) => {
        const aktif = aktifMi(yol, o.yol);
        const rozet = rozetler[o.yol];
        return (
          <Link
            key={o.yol}
            href={o.yol}
            title={o.ad}
            onClick={kapat}
            aria-current={aktif ? "page" : undefined}
            className={`flex h-[42px] flex-none items-center gap-3 rounded-[10px] px-3 text-sm font-medium no-underline transition-colors ${
              dar ? "justify-center" : ""
            } ${aktif ? "bg-lacivert-800 text-white hover:text-white" : "text-yan-metin hover:bg-white/5 hover:text-white"}`}
          >
            <MenuIkonu ad={o.ikon} renk={aktif ? "#C9A86A" : "#A9B4CC"} />
            {!dar && <span className="flex-1 truncate">{cevir(o.ad)}</span>}
            {!dar && rozet ? (
              <span className="h-5 min-w-[22px] rounded-full bg-altin-500 px-1.5 text-center text-[11px] font-bold leading-5 text-lacivert-900">
                {cevir(rozet > 99 ? "99+" : rozet)}
              </span>
            ) : null}
          </Link>
        );
      })}
      <div className="flex-1" />
      <Link
        href="/kullanim-kilavuzu"
        title="Kullanım Kılavuzu"
        onClick={kapat}
        aria-current={aktifMi(yol, "/kullanim-kilavuzu") ? "page" : undefined}
        className={`flex h-[42px] flex-none items-center gap-3 rounded-[10px] px-3 text-sm font-medium no-underline hover:text-white ${dar ? "justify-center" : ""} ${
          aktifMi(yol, "/kullanim-kilavuzu") ? "bg-lacivert-800 text-white" : "text-yan-metin hover:bg-white/5"
        }`}
      >
        <MenuIkonu ad="kilavuz" renk={aktifMi(yol, "/kullanim-kilavuzu") ? "#C9A86A" : "#A9B4CC"} />
        {!dar && <span>{cevir("Kullanım Kılavuzu")}</span>}
      </Link>
      <Link
        href="/destek"
        title="Destek ve Hata Bildirimi"
        onClick={kapat}
        aria-current={aktifMi(yol, "/destek") ? "page" : undefined}
        className={`flex h-[42px] flex-none items-center gap-3 rounded-[10px] px-3 text-sm font-medium no-underline hover:text-white ${dar ? "justify-center" : ""} ${
          aktifMi(yol, "/destek") ? "bg-lacivert-800 text-white" : "text-yan-metin hover:bg-white/5"
        }`}
      >
        <MenuIkonu ad="destek" renk={aktifMi(yol, "/destek") ? "#C9A86A" : "#A9B4CC"} />
        {!dar && <span>{cevir("Destek ve Hata Bildirimi")}</span>}
      </Link>
      {!dar && <p className="m-0 mx-3 mt-2 text-[11px] text-[#8E9BB8]">{cevir("Sürüm 1.0 · Tek şirket")}</p>}
    </nav>
  );
}

/** Masaüstü sol menü (daraltılabilir, tercih çerezde saklanır). */
export function YanMenu({
  ogeler,
  rozetler,
  baslik,
  ilkDar,
}: {
  ogeler: MenuSatiri[];
  rozetler: Record<string, number>;
  baslik: string;
  ilkDar: boolean;
}) {
  const [dar, setDar] = useState(ilkDar);
  const degistir = () => {
    const yeni = !dar;
    setDar(yeni);
    document.cookie = `yan_menu_dar=${yeni ? "1" : "0"}; path=/; max-age=31536000; samesite=lax`;
  };
  return (
    <aside className="sticky top-0 hidden h-dvh flex-none lg:block">
      <MenuIcerigi ogeler={ogeler} rozetler={rozetler} baslik={baslik} dar={dar} degistir={degistir} />
    </aside>
  );
}

/** Mobil alt menü (tasarım: 72px, beş öğe; son öğe tüm menüyü açar). */
export function MobilAltMenu({
  ogeler,
  rozetler,
  baslik,
}: {
  ogeler: MenuSatiri[];
  rozetler: Record<string, number>;
  baslik: string;
}) {
  const yol = usePathname();
  const [acik, setAcik] = useState(false);
  const altOgeler = ogeler.slice(0, 4);
  const menuAktif = !altOgeler.some((o) => aktifMi(yol, o.yol));

  return (
    <>
      <nav
        aria-label={cevir("Alt menü")}
        className="fixed inset-x-0 bottom-0 z-30 flex h-[calc(72px+env(safe-area-inset-bottom))] border-t border-cizgi bg-white px-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] pt-1 lg:hidden"
      >
        {altOgeler.map((o) => {
          const aktif = aktifMi(yol, o.yol);
          return (
            <Link
              key={o.yol}
              href={o.yol}
              aria-current={aktif ? "page" : undefined}
              className={`relative flex flex-1 flex-col items-center justify-center gap-1 text-[11px] font-semibold no-underline ${
                aktif ? "text-lacivert-900 hover:text-lacivert-900" : "text-soluk hover:text-lacivert-900"
              }`}
            >
              <MenuIkonu ad={o.ikon} boyut={22} renk={aktif ? "#0F1E3D" : "#5B6478"} />
              {cevir(o.kisaAd ?? o.ad)}
              {rozetler[o.yol] ? <span className="absolute right-[22%] top-1.5 h-2 w-2 rounded-full bg-altin-500" /> : null}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setAcik(true)}
          aria-expanded={acik}
          className={`flex flex-1 flex-col items-center justify-center gap-1 text-[11px] font-semibold ${menuAktif ? "text-lacivert-900" : "text-soluk"}`}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <path d="M4 6h16M4 12h16M4 18h16" />
          </svg>
          {cevir("Menü")}
        </button>
      </nav>
      {acik && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label={cevir("Ana menü")}>
          <div className="absolute inset-0 bg-lacivert-900/45" onClick={() => setAcik(false)} />
          <div className="absolute inset-y-0 left-0 max-w-[85vw]">
            <MenuIcerigi ogeler={ogeler} rozetler={rozetler} baslik={baslik} dar={false} kapat={() => setAcik(false)} />
            <button
              type="button"
              onClick={() => setAcik(false)}
              className="absolute right-3 top-5 grid h-8 w-8 place-items-center rounded-lg border border-lacivert-700 text-yan-ikon"
              aria-label={cevir("Menüyü kapat")}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          </div>
        </div>
      )}
    </>
  );
}
