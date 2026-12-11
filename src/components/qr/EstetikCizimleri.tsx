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
const ISARET = "#C0392B";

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
  const rx = 8 + g.p * 0.4;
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

// Manken gövdesi (önden): düz kesik boyun, yuvarlak omuz başları, düz kesilmiş kol yüzeyi, bel ve kalça
const ON_SILUET =
  "M43 0 L57 0 C57 5 57.5 9 59 11.5 C64 14 72 15.5 80 17 C84 17.8 86.8 19.5 87 22.5 L87.5 37.5 C87.5 40 86 41.2 83.5 41.8 C81 43.5 80.3 47 80 52 C79.5 62 74.5 72 73.5 80 C73 88 75.5 96 78 110 L22 110 C24.5 96 27 88 26.5 80 C25.5 72 20.5 62 20 52 C19.7 47 19 43.5 16.5 41.8 C14 41.2 12.5 40 12.5 37.5 L13 22.5 C13.2 19.5 16 17.8 20 17 C28 15.5 36 14 41 11.5 C42.5 9 43 5 43 0 Z";
// Kolun kesildiği düz yüzeyler (sağ ve sol)
const ON_KOL_YUZU =
  "M80.5 18 C84.5 18 86.8 19.8 87 22.5 L87.5 37.5 C87.5 40 86 41.2 83.5 41.8 C82 35 81.5 26 80.5 18 Z " +
  "M19.5 18 C15.5 18 13.2 19.8 13 22.5 L12.5 37.5 C12.5 40 14 41.2 16.5 41.8 C18 35 18.5 26 19.5 18 Z";
// Manken (yandan): sırt solda, göğüs sağa bakar; kol yerine düz kesik yüzey
const YAN_SILUET =
  "M28 0 C28.5 5 28.5 9 27.5 12 C23.5 15 20.5 21 20 30 C19.5 42 21 54 24 66 C26 74 25 82 23 92 C22 99 22.5 105 23.5 110 L46 110 C46.5 104 47.5 98 48 92 C48.5 85 47 79 45.5 73 C44.5 68 44.5 63 45 58 L45 28 C44.5 22 42.5 17 40 14 C39 10 38.5 5 38.5 0 Z";
const YAN_KOL_YUZU = { cx: 30, cy: 26, rx: 6.5, ry: 9.5 };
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
        <stop offset=".72" stopColor="#fff" stopOpacity="1" />
        <stop offset="1" stopColor="#fff" stopOpacity="0" />
      </linearGradient>
      <mask id={`${k}alttan`} maskUnits="userSpaceOnUse" x="0" y="-10" width="100" height="92">
        <rect x="0" y="-10" width="100" height="92" fill={`url(#${k}solma)`} />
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

