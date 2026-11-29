import { cevir } from "@/lib/i18n";
/**
 * Saç dökülme derecesi çizimleri (başın üstten görünüşü, alın yukarıda).
 * Norwood 1-7 (erkek) ve Ludwig 1-3 (kadın) için sade, özgün SVG'ler.
 */

const SAC = "#3A3F4B";
const TEN = "#F1D7BF";
const CIZGI = "#C9A98C";

type Elips = [cx: number, cy: number, rx: number, ry: number];

// Açık (saçsız) bölgeler: alın, şakaklar, tepe ve gerekirse birleştiren bölge
const NORWOOD: Record<string, Elips[]> = {
  "1": [[50, 11, 13, 3]],
  "2": [[50, 11, 15, 5], [35, 16, 5, 6], [65, 16, 5, 6]],
  "3": [[50, 11, 16, 7], [34, 18, 8, 10], [66, 18, 8, 10]],
  "4": [[50, 12, 18, 10], [34, 20, 9, 12], [66, 20, 9, 12], [50, 63, 7, 7]],
  "5": [[50, 14, 20, 15], [34, 22, 10, 14], [66, 22, 10, 14], [50, 62, 11, 12]],
  "6": [[50, 22, 22, 26], [34, 24, 11, 15], [66, 24, 11, 15], [50, 58, 15, 17]],
  "7": [[50, 30, 25, 36], [50, 62, 20, 20]],
};

// Kadın tipi: tepe ortasında yaygın incelme (saç çizgisi korunur)
const LUDWIG: Record<string, { cizgi: number; incelme: Elips }> = {
  "1": { cizgi: 1.2, incelme: [50, 42, 7, 20] },
  "2": { cizgi: 2.2, incelme: [50, 42, 13, 26] },
  "3": { cizgi: 3.2, incelme: [50, 42, 19, 32] },
};

function Bas({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden="true">
      <defs>
        <clipPath id={id}>
          <ellipse cx="50" cy="50" rx="32" ry="40" />
        </clipPath>
      </defs>
      {/* kulaklar */}
      <ellipse cx="17" cy="52" rx="4" ry="8" fill={TEN} stroke={CIZGI} strokeWidth="1" />
      <ellipse cx="83" cy="52" rx="4" ry="8" fill={TEN} stroke={CIZGI} strokeWidth="1" />
      {/* burun ucu (önü gösterir) */}
      <path d="M46 10.5 L50 4 L54 10.5 Z" fill={TEN} stroke={CIZGI} strokeWidth="1" strokeLinejoin="round" />
      <ellipse cx="50" cy="50" rx="32" ry="40" fill={SAC} />
      <g clipPath={`url(#${id})`}>{cevir(children)}</g>
      <ellipse cx="50" cy="50" rx="32" ry="40" fill="none" stroke={CIZGI} strokeWidth="1.2" />
    </svg>
  );
}

export function NorwoodCizimi({ derece }: { derece: string }) {
  return (
    <Bas id={`nw-${derece}`}>
      {(NORWOOD[derece] ?? []).map(([cx, cy, rx, ry], i) => (
        <ellipse key={i} cx={cx} cy={cy} rx={rx} ry={ry} fill={TEN} />
      ))}
    </Bas>
  );
}

export function LudwigCizimi({ derece }: { derece: string }) {
  const l = LUDWIG[derece] ?? LUDWIG["1"];
  const [cx, cy, rx, ry] = l.incelme;
  return (
    <Bas id={`lw-${derece}`}>
      {/* yaygın incelme: ten rengi bölge üzerinde seyrek saç telleri */}
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={TEN} opacity="0.85" />
      {Array.from({ length: 9 }, (_, i) => {
        const x = cx - rx + ((i + 0.5) * (2 * rx)) / 9;
        return <line key={i} x1={x} y1={cy - ry * 0.85} x2={x} y2={cy + ry * 0.85} stroke={SAC} strokeWidth="0.9" opacity="0.55" />;
      })}
      {/* ayrım çizgisi */}
      <line x1="50" y1="12" x2="50" y2="78" stroke={TEN} strokeWidth={l.cizgi} />
    </Bas>
  );
}
