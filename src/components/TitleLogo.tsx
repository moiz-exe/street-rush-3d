export function TitleLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="select-none">
      <svg
        viewBox="0 0 436 112"
        className={compact ? 'w-56 h-auto' : 'w-full max-w-[350px] h-auto'}
        role="img"
        aria-label="STREET RUSH 3D — Drive Fast. Rule The Streets."
      >
        <defs>
          <linearGradient id="srBlueOrange" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#00d4ff" />
            <stop offset="55%" stopColor="#9b5cff" />
            <stop offset="100%" stopColor="#ff6a00" />
          </linearGradient>
        </defs>
        {/* Speed slash emblem bars */}
        <polygon points="4,16 42,16 32,26 0,26" fill="#00d4ff" />
        <polygon points="48,16 68,16 58,26 38,26" fill="#ff6a00" />
        <polygon points="74,16 86,16 76,26 64,26" fill="#9b5cff" />
        <line x1="94" y1="21" x2="424" y2="21" stroke="#1e293b" strokeWidth="2" />

        {/* Main display title with deterministic width so fallback fonts never collide with 3D badge */}
        <text
          x="6"
          y="67"
          fill="#f8fafc"
          fontFamily="'Chakra Petch', sans-serif"
          fontWeight="700"
          fontStyle="italic"
          fontSize="43"
          textLength="312"
          lengthAdjust="spacingAndGlyphs"
          stroke="#050814"
          strokeWidth="4"
          paintOrder="stroke fill"
        >
          STREET RUSH
        </text>

        {/* 3D chamfer badge */}
        <polygon points="342,28 428,28 414,72 328,72" fill="#ff6a00" />
        <polygon points="346,32 422,32 410,68 334,68" fill="#0a0e1b" />
        <text
          x="378"
          y="60"
          textAnchor="middle"
          fill="#00d4ff"
          fontFamily="'Chakra Petch', sans-serif"
          fontWeight="700"
          fontStyle="italic"
          fontSize="30"
        >
          3D
        </text>

        {/* Underline accent & tagline */}
        <rect x="6" y="79" width="388" height="3" fill="url(#srBlueOrange)" />
        <text
          x="8"
          y="102"
          fill="#cbd5e1"
          fontFamily="'Rajdhani', sans-serif"
          fontWeight="700"
          fontSize="16"
          letterSpacing="4.2"
        >
          DRIVE FAST. RULE THE STREETS.
        </text>
      </svg>
    </div>
  );
}
