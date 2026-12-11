import { useId } from "react";

/**
 * Burun profili (yandan) ve göğüs şekli/boyutu (önden ve yandan) için sade, özgün SVG çizimleri.
 * Gerçek kişi fotoğrafı içermez; yalnızca tercih seçmeyi kolaylaştıran temsili çizgilerdir.
 */

const TEN = "#F1D7BF";
const CIZGI = "#A9835F";
const VURGU = "#C9A86A";

// Burun: kökten (58,43) burun altına (62,63) giden yol parçası
const BURUN: Record<string, string> = {
  duz: "L70.5 57 Q74 59 71 61.5 Q66.5 62.8 62 63",
  kalkik: "Q63.5 51 68.5 55.5 Q73.5 57 72 59.6 Q69.5 62.3 62 63",
  klasik: "L71.5 56.5 Q74.5 59.3 70.8 61.6 Q66.5 62.8 62 63",
  dogal_kavisli: "Q66.5 47.5 70 54.5 Q74.5 59.5 70.8 61.8 Q66.5 62.9 62 63",
  ince_uc: "L71.2 57.3 Q73.6 58.6 71.6 60.2 Q67 62.6 62 63",
  kisa: "L67 55 Q70.5 57.2 68.6 59.8 Q65.5 62.5 62 63",
};

export function BurunCizimi({ profil, vurgulu = false }: { profil: string; vurgulu?: boolean }) {
  const burun = BURUN[profil] ?? BURUN.duz;
  // Alın → kaş → burun kökü → [burun] → dudaklar → çene → boyun
  const yuz = `M0 0 L52 0 Q55 15 57 30 Q61 35 60 38 Q58.5 40 58 43 ${burun} Q64.5 65 65 68 Q63.5 70 63.2 71.2 Q65 72.5 64.2 74.5 Q62 77.5 61 79.5 Q64 83 62.8 87 Q60 92 55 93 L50 100 L0 100 Z`;
  return (
    <svg viewBox="36 24 44 70" className="h-full w-full" aria-hidden="true">
      <path d={yuz} fill={TEN} stroke={CIZGI} strokeWidth="0.9" strokeLinejoin="round" />
      {/* göz ve kaş */}
      <path d="M50.5 40.5 Q53 39.5 55 40.6" fill="none" stroke={CIZGI} strokeWidth="0.8" strokeLinecap="round" />
      <path d="M49 36.5 Q53 34.8 57 36.2" fill="none" stroke="#6B5444" strokeWidth="1" strokeLinecap="round" />
      {vurgulu && <circle cx="66" cy="54" r="10.5" fill="none" stroke={VURGU} strokeWidth="0.9" strokeDasharray="2 1.6" />}
    </svg>
  );
}

const PROJEKSIYON: Record<string, number> = { kucuk: 5, dogal: 9, orta: 13, dolgun: 17, buyuk: 20 };
const MEVCUT = "#6B5444";

type GogusDurumu = { sekil: string; p: number; sarkik: boolean };

/** Seçilen işleme göre "mevcut" (kesikli) ve "hedef" (dolu) durumlar */
function gogusDurumlari(islem: string, sekil: string, boyut: string): { mevcut: GogusDurumu; hedef: GogusDurumu } {
  const p = PROJEKSIYON[boyut] ?? PROJEKSIYON.orta;
  switch (islem) {
    case "diklestirme":
      return { mevcut: { sekil: "damla", p: Math.max(p - 2, 9), sarkik: true }, hedef: { sekil, p, sarkik: false } };
    case "kucultme":
      return { mevcut: { sekil: "damla", p: PROJEKSIYON.buyuk, sarkik: true }, hedef: { sekil, p: PROJEKSIYON.dogal, sarkik: false } };
    case "buyutme_diklestirme":
      return { mevcut: { sekil: "damla", p: PROJEKSIYON.kucuk + 2, sarkik: true }, hedef: { sekil, p, sarkik: false } };
    default:
      return { mevcut: { sekil: "yuvarlak", p: PROJEKSIYON.kucuk, sarkik: false }, hedef: { sekil, p, sarkik: false } };
  }
}

