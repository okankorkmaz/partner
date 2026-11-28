/** Hafif, bağımlılıksız SVG grafikler (ana sayfa kartları için). */

export function Kivrim({ degerler, renk, id }: { degerler: number[]; renk: string; id: string }) {
  const g = 280;
  const y = 56;
  const enBuyuk = Math.max(1, ...degerler);
  const adim = degerler.length > 1 ? g / (degerler.length - 1) : g;
  const noktalar = degerler.map((d, i) => [i * adim, y - 6 - (d / enBuyuk) * (y - 14)] as const);
  // Yumuşak eğri (Catmull-Rom → Bezier)
  let yol = `M${noktalar[0]?.[0] ?? 0},${noktalar[0]?.[1] ?? y}`;
  for (let i = 0; i < noktalar.length - 1; i++) {
    const p0 = noktalar[i - 1] ?? noktalar[i];
    const p1 = noktalar[i];
    const p2 = noktalar[i + 1];
    const p3 = noktalar[i + 2] ?? p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    yol += ` C${c1[0]},${c1[1]} ${c2[0]},${c2[1]} ${p2[0]},${p2[1]}`;
  }
  return (
    <svg viewBox={`0 0 ${g} ${y}`} preserveAspectRatio="none" className="h-14 w-full" aria-hidden="true">
      <defs>
        <linearGradient id={`kivrim-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={renk} stopOpacity="0.28" />
          <stop offset="1" stopColor={renk} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${yol} L${g},${y} L0,${y} Z`} fill={`url(#kivrim-${id})`} />
      <path d={yol} fill="none" stroke={renk} strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export interface CubukVerisi {
  etiket: string;
  a: number;
  b: number;
}

function guzelUst(n: number) {
  if (n <= 5) return 5;
  const us = Math.pow(10, Math.floor(Math.log10(n)));
  const k = n / us;
  const adim = k <= 2 ? 2 : k <= 5 ? 5 : 10;
  return adim * us;
}

/** Gruplanmış çubuk grafik (a: lacivert, b: altın) ve a için çizgi. */
export function CubukGrafik({ veri, aAdi, bAdi }: { veri: CubukVerisi[]; aAdi: string; bAdi: string }) {
  const G = 720;
  const Y = 260;
  const sol = 40;
  const alt = 30;
  const ust = guzelUst(Math.max(1, ...veri.flatMap((v) => [v.a, v.b])));
  const yukseklik = Y - alt - 10;
  const grup = (G - sol) / Math.max(1, veri.length);
  const cubuk = Math.min(34, grup / 4);
  const yKoord = (d: number) => 10 + yukseklik - (d / ust) * yukseklik;
  const cizgiler = [0, 0.2, 0.4, 0.6, 0.8, 1].map((o) => Math.round(ust * o));
  const cizgiYolu = veri.map((v, i) => `${i ? "L" : "M"}${sol + grup * i + grup / 2 - cubuk / 2 - 3},${yKoord(v.a)}`).join(" ");

  return (
    <figure>
      <figcaption className="mb-2 flex justify-end gap-5 text-sm text-metin">
        <span className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-full bg-lacivert-900" /> {aAdi}
        </span>
        <span className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-full bg-altin-500" /> {bAdi}
        </span>
      </figcaption>
      <div className="-mx-2 overflow-x-auto px-2">
      <svg viewBox={`0 0 ${G} ${Y}`} className="h-auto w-full min-w-[520px]" role="img" aria-label={`${aAdi} ve ${bAdi}, aylık`}>
        {cizgiler.map((c) => (
          <g key={c}>
            <line x1={sol} x2={G} y1={yKoord(c)} y2={yKoord(c)} stroke="#e5e9f2" />
            <text x={sol - 8} y={yKoord(c) + 4} textAnchor="end" fontSize="12" fill="#5b6781">
              {c}
            </text>
          </g>
        ))}
        {veri.map((v, i) => {
          const x = sol + grup * i + grup / 2;
          return (
            <g key={v.etiket}>
              <rect x={x - cubuk - 3} y={yKoord(v.a)} width={cubuk} height={Math.max(0, 10 + yukseklik - yKoord(v.a))} rx="4" fill="#0b1f3f">
                <title>{`${v.etiket} – ${aAdi}: ${v.a}`}</title>
              </rect>
              <rect x={x + 3} y={yKoord(v.b)} width={cubuk} height={Math.max(0, 10 + yukseklik - yKoord(v.b))} rx="4" fill="#d9a93a">
                <title>{`${v.etiket} – ${bAdi}: ${v.b}`}</title>
              </rect>
              <text x={x} y={Y - 8} textAnchor="middle" fontSize="13" fill="#0f1d36">
                {v.etiket}
              </text>
            </g>
          );
        })}
        <path d={cizgiYolu} fill="none" stroke="#1b3f7a" strokeWidth="2" />
        {veri.map((v, i) => (
          <circle key={v.etiket} cx={sol + grup * i + grup / 2 - cubuk / 2 - 3} cy={yKoord(v.a)} r="5" fill="#1b3f7a" stroke="#fff" strokeWidth="2" />
        ))}
      </svg>
      </div>
    </figure>
  );
}

export interface DilimVerisi {
  ad: string;
  deger: number;
  renk: string;
}

export function HalkaGrafik({ dilimler, toplamEtiketi = "Toplam" }: { dilimler: DilimVerisi[]; toplamEtiketi?: string }) {
  const toplam = dilimler.reduce((t, d) => t + d.deger, 0);
  const r = 70;
  const cevre = 2 * Math.PI * r;
  let birikim = 0;
  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row sm:justify-between">
      <svg viewBox="0 0 200 200" className="h-48 w-48 shrink-0" role="img" aria-label="Satış aşamalarının dağılımı">
        <circle cx="100" cy="100" r={r} fill="none" stroke="#e5e9f2" strokeWidth="34" />
        {toplam > 0 &&
          dilimler.map((d) => {
            const uzunluk = (d.deger / toplam) * cevre;
            const el = (
              <circle
                key={d.ad}
                cx="100"
                cy="100"
                r={r}
                fill="none"
                stroke={d.renk}
                strokeWidth="34"
                strokeDasharray={`${Math.max(0, uzunluk - 2)} ${cevre}`}
                strokeDashoffset={-birikim}
                transform="rotate(-90 100 100)"
              >
                <title>{`${d.ad}: ${d.deger}`}</title>
              </circle>
            );
            birikim += uzunluk;
            return el;
          })}
        <g>
          <text x="100" y="100" textAnchor="middle" fontSize="34" fontWeight="800" fill="#0b1f3f">
            {toplam}
          </text>
          <text x="100" y="124" textAnchor="middle" fontSize="14" fill="#0f1d36">
            {toplamEtiketi}
          </text>
        </g>
      </svg>
      <ul className="w-full space-y-4">
        {dilimler.map((d) => (
          <li key={d.ad} className="flex items-center gap-3 text-[15px]">
            <span className="h-3.5 w-3.5 shrink-0 rounded-full" style={{ background: d.renk }} />
            <span className="flex-1">{d.ad}</span>
            <span className="font-semibold tabular-nums">%{toplam ? Math.round((d.deger / toplam) * 100) : 0}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
