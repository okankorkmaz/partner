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
      return { mevcut: { sekil: "damla", p: 11, sarkik: true }, hedef: { sekil, p: 11, sarkik: false } };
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
  const w = 7.5 + g.p * 0.35;
  const h = 6 + g.p * 0.75;
  const x = cx + (g.sarkik ? yon * 1.5 : 0);
  const y = 43 + (g.sarkik ? 7 : 0);
  const ust = g.sekil === "damla" ? 0.05 : 0.35;
  const alt = g.sekil === "damla" ? 1.35 : 1.2;
  const ic = x - yon * w * 0.9;
  const dis = x + yon * w;
  const kivrim = `M${ic} ${y + h * 0.45} C${ic - yon * 1.2} ${y + h * alt} ${dis} ${y + h * alt} ${dis} ${y} Q${dis + yon * 0.4} ${y - h * 0.15} ${dis - yon * 0.6} ${y - h * 0.3}`;
  return {
    kivrim,
    sekil: `${kivrim} Q${x} ${y - h * (0.35 + ust)} ${ic} ${y + h * 0.45} Z`,
    areola: { x: x + yon * 1.2, y: y + h * (g.sekil === "damla" ? 0.62 : 0.5) + (g.sarkik ? 1.5 : 0) },
  };
}

/** Yandan tek göğüs: göğüs duvarından (x=45) dışa doğru profil */
function yandanYol(g: GogusDurumu) {
  const x = 45;
  const p = Math.min(g.p, 18);
  const dy = g.sarkik ? 6 : 0;
  const [a1, b1, a2, b2] = g.sekil === "damla" ? [0.3, 34, 1.5, 55] : [1.0, 31, 1.3, 52];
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
const YAN_SILUET =
  "M27.5 0 C27.5 5 27 9 26.5 12 C23 15 21 20 20.5 28 C19.5 42 21 56 23.5 68 C25 78 24 94 23 110 L45 110 C45.5 98 47.5 88 47 80 C46.5 72 44.5 66 45 58 L45 28 C44.5 22 42 17 39.5 14 C38.5 10 38 5 38 0 Z";
const YAN_KOL =
  "M24.5 20 C21 34 22 52 26 66 C27.5 73 30 79 33.5 79 C36.5 79 37 75 36.5 70 C35 56 35.5 40 35.5 28 C35.5 20 30 16 24.5 20 Z";
const KONTUR = "#C49B7A";

/** Ortak degrade ve yumuşatma tanımları (her çizimde benzersiz kimlikle) */
function TenTanimlari({ k }: { k: string }) {
  return (
    <defs>
      <radialGradient id={`${k}ten`} cx="50%" cy="35%" r="70%">
        <stop offset="0" stopColor="#F6E1CD" />
        <stop offset="1" stopColor="#E7C4A5" />
      </radialGradient>
      <linearGradient id={`${k}yan`} x1="0" x2="1">
        <stop offset="0" stopColor="#DDB898" />
        <stop offset=".6" stopColor="#F3DCC6" />
        <stop offset="1" stopColor="#EBCDB1" />
      </linearGradient>
      <linearGradient id={`${k}kol`} x1="0" x2="1">
        <stop offset="0" stopColor="#E2BE9F" />
        <stop offset=".55" stopColor="#F2D9C2" />
        <stop offset="1" stopColor="#DDB595" />
      </linearGradient>
      <radialGradient id={`${k}gogus`} cx="42%" cy="35%" r="78%">
        <stop offset="0" stopColor="#F8E4D1" />
        <stop offset=".65" stopColor="#EDCDB0" />
        <stop offset="1" stopColor="#D6AA88" />
      </radialGradient>
      <radialGradient id={`${k}areola`}>
        <stop offset="0" stopColor="#B98470" />
        <stop offset="1" stopColor="#D6A894" stopOpacity="0" />
      </radialGradient>
      <linearGradient id={`${k}maske`} x1="0" x2="0" y1="0" y2="1">
        <stop offset="0" stopColor="#fff" stopOpacity="0" />
        <stop offset=".5" stopColor="#fff" stopOpacity="1" />
      </linearGradient>
      <mask id={`${k}ust`} maskContentUnits="userSpaceOnUse">
        <rect x="0" y="28" width="100" height="44" fill={`url(#${k}maske)`} />
      </mask>
      <filter id={`${k}yumusak`} x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="1.2" />
      </filter>
    </defs>
  );
}

/** Göğüs, önden görünüş: iki göğüs, omuzlar ve kollar (yumuşak gölgeli illüstrasyon) */
export function GogusOnden({ sekil, boyut, islem }: { sekil: string; boyut: string; islem: string }) {
  const k = useId().replace(/:/g, "");
  const { mevcut, hedef } = gogusDurumlari(islem, sekil, boyut);
  return (
    <svg viewBox="4 -2 92 114" className="h-full w-full" aria-hidden="true">
      <TenTanimlari k={k} />
      <path d={ON_SILUET} fill={`url(#${k}ten)`} />
      <path d={ON_GOVDE} stroke="#C99F7F" strokeWidth="3.2" fill="none" opacity=".55" filter={`url(#${k}yumusak)`} />
      <path d={ON_GOVDE} stroke="#B88A69" strokeWidth=".5" fill="none" opacity=".5" />
      <path d="M47 14.5 C40 15.5 33 16.5 27 18.5 M53 14.5 C60 15.5 67 16.5 73 18.5" stroke="#C99D7C" strokeWidth=".7" fill="none" opacity=".6" filter={`url(#${k}yumusak)`} />
      <ellipse cx="50" cy="94" rx="1.1" ry="1.6" fill="#C99A7C" />
      {([[36, -1], [64, 1]] as [number, 1 | -1][]).map(([cx, yon]) => {
        const h = ondenYol(cx, yon, hedef);
        const m = ondenYol(cx, yon, mevcut);
        return (
          <g key={cx}>
            <path d={h.kivrim} stroke="#A97A5A" strokeWidth="2.2" fill="none" opacity=".45" filter={`url(#${k}yumusak)`} transform="translate(0 1.2)" />
            <path d={h.sekil} fill={`url(#${k}gogus)`} mask={`url(#${k}ust)`} />
            <path d={h.kivrim} stroke="#B88A69" strokeWidth=".6" fill="none" opacity=".8" />
            <circle cx={h.areola.x} cy={h.areola.y} r="2.3" fill={`url(#${k}areola)`} opacity=".8" />
            <path d={m.kivrim} fill="none" stroke={MEVCUT} strokeWidth="0.7" strokeDasharray="1.6 1.4" opacity="0.85" />
          </g>
        );
      })}
      <path d={ON_SILUET} fill="none" stroke={KONTUR} strokeWidth=".6" opacity=".7" />
    </svg>
  );
}

/** Göğüs, yandan görünüş: boyun, sırt, kol ve tek göğüs profili (yumuşak gölgeli illüstrasyon) */
export function GogusYandan({ sekil, boyut, islem }: { sekil: string; boyut: string; islem: string }) {
  const k = useId().replace(/:/g, "");
  const { mevcut, hedef } = gogusDurumlari(islem, sekil, boyut);
  const h = yandanYol(hedef);
  return (
    <svg viewBox="8 -2 62 114" className="h-full w-full" aria-hidden="true">
      <TenTanimlari k={k} />
      <path d={YAN_SILUET} fill={`url(#${k}yan)`} />
      <path d={h.yol} stroke="#A97A5A" strokeWidth="2.2" fill="none" opacity=".4" filter={`url(#${k}yumusak)`} transform="translate(-0.5 1.5)" />
      <path d={`${h.yol} Z`} fill={`url(#${k}gogus)`} />
      <path d={YAN_KOL} fill="#9F7457" opacity=".35" filter={`url(#${k}yumusak)`} transform="translate(1.5 1)" />
      <path d={YAN_KOL} fill={`url(#${k}kol)`} />
      <path d={h.yol} stroke="#B88A69" strokeWidth=".6" fill="none" />
      <circle cx={h.uc.x} cy={h.uc.y} r="1.3" fill="#C08B76" opacity=".8" />
      <path d={yandanYol(mevcut).yol} fill="none" stroke={MEVCUT} strokeWidth="0.7" strokeDasharray="1.6 1.4" opacity="0.85" />
      <path d={YAN_SILUET} fill="none" stroke={KONTUR} strokeWidth=".6" opacity=".7" />
      <path d={YAN_KOL} fill="none" stroke={KONTUR} strokeWidth=".5" opacity=".7" />
    </svg>
  );
}
