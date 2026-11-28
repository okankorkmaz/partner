/** Proje 1 işareti: yuvarlatılmış kare içinde üç saç teli (tasarım sistemi). */
export function LogoIsaret({ boyut = 36, ters = false }: { boyut?: number; ters?: boolean }) {
  return (
    <svg width={boyut} height={boyut} viewBox="0 0 36 36" aria-hidden="true" className="flex-none">
      <rect width="36" height="36" rx="10" fill={ters ? "#0F1E3D" : "#C9A86A"} />
      <path
        d="M11 27c0-6 2-10 5-14M18 27c0-7 1-11 3-16M25 27c0-5-1-9-3-12"
        stroke={ters ? "#C9A86A" : "#0F1E3D"}
        strokeWidth="2.4"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Lacivert zemin üzerinde dekoratif saç telleri (giriş ekranı). */
export function SacTelleri({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg viewBox="0 0 600 600" aria-hidden="true" className={className} style={style}>
      <path d="M40 560c120-60 400-60 520 0" stroke="#2A3D66" strokeWidth="2" fill="none" />
      <path
        d="M90 540c4-90 30-170 80-240M140 530c2-110 20-200 60-280M190 522c0-120 14-220 44-310M240 516c-2-130 8-240 30-330M290 514c-2-140 4-250 20-350M340 514c0-140-2-250-14-350M390 516c2-130-6-240-26-330M440 522c4-120-8-220-38-310M490 530c6-110-12-200-52-280M540 540c6-90-20-170-68-240"
        stroke="#C9A86A"
        strokeWidth="2.2"
        fill="none"
        strokeLinecap="round"
        opacity=".55"
      />
      <circle cx="170" cy="300" r="4" fill="#C9A86A" />
      <circle cx="234" cy="212" r="4" fill="#C9A86A" />
      <circle cx="310" cy="164" r="4" fill="#C9A86A" />
      <circle cx="364" cy="186" r="4" fill="#C9A86A" />
      <circle cx="438" cy="250" r="4" fill="#C9A86A" />
    </svg>
  );
}
