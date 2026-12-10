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
const AREOLA = "#C99A83";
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

/** Önden tek göğüs: alt kıvrım (belirgin) + üst kutup (hafif) */
function ondenYol(cx: number, yon: 1 | -1, g: GogusDurumu) {
  const w = 8.5 + g.p * 0.3;
  const h = 5 + g.p * 0.75;
  const x = cx + (g.sarkik ? yon * 1.5 : 0);
  const y = 33 + (g.sarkik ? 7 : 0);
  const ust = g.sekil === "damla" ? 0.05 : 0.35;
  const alt = g.sekil === "damla" ? 1.35 : 1.2;
  const ic = x - yon * w * 0.9;
  const dis = x + yon * w;
  // iç üstten aşağı, alttan dış yana ve koltuk altına doğru yükselen çizgi
  const kivrim = `M${ic} ${y + h * 0.45} C${ic - yon * 1.2} ${y + h * alt} ${dis} ${y + h * alt} ${dis} ${y} Q${dis + yon * 0.4} ${y - h * 0.15} ${dis - yon * 0.6} ${y - h * 0.3}`;
  return {
    kivrim,
    sekil: `${kivrim} Q${x} ${y - h * (0.35 + ust)} ${ic} ${y + h * 0.45} Z`,
    areola: { x: x + yon * 1.2, y: y + h * (g.sekil === "damla" ? 0.62 : 0.5) + (g.sarkik ? 1.5 : 0) },
  };
}

/** Yandan tek göğüs: göğüs duvarından (x=48) dışa doğru profil */
function yandanYol(g: GogusDurumu) {
  const x = 48;
  const dy = g.sarkik ? 6 : 0;
  const [a1, b1, a2, b2] = g.sekil === "damla" ? [0.3, 34, 1.5, 55] : [1.0, 30, 1.3, 52];
  const s1 = g.sarkik ? a1 * 0.6 : a1;
  return `M${x} 25 C${x + g.p * s1} ${b1 + dy} ${x + g.p * a2} ${b2 + dy} ${x} ${60 + dy * 0.8}`;
}

/** Göğüs, önden görünüş: iki göğüs, omuzlar ve köprücük kemikleri */
export function GogusOnden({ sekil, boyut, islem }: { sekil: string; boyut: string; islem: string }) {
  const { mevcut, hedef } = gogusDurumlari(islem, sekil, boyut);
  const govde =
    "M43 0 L42.5 9 Q28 11 16 16 Q12 19 13 30 L16 52 Q20 66 24 92 L76 92 Q80 66 84 52 L87 30 Q88 19 84 16 Q72 11 57.5 9 L57 0 Z";
  return (
    <svg viewBox="8 0 84 92" className="h-full w-full" aria-hidden="true">
      <path d={govde} fill={TEN} stroke={CIZGI} strokeWidth="0.9" strokeLinejoin="round" />
      {/* koltuk altı ve köprücük kemikleri */}
      <path d="M20 24 Q21 36 22 47 M80 24 Q79 36 78 47" fill="none" stroke={CIZGI} strokeWidth="0.7" strokeLinecap="round" />
      <path d="M46.5 14 Q38 15 28 17.5 M53.5 14 Q62 15 72 17.5" fill="none" stroke={CIZGI} strokeWidth="0.7" strokeLinecap="round" />
      {([[34, -1], [66, 1]] as [number, 1 | -1][]).map(([cx, yon]) => {
        const m = ondenYol(cx, yon, mevcut);
        const h = ondenYol(cx, yon, hedef);
        return (
          <g key={cx}>
            <path d={h.sekil} fill="#EBC9AC" stroke="none" />
            <path d={h.kivrim} fill="none" stroke="#0F1E3D" strokeWidth="1.2" strokeLinecap="round" />
            <circle cx={h.areola.x} cy={h.areola.y} r="1.7" fill={AREOLA} />
            <path d={m.kivrim} fill="none" stroke={MEVCUT} strokeWidth="0.7" strokeDasharray="1.6 1.4" opacity="0.85" />
          </g>
        );
      })}
    </svg>
  );
}

/** Göğüs, yandan görünüş: boyun, sırt, kol ve tek göğüs profili */
export function GogusYandan({ sekil, boyut, islem }: { sekil: string; boyut: string; islem: string }) {
  const { mevcut, hedef } = gogusDurumlari(islem, sekil, boyut);
  const govde = "M34 0 L33 11 Q28 14 27.5 22 Q26 40 28 56 Q29.5 74 28 92 L48 92 Q48.5 82 47 74 Q46 66 48 60 L48 25 Q46 17 43 13.5 Q41.5 11 41.5 0 Z";
  const kol = "M28.5 16 Q25.5 30 28 44 Q30 56 34.5 64 Q37.5 66 40 63.5 Q38.5 52 38.5 40 Q39 26 37 17 Q33 13 28.5 16 Z";
  const h = yandanYol(hedef);
  return (
    <svg viewBox="18 0 60 92" className="h-full w-full" aria-hidden="true">
      <path d={govde} fill={TEN} stroke={CIZGI} strokeWidth="0.9" strokeLinejoin="round" />
      <path d={kol} fill="#EDCFB5" stroke={CIZGI} strokeWidth="0.8" strokeLinejoin="round" />
      <path d={`${h} Z`} fill="#EBC9AC" stroke="none" />
      <path d={h} fill="none" stroke="#0F1E3D" strokeWidth="1.2" strokeLinecap="round" />
      <path d={yandanYol(mevcut)} fill="none" stroke={MEVCUT} strokeWidth="0.7" strokeDasharray="1.6 1.4" opacity="0.8" />
    </svg>
  );
}