/** Önden tek göğüs: alt kıvrım (belirgin) + üst kutup (yukarı doğru tene karışır) */
function ondenYol(cx: number, yon: 1 | -1, g: GogusDurumu) {
  const rx = 8.5 + g.p * 0.45;
  const ry = rx * (g.sekil === "damla" ? 0.98 : 0.9);
  const x = cx + yon * (g.sarkik ? 2 : 0.5);
  const y = 49 + (g.sekil === "damla" ? 1.5 : 0) + (g.sarkik ? 6 : 0);
  // açı: 0 = dışa yatay, 90 = aşağı (SVG'de y aşağı doğru)
  const nokta = (aci: number) => {
    const r = (aci * Math.PI) / 180;
    return `${(x + yon * rx * Math.cos(r)).toFixed(2)} ${(y + ry * Math.sin(r)).toFixed(2)}`;
  };
  const supurme = yon === 1 ? 0 : 1;
  // iç alttan başlayıp alt kıvrımdan dış yana, oradan koltuk altına doğru yükselen çizgi
  const kivrim = `M${nokta(160)} A${rx} ${ry} 0 1 ${supurme} ${nokta(-35)}`;
  const tam = `M${nokta(0)} A${rx} ${ry} 0 1 1 ${nokta(180)} A${rx} ${ry} 0 1 1 ${nokta(0)} Z`;
  return {
    kivrim,
    sekil: tam,
    merkez: { x, y, rx, ry },
    areola: { x: x + yon * rx * 0.12, y: y + ry * (g.sekil === "damla" ? 0.18 : 0.08) + (g.sarkik ? ry * 0.15 : 0) },
  };
}

/** Yandan tek göğüs: göğüs duvarından (x=45) dışa doğru profil */
function yandanYol(g: GogusDurumu) {
  const x = 45;
  const p = Math.min(g.p, 18) * 1.2;
  const dy = g.sarkik ? 6 : 0;
  const [a1, b1, a2, b2] = g.sekil === "damla" ? [0.45, 34, 1.5, 56] : [1.0, 31, 1.3, 53];
  const s1 = g.sarkik ? a1 * 0.6 : a1;
  return {
    yol: `M${x} 27 C${x + p * s1} ${b1 + dy} ${x + p * a2} ${b2 + dy} ${x} ${58 + dy * 0.8}`,
    uc: { x: x + p * (g.sekil === "damla" ? 0.78 : 0.86), y: (g.sekil === "damla" ? 46 : 42) + dy },
  };
}

const ON_SILUET =
  "M44 0 C44 6 43.5 10 42 12.5 C34 14.5 26 16 20.5 19 C14.5 22 12 28 12 36 C12 52 13.5 74 15 110 L85 110 C86.5 74 88 52 88 36 C88 28 85.5 22 79.5 19 C74 16 66 14.5 58 12.5 C56.5 10 56 6 56 0 Z";
const ON_GOVDE =
  "M23.5 33 C24.5 48 27.5 62 28.5 72 C29.5 84 26.5 97 26 110 M76.5 33 C75.5 48 72.5 62 71.5 72 C70.5 84 73.5 97 74 110";
const ON_KOLLAR =
  "M20.5 19 C14.5 22 12 28 12 36 C12 52 13.5 74 15 110 L26 110 C26.5 97 29.5 84 28.5 72 C27.5 62 24.5 48 23.5 33 C23 27 22 22 20.5 19 Z " +
  "M79.5 19 C85.5 22 88 28 88 36 C88 52 86.5 74 85 110 L74 110 C73.5 97 70.5 84 71.5 72 C72.5 62 75.5 48 76.5 33 C77 27 78 22 79.5 19 Z";
const YAN_SILUET =
  "M27 0 C27.5 5 27.5 9 26.5 12 C22.5 15 20 21 19.5 30 C19 42 20.5 54 23.5 66 C25.5 74 24.5 82 22.5 92 C21.5 99 22 105 23 110 L46 110 C46.5 104 47.5 98 48 92 C48.5 85 47 79 45.5 73 C44.5 68 44.5 63 45 58 L45 28 C44.5 22 42.5 17 40 14 C39 10 38.5 5 38.5 0 Z";
const YAN_KOL =
  "M24.5 20 C21 34 22 52 26 66 C27.5 73 30 79 33.5 79 C36.5 79 37 75 36.5 70 C35 56 35.5 40 35.5 28 C35.5 20 30 16 24.5 20 Z";
const KONTUR = "#C49B7A";
const GOLGE = "#9C6E50";