/** Göğüs, önden görünüş: manken gövdesi üzerinde iki göğüs (mat ten rengi, yumuşak gölge) */
export function GogusOnden({ sekil, boyut, islem }: { sekil: string; boyut: string; islem: string }) {
  const k = useId().replace(/:/g, "");
  const { mevcut, hedef } = gogusDurumlari(islem, sekil, boyut);
  const sol = ondenYol(36, -1, hedef);
  const sag = ondenYol(64, 1, hedef);
  const yari = sol.merkez.ry * 0.5;
  return (
    <svg viewBox="10 -2 80 70" className="h-full w-full" aria-hidden="true">
      <TenTanimlari k={k} />
      <clipPath id={`${k}govde`}>
        <path d={ON_SILUET} />
      </clipPath>
      <g mask={`url(#${k}alttan)`}>
        {/* zemine düşen hafif gölge */}
        <path d={ON_SILUET} fill={GOLGE} opacity=".18" filter={`url(#${k}cokyumusak)`} transform="translate(1.4 1.6)" />
        <path d={ON_SILUET} fill={`url(#${k}ten)`} />
        <g clipPath={`url(#${k}govde)`}>
          {/* kenarlara doğru koyulaşan mat yüzey */}
          <path d="M20 40 C22 56 27 68 26.5 80 C26 90 24 100 23 110" stroke={GOLGE} strokeWidth="6" fill="none" opacity=".2" filter={`url(#${k}cokyumusak)`} />
          <path d="M80 40 C78 56 73 68 73.5 80 C74 90 76 100 77 110" stroke={GOLGE} strokeWidth="6" fill="none" opacity=".2" filter={`url(#${k}cokyumusak)`} />
          {/* kol kesik yüzeyleri */}
          <path d={ON_KOL_YUZU} fill={`url(#${k}kol)`} opacity=".9" />
          <path d="M80.5 18 C81.5 26 82 35 83.5 41.8 M19.5 18 C18.5 26 18 35 16.5 41.8" stroke={GOLGE} strokeWidth="1.2" fill="none" opacity=".35" filter={`url(#${k}ince)`} />
          {/* boyun ve köprücük çukuru */}
          <path d="M43.5 1 C44 6 43.5 10 42 12.5 M56.5 1 C56 6 56.5 10 58 12.5" stroke={GOLGE} strokeWidth="2.2" fill="none" opacity=".22" filter={`url(#${k}yumusak)`} />
          <ellipse cx="50" cy="15.5" rx="3" ry="1.5" fill={GOLGE} opacity=".2" filter={`url(#${k}yumusak)`} />
          <path d="M46.5 16.5 C40 17.5 33 18.5 26 20.5 M53.5 16.5 C60 17.5 67 18.5 74 20.5" stroke={GOLGE} strokeWidth="1.4" fill="none" opacity=".16" filter={`url(#${k}yumusak)`} />
          {/* omuz başı parlaklığı */}
          <ellipse cx="24" cy="21" rx="6" ry="3.2" fill="#FFF6EC" opacity=".45" filter={`url(#${k}cokyumusak)`} />
          <ellipse cx="76" cy="21" rx="6" ry="3.2" fill="#FFF6EC" opacity=".45" filter={`url(#${k}cokyumusak)`} />
          {/* göğüs arası ve karın */}
          <ellipse cx="50" cy={sol.merkez.y + yari * 0.4} rx="2.2" ry={yari + 2} fill={GOLGE} opacity=".16" filter={`url(#${k}yumusak)`} />
          <path d="M50 70 L50 90" stroke={GOLGE} strokeWidth="1.2" fill="none" opacity=".1" filter={`url(#${k}yumusak)`} />
          {([[36, -1, sol], [64, 1, sag]] as [number, 1 | -1, ReturnType<typeof ondenYol>][]).map(([cx, yon, h]) => {
            const kesit = `${k}g${cx}`;
            return (
              <g key={cx}>
                <path d={h.kivrim} stroke={GOLGE} strokeWidth="3.2" fill="none" opacity=".4" filter={`url(#${k}yumusak)`} transform="translate(0 1.5)" />
                <path d={h.sekil} fill={`url(#${k}gogus)`} mask={`url(#${k}ust)`} filter={`url(#${k}ince)`} />
                <clipPath id={kesit}>
                  <path d={h.sekil} />
                </clipPath>
                <g clipPath={`url(#${kesit})`}>
                  <path d={h.sekil} fill={`url(#${k}alt)`} />
                  <ellipse cx={h.merkez.x - yon * h.merkez.rx * 0.2} cy={h.merkez.y - h.merkez.ry * 0.3} rx={h.merkez.rx * 0.5} ry={h.merkez.ry * 0.38} fill="#FFF6EE" opacity=".55" filter={`url(#${k}cokyumusak)`} />
                </g>
                <path d={h.kivrim} stroke="#9F6E52" strokeWidth=".45" fill="none" opacity=".55" />
                <circle cx={h.areola.x} cy={h.areola.y} r={2.3 + hedef.p * 0.05} fill={`url(#${k}areola)`} opacity=".85" />
                <circle cx={h.areola.x} cy={h.areola.y} r=".95" fill={`url(#${k}meme)`} />
                <circle cx={h.areola.x - 0.3} cy={h.areola.y - 0.3} r=".3" fill="#FFF3E8" opacity=".75" />
              </g>
            );
          })}
          <ellipse cx="50" cy="93.5" rx="1.1" ry="1.7" fill={GOLGE} opacity=".45" />
        </g>
        {/* mevcut durum: kırmızı kesikli işaret */}
        {[ondenYol(36, -1, mevcut), ondenYol(64, 1, mevcut)].map((m, i) => (
          <path key={i} d={m.kivrim} fill="none" stroke={ISARET} strokeWidth="0.75" strokeDasharray="1.8 1.3" strokeLinecap="round" />
        ))}
        {/* boynun düz kesik yüzeyi */}
        <ellipse cx="50" cy="0" rx="7" ry="1.3" fill="#F7E6D5" stroke={KONTUR} strokeWidth=".35" opacity=".95" />
        <path d={ON_SILUET} fill="none" stroke={KONTUR} strokeWidth=".45" opacity=".35" />
      </g>
    </svg>
  );
}

