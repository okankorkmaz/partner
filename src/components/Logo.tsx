/** Proje 1 logosu: altın tonlu saç kökü damlası ve kavis. */
export function LogoIsaret({ className = "h-12 w-12" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="logo-altin" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f0d58f" />
          <stop offset="0.55" stopColor="#c9a24a" />
          <stop offset="1" stopColor="#8f6a1f" />
        </linearGradient>
      </defs>
      {/* saç teli */}
      <path d="M33 4c-6 8-4 16 0 22" fill="none" stroke="url(#logo-altin)" strokeWidth="2.6" strokeLinecap="round" />
      {/* damla / kök */}
      <path
        d="M32 22c5 7 9 12.5 9 18.5a9 9 0 0 1-18 0C23 34.5 27 29 32 22z"
        fill="none"
        stroke="url(#logo-altin)"
        strokeWidth="3"
      />
      <circle cx="32" cy="41" r="3.2" fill="url(#logo-altin)" />
      {/* kavis */}
      <path d="M6 44c10 12 40 14 52-4" fill="none" stroke="url(#logo-altin)" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ acik = false, kucuk = false }: { acik?: boolean; kucuk?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <LogoIsaret className={kucuk ? "h-10 w-10" : "h-14 w-14"} />
      <div className="leading-tight">
        <div className={`${kucuk ? "text-xl" : "text-3xl"} font-extrabold tracking-tight ${acik ? "text-white" : "text-lacivert-900"}`}>
          Proje 1
        </div>
        <div className={`text-xs font-medium ${acik ? "text-white/80" : "text-lacivert-800"}`}>
          Saç Ekimi CRM &amp; İş Ortağı Yönetimi
        </div>
      </div>
    </div>
  );
}