/** Ortak degrade ve yumuşatma tanımları (her çizimde benzersiz kimlikle) */
function TenTanimlari({ k }: { k: string }) {
  return (
    <defs>
      <radialGradient id={`${k}ten`} cx="50%" cy="32%" r="72%">
        <stop offset="0" stopColor="#F7E3D0" />
        <stop offset=".6" stopColor="#EED2B8" />
        <stop offset="1" stopColor="#DFB898" />
      </radialGradient>
      <linearGradient id={`${k}kollar`} x1="0" x2="1">
        <stop offset="0" stopColor="#C99C7A" stopOpacity=".55" />
        <stop offset=".22" stopColor="#C99C7A" stopOpacity="0" />
        <stop offset=".78" stopColor="#C99C7A" stopOpacity="0" />
        <stop offset="1" stopColor="#C99C7A" stopOpacity=".55" />
      </linearGradient>
      <linearGradient id={`${k}yan`} x1="0" x2="1">
        <stop offset="0" stopColor="#D2A988" />
        <stop offset=".35" stopColor="#EACAAE" />
        <stop offset=".7" stopColor="#F5DFCB" />
        <stop offset="1" stopColor="#E6C3A4" />
      </linearGradient>
      <linearGradient id={`${k}kol`} x1="0" x2="1">
        <stop offset="0" stopColor="#D8B192" />
        <stop offset=".55" stopColor="#F3DAC4" />
        <stop offset="1" stopColor="#D5AD8C" />
      </linearGradient>
      <radialGradient id={`${k}gogus`} cx="40%" cy="30%" r="80%">
        <stop offset="0" stopColor="#FBEBDC" />
        <stop offset=".45" stopColor="#F1D5BB" />
        <stop offset=".8" stopColor="#E2BB9A" />
        <stop offset="1" stopColor="#CFA07E" />
      </radialGradient>
      <linearGradient id={`${k}alt`} x1="0" x2="0" y1="0" y2="1">
        <stop offset=".45" stopColor={GOLGE} stopOpacity="0" />
        <stop offset="1" stopColor={GOLGE} stopOpacity=".38" />
      </linearGradient>
      <radialGradient id={`${k}areola`}>
        <stop offset="0" stopColor="#B07563" />
        <stop offset=".55" stopColor="#C48C77" />
        <stop offset=".85" stopColor="#D4A590" stopOpacity=".7" />
        <stop offset="1" stopColor="#D9AE98" stopOpacity="0" />
      </radialGradient>
      <radialGradient id={`${k}meme`} cx="40%" cy="35%" r="70%">
        <stop offset="0" stopColor="#D9A08B" />
        <stop offset="1" stopColor="#A2654F" />
      </radialGradient>
      <linearGradient id={`${k}maske`} x1="0" x2="0" y1="0" y2="1">
        <stop offset=".2" stopColor="#fff" stopOpacity="0" />
        <stop offset=".62" stopColor="#fff" stopOpacity="1" />
      </linearGradient>
      <linearGradient id={`${k}solma`} x1="0" x2="0" y1="0" y2="1">
        <stop offset=".8" stopColor="#fff" stopOpacity="1" />
        <stop offset="1" stopColor="#fff" stopOpacity="0" />
      </linearGradient>
      <mask id={`${k}alttan`} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="80">
        <rect x="0" y="8" width="100" height="72" fill={`url(#${k}solma)`} />
      </mask>
      <mask id={`${k}ust`} maskContentUnits="userSpaceOnUse">
        <rect x="0" y="30" width="100" height="32" fill={`url(#${k}maske)`} />
      </mask>
      <filter id={`${k}yumusak`} x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur stdDeviation="1.2" />
      </filter>
      <filter id={`${k}ince`} x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation=".7" />
      </filter>
      <filter id={`${k}cokyumusak`} x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="2.6" />
      </filter>
    </defs>
  );
}

