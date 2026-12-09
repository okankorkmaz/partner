/** Fynda işareti: yuvarlatılmış kare içinde halkalı pusula yıldızı (tasarım sistemi). */
export function LogoIsaret({ boyut = 36, ters = false }: { boyut?: number; ters?: boolean }) {
  const zemin = ters ? "#0F1E3D" : "#C9A86A";
  const isaret = ters ? "#C9A86A" : "#0F1E3D";
  return (
    <svg width={boyut} height={boyut} viewBox="0 0 36 36" aria-hidden="true" className="flex-none">
      <rect width="36" height="36" rx="10" fill={zemin} />
      <circle cx="18" cy="18" r="10.5" stroke={isaret} strokeWidth="1.5" fill="none" opacity=".55" />
      <path d="M18 5.5L20 16L30.5 18L20 20L18 30.5L16 20L5.5 18L16 16Z" fill={isaret} />
      <circle cx="18" cy="18" r="1.7" fill={zemin} />
    </svg>
  );
}

/** Lacivert zemin üzerinde dekoratif halkalar ve parıltılar (giriş ekranı). */
export function ArkaDesen({ className, style }: { className?: string; style?: React.CSSProperties }) {
  const parilti = (x: number, y: number, r: number) =>
    `M${x} ${y - r}C${x + r * 0.15} ${y - r * 0.15} ${x + r * 0.15} ${y - r * 0.15} ${x + r} ${y}` +
    `C${x + r * 0.15} ${y + r * 0.15} ${x + r * 0.15} ${y + r * 0.15} ${x} ${y + r}` +
    `C${x - r * 0.15} ${y + r * 0.15} ${x - r * 0.15} ${y + r * 0.15} ${x - r} ${y}` +
    `C${x - r * 0.15} ${y - r * 0.15} ${x - r * 0.15} ${y - r * 0.15} ${x} ${y - r}Z`;
  return (
    <svg viewBox="0 0 600 600" aria-hidden="true" className={className} style={style}>
      {[90, 150, 210, 270].map((r, i) => (
        <circle key={r} cx="300" cy="300" r={r} stroke="#C9A86A" strokeWidth="1.6" fill="none" opacity={0.5 - i * 0.1} />
      ))}
      <circle cx="300" cy="300" r="290" stroke="#2A3D66" strokeWidth="2" fill="none" />
      <path d={parilti(300, 300, 34)} fill="#C9A86A" opacity=".8" />
      <path d={parilti(447, 186, 12)} fill="#C9A86A" opacity=".7" />
      <path d={parilti(156, 420, 9)} fill="#C9A86A" opacity=".6" />
      <circle cx="510" cy="300" r="4" fill="#C9A86A" />
      <circle cx="300" cy="90" r="4" fill="#C9A86A" />
      <circle cx="150" cy="300" r="3.5" fill="#C9A86A" />
    </svg>
  );
}
