// Frasco de producto ilustrado con la etiqueta EleviaMD.
export function Vial({ name, className = "" }: { name: string; className?: string }) {
  const id = name.replace(/[^a-z0-9]/gi, "");
  return (
    <svg viewBox="0 0 120 240" className={className} role="img" aria-label={`Frasco EleviaMD ${name}`}>
      <defs>
        <linearGradient id={`glass-${id}`} x1="0" x2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.55" />
          <stop offset="0.18" stopColor="#f3ece2" stopOpacity="0.25" />
          <stop offset="0.5" stopColor="#ffffff" stopOpacity="0.08" />
          <stop offset="0.82" stopColor="#d9c8b4" stopOpacity="0.35" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0.5" />
        </linearGradient>
        <linearGradient id={`cap-${id}`} x1="0" x2="1">
          <stop offset="0" stopColor="#3a0913" />
          <stop offset="0.35" stopColor="#7a1a2e" />
          <stop offset="0.65" stopColor="#5a1020" />
          <stop offset="1" stopColor="#2a060d" />
        </linearGradient>
        <linearGradient id={`metal-${id}`} x1="0" x2="1">
          <stop offset="0" stopColor="#9c9488" />
          <stop offset="0.4" stopColor="#f1ece4" />
          <stop offset="0.7" stopColor="#bdb5a9" />
          <stop offset="1" stopColor="#857d72" />
        </linearGradient>
      </defs>
      <ellipse cx="60" cy="232" rx="40" ry="5" fill="#1f0a0d" opacity="0.18" />
      <rect x="30" y="8" width="60" height="26" rx="5" fill={`url(#cap-${id})`} />
      <rect x="27" y="32" width="66" height="20" rx="2" fill={`url(#metal-${id})`} />
      <path d="M36 52h48v10c0 4 14 8 14 22v136a10 10 0 0 1-10 10H32a10 10 0 0 1-10-10V84c0-14 14-18 14-22z" fill="#f7f1e8" opacity="0.3" />
      <path d="M36 52h48v10c0 4 14 8 14 22v136a10 10 0 0 1-10 10H32a10 10 0 0 1-10-10V84c0-14 14-18 14-22z" fill={`url(#glass-${id})`} stroke="#c9b8a3" strokeOpacity="0.6" />
      <rect x="22" y="112" width="76" height="78" fill="#fbf7f1" opacity="0.92" />
      <text x="60" y="140" textAnchor="middle" fontFamily="var(--font-instrument-serif)" fontSize="15" fill="#4b0d1a">Elevia<tspan fill="#c8a165" fontSize="11">MD</tspan></text>
      <line x1="40" x2="80" y1="150" y2="150" stroke="#c8a165" strokeWidth="0.6" />
      <text
        x="60"
        y="168"
        textAnchor="middle"
        fontFamily="var(--font-archivo)"
        fontSize={name.length > 9 ? 7 : 9}
        letterSpacing={name.length > 9 ? 0.6 : 1.4}
        fill="#1f0a0d"
        {...(name.length > 9 ? { textLength: 68, lengthAdjust: "spacingAndGlyphs" } : {})}
      >
        {name.toUpperCase()}
      </text>
      <rect x="27" y="62" width="5" height="150" rx="2.5" fill="#ffffff" opacity="0.45" />
    </svg>
  );
}