/** Göğüs, önden görünüş: iki göğüs, omuzlar ve kollar (yumuşak gölgeli, yarı gerçekçi illüstrasyon) */
export function GogusOnden({ sekil, boyut, islem }: { sekil: string; boyut: string; islem: string }) {
  const k = useId().replace(/:/g, "");
  const { mevcut, hedef } = gogusDurumlari(islem, sekil, boyut);
  const sol = ondenYol(36, -1, hedef);
  const sag = ondenYol(64, 1, hedef);
  const yari = sol.merkez.ry * 0.5;
  return (
    <svg viewBox="8 8 84 72" className="h-full w-full" aria-hidden="true">
      <TenTanimlari k={k} />
      <g mask={`url(#${k}alttan)`}>
      <clipPath id={`${k}govde`}>
        <path d={ON_SILUET} />
      </clipPath>
      <path d={ON_SILUET} fill={`url(#${k}ten)`} />
      <g clipPath={`url(#${k}govde)`}>
        {/* kollar ve bel gölgeleri */}
        <path d={ON_KOLLAR} fill={`url(#${k}kollar)`} filter={`url(#${k}cokyumusak)`} />
        <path d={ON_GOVDE} stroke={GOLGE} strokeWidth="3.4" fill="none" opacity=".32" filter={`url(#${k}yumusak)`} />
        <path d="M23 38 C30 56 30 70 27 92 M77 38 C70 56 70 70 73 92" stroke={GOLGE} strokeWidth="5" fill="none" opacity=".12" filter={`url(#${k}cokyumusak)`} />
        {/* boyun, köprücük kemikleri, göğüs kemiği */}
        <path d="M43 1 C43.5 6 43 10 42 12.5 M57 1 C56.5 6 57 10 58 12.5" stroke={GOLGE} strokeWidth="2.4" fill="none" opacity=".28" filter={`url(#${k}yumusak)`} />
        <ellipse cx="50" cy="15" rx="3.2" ry="1.6" fill={GOLGE} opacity=".25" filter={`url(#${k}yumusak)`} />
        <path d="M46.5 16.5 C40 17.5 33 18.5 26 20.5 M53.5 16.5 C60 17.5 67 18.5 74 20.5" stroke={GOLGE} strokeWidth="1.6" fill="none" opacity=".25" filter={`url(#${k}yumusak)`} />
        <path d="M46.5 15 C40 16 33 17 26.5 19 M53.5 15 C60 16 67 17 73.5 19" stroke="#FFF3E8" strokeWidth=".9" fill="none" opacity=".7" filter={`url(#${k}yumusak)`} />
        <path d="M50 19 L50 40" stroke={GOLGE} strokeWidth="1.8" fill="none" opacity=".14" filter={`url(#${k}yumusak)`} />
        {/* omuz ışığı */}
        <ellipse cx="22" cy="25" rx="5" ry="3.5" fill="#FFF3E8" opacity=".35" filter={`url(#${k}cokyumusak)`} />
        <ellipse cx="78" cy="25" rx="5" ry="3.5" fill="#FFF3E8" opacity=".35" filter={`url(#${k}cokyumusak)`} />
        {/* karın: kaburga altı, orta hat, göbek */}
        <path d="M32 66 Q50 74 68 66" stroke={GOLGE} strokeWidth="1.6" fill="none" opacity=".14" filter={`url(#${k}yumusak)`} />
        <path d="M50 68 L50 90" stroke={GOLGE} strokeWidth="1.4" fill="none" opacity=".14" filter={`url(#${k}yumusak)`} />
        <ellipse cx="50" cy="93.2" rx="1.3" ry="1.9" fill={GOLGE} opacity=".55" />
        <path d="M48.9 94.4 Q50 95.6 51.1 94.4" stroke="#FFF3E8" strokeWidth=".4" fill="none" opacity=".45" />
        {/* göğüs arası gölge */}
        <ellipse cx="50" cy={sol.merkez.y + yari * 0.4} rx="2.4" ry={yari + 2} fill={GOLGE} opacity=".2" filter={`url(#${k}yumusak)`} />
      </g>
      {([[36, -1, sol], [64, 1, sag]] as [number, 1 | -1, ReturnType<typeof ondenYol>][]).map(([cx, yon, h]) => {
        const m = ondenYol(cx, yon, mevcut);
        const kesit = `${k}g${cx}`;
        return (
          <g key={cx}>
            {/* alt kıvrım gölgesi */}
            <path d={h.kivrim} stroke={GOLGE} strokeWidth="3.4" fill="none" opacity=".45" filter={`url(#${k}yumusak)`} transform="translate(0 1.6)" />
            <path d={h.sekil} fill={`url(#${k}gogus)`} mask={`url(#${k}ust)`} filter={`url(#${k}ince)`} />
            <clipPath id={kesit}>
              <path d={h.sekil} />
            </clipPath>
            <g clipPath={`url(#${kesit})`}>
              <path d={h.sekil} fill={`url(#${k}alt)`} />
              <ellipse cx={h.merkez.x - yon * h.merkez.rx * 0.25} cy={h.merkez.y - h.merkez.ry * 0.3} rx={h.merkez.rx * 0.45} ry={h.merkez.ry * 0.35} fill="#FFF6EE" opacity=".5" filter={`url(#${k}cokyumusak)`} />
            </g>
            <path d={h.kivrim} stroke="#9F6E52" strokeWidth=".55" fill="none" opacity=".7" />
            <circle cx={h.areola.x} cy={h.areola.y} r={2.6 + hedef.p * 0.06} fill={`url(#${k}areola)`} />
            <circle cx={h.areola.x} cy={h.areola.y} r="1.05" fill={`url(#${k}meme)`} />
            <circle cx={h.areola.x - 0.3} cy={h.areola.y - 0.35} r=".32" fill="#FFF3E8" opacity=".75" />
            <path d={m.kivrim} fill="none" stroke={MEVCUT} strokeWidth="0.7" strokeDasharray="1.6 1.4" opacity="0.85" />
          </g>
        );
      })}
      <path d={ON_SILUET} fill="none" stroke={KONTUR} strokeWidth=".5" opacity=".3" />
      </g>
    </svg>
  );
}