/** Göğüs, yandan görünüş: daire içinde manken profili ve tek göğüs */
export function GogusYandan({ sekil, boyut, islem }: { sekil: string; boyut: string; islem: string }) {
  const k = useId().replace(/:/g, "");
  const { mevcut, hedef } = gogusDurumlari(islem, sekil, boyut);
  const h = yandanYol(hedef);
  const ky = YAN_KOL_YUZU;
  return (
    <svg viewBox="13 15 56 56" className="h-full w-full" aria-hidden="true">
      <TenTanimlari k={k} />
      <clipPath id={`${k}daire`}>
        <circle cx="41" cy="43" r="26.5" />
      </clipPath>
      <clipPath id={`${k}yg`}>
        <path d={YAN_SILUET} />
      </clipPath>
      <clipPath id={`${k}yb`}>
        <path d={`${h.yol} Z`} />
      </clipPath>
      <circle cx="41" cy="43" r="26.5" fill="#F6EFE4" />
      <g clipPath={`url(#${k}daire)`}>
        <path d={YAN_SILUET} fill={`url(#${k}yan)`} />
        <g clipPath={`url(#${k}yg)`}>
          <path d="M22 22 C21 30 21.5 38 23.5 44" stroke={GOLGE} strokeWidth="2.6" fill="none" opacity=".2" filter={`url(#${k}yumusak)`} />
          <path d="M44.5 63 C46 72 47.5 80 47 90" stroke={GOLGE} strokeWidth="2.2" fill="none" opacity=".16" filter={`url(#${k}yumusak)`} />
          <path d="M38.5 1 C39 8 40 12 42 15" stroke={GOLGE} strokeWidth="2" fill="none" opacity=".18" filter={`url(#${k}yumusak)`} />
        </g>
        <path d={h.yol} stroke={GOLGE} strokeWidth="3" fill="none" opacity=".38" filter={`url(#${k}yumusak)`} transform="translate(-0.8 1.6)" />
        <path d={`${h.yol} Z`} fill={`url(#${k}gogus)`} />
        <g clipPath={`url(#${k}yb)`}>
          <path d={`${h.yol} Z`} fill={`url(#${k}alt)`} />
          <ellipse cx={45 + Math.min(hedef.p, 18) * 0.45} cy={36 + (hedef.sarkik ? 6 : 0)} rx="3.5" ry="4" fill="#FFF6EE" opacity=".55" filter={`url(#${k}cokyumusak)`} />
        </g>
        <path d={h.yol} stroke="#A8775A" strokeWidth=".6" fill="none" opacity=".35" filter={`url(#${k}ince)`} />
        <ellipse cx={h.uc.x - 1} cy={h.uc.y} rx=".9" ry="1.9" fill={`url(#${k}areola)`} opacity=".85" />
        <circle cx={h.uc.x - 0.45} cy={h.uc.y} r=".7" fill="#B07563" opacity=".85" />
        {/* kolun düz kesik yüzeyi */}
        <ellipse cx={ky.cx + 0.8} cy={ky.cy + 0.9} rx={ky.rx} ry={ky.ry} fill={GOLGE} opacity=".3" filter={`url(#${k}yumusak)`} />
        <ellipse cx={ky.cx} cy={ky.cy} rx={ky.rx} ry={ky.ry} fill={`url(#${k}kol)`} stroke={KONTUR} strokeWidth=".4" />
        <ellipse cx={ky.cx - 1.5} cy={ky.cy - 2.5} rx="2.5" ry="3.5" fill="#FFF6EC" opacity=".4" filter={`url(#${k}yumusak)`} />
        <path d={yandanYol(mevcut).yol} fill="none" stroke={ISARET} strokeWidth="0.75" strokeDasharray="1.8 1.3" strokeLinecap="round" />
        <path d={YAN_SILUET} fill="none" stroke={KONTUR} strokeWidth=".45" opacity=".3" />
      </g>
      <circle cx="41" cy="43" r="26.5" fill="none" stroke="#B9B0A4" strokeWidth=".9" />
    </svg>
  );
}
