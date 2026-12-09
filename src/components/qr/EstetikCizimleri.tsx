/**
 * Burun profili ve göğüs şekli/boyutu için sade, özgün SVG çizimleri (yandan görünüş).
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

const PROJEKSIYON: Record<string, number> = { mevcut: 5, dogal: 9, orta: 13, dolgun: 17 };

function gogusYolu(sekil: string, boyut: string) {
  const p = PROJEKSIYON[boyut] ?? PROJEKSIYON.orta;
  const x = 40;
  // Yuvarlak: üst kısım dolgun; damla: dolgunluk alt kısımda
  const [a1, b1, a2, b2] = sekil === "damla" ? [0.35, 36, 1.55, 58] : [1.05, 30, 1.3, 54];
  return `M${x} 18 L${x} 28 C${x + p * a1} ${b1} ${x + p * a2} ${b2} ${x} 61 Q${x - 1.5} 70 ${x - 1} 82`;
}

/** Göğüs: yandan görünüş, seçilen şekil ve boyut; kesikli çizgi mevcut durumu temsil eder. */
export function GogusCizimi({ sekil, boyut, mevcut = true }: { sekil: string; boyut: string; mevcut?: boolean }) {
  // Gövde: sırt, omuz, göğüs (seçilen eğri), bel
  const govde = `M23 84 Q19.5 52 22.5 18 Q31 13 40 18 ${gogusYolu(sekil, boyut).replace(/^M40 18 /, "")} Z`;
  return (
    <svg viewBox="16 10 46 78" className="h-full w-full" aria-hidden="true">
      <path d={govde} fill={TEN} stroke={CIZGI} strokeWidth="0.9" strokeLinejoin="round" />
      {mevcut && <path d={gogusYolu("yuvarlak", "mevcut")} fill="none" stroke="#6B5444" strokeWidth="0.8" strokeDasharray="1.6 1.4" opacity="0.75" />}
      <path d={gogusYolu(sekil, boyut)} fill="none" stroke="#0F1E3D" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