/** Göğüs, yandan görünüş: boyun, sırt, kol ve tek göğüs profili (yumuşak gölgeli, yarı gerçekçi illüstrasyon) */
export function GogusYandan({ sekil, boyut, islem }: { sekil: string; boyut: string; islem: string }) {
  const k = useId().replace(/:/g, "");
  const { mevcut, hedef } = gogusDurumlari(islem, sekil, boyut);
  const h = yandanYol(hedef);
  return (
    <svg viewBox="12 8 58 72" className="h-full w-full" aria-hidden="true">
      <TenTanimlari k={k} />
      <g mask={`url(#${k}alttan)`}>
      <clipPath id={`${k}yg`}>
        <path d={YAN_SILUET} />
      </clipPath>
      <clipPath id={`${k}yb`}>
        <path d={`${h.yol} Z`} />
      </clipPath>
      <path d={YAN_SILUET} fill={`url(#${k}yan)`} />
      <g clipPath={`url(#${k}yg)`}>
        <path d="M21.5 22 C20.5 30 21 38 23 44" stroke={GOLGE} strokeWidth="2.5" fill="none" opacity=".18" filter={`url(#${k}yumusak)`} />
        <path d="M44.5 63 C46 72 47.5 80 47 90" stroke={GOLGE} strokeWidth="2.2" fill="none" opacity=".16" filter={`url(#${k}yumusak)`} />
        <path d="M38.5 1 C39 8 40 12 42 15" stroke={GOLGE} strokeWidth="2" fill="none" opacity=".2" filter={`url(#${k}yumusak)`} />
      </g>
      {/* göğüs altı gölge */}
      <path d={h.yol} stroke={GOLGE} strokeWidth="3.2" fill="none" opacity=".42" filter={`url(#${k}yumusak)`} transform="translate(-0.8 1.8)" />
      <path d={`${h.yol} Z`} fill={`url(#${k}gogus)`} />
      <g clipPath={`url(#${k}yb)`}>
        <path d={`${h.yol} Z`} fill={`url(#${k}alt)`} />
        <ellipse cx={45 + Math.min(hedef.p, 18) * 0.45} cy={36 + (hedef.sarkik ? 6 : 0)} rx="3.5" ry="4" fill="#FFF6EE" opacity=".5" filter={`url(#${k}cokyumusak)`} />
      </g>
      <path d={YAN_KOL} fill={GOLGE} opacity=".35" filter={`url(#${k}yumusak)`} transform="translate(1.6 1.2)" />
      <path d={YAN_KOL} fill={`url(#${k}kol)`} />
      <path d="M27 24 C25 36 26 50 29 62" stroke="#FFF3E8" strokeWidth="1.4" fill="none" opacity=".35" filter={`url(#${k}yumusak)`} />
      <path d={h.yol} stroke="#A8775A" strokeWidth=".8" fill="none" opacity=".4" filter={`url(#${k}ince)`} />
      <ellipse cx={h.uc.x - 1.1} cy={h.uc.y} rx="1" ry="2.1" fill={`url(#${k}areola)`} />
      <circle cx={h.uc.x - 0.5} cy={h.uc.y} r=".75" fill="#A86C5A" opacity=".85" />
      <path d={yandanYol(mevcut).yol} fill="none" stroke={MEVCUT} strokeWidth="0.7" strokeDasharray="1.6 1.4" opacity="0.85" />
      <path d={YAN_SILUET} fill="none" stroke={KONTUR} strokeWidth=".5" opacity=".3" />
      <path d={YAN_KOL} fill="none" stroke={KONTUR} strokeWidth=".45" opacity=".35" />
      </g>
    </svg>
  );
}
