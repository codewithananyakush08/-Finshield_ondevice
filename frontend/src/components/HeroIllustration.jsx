export default function HeroIllustration() {
  return (
    <div className="relative w-full max-w-md mx-auto select-none py-4">
      <div className="absolute inset-0 bg-emerald-500/15 blur-3xl rounded-full pointer-events-none" />

      <svg
        viewBox="0 0 420 320"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="relative w-full h-auto"
      >
        {/* Radiating Circuit Lines (CYBERA Style) */}
        <g stroke="#10B981" strokeOpacity="0.25" strokeWidth="1.5">
          <path d="M210 160 L90 160 L65 135" />
          <path d="M210 160 L330 160 L355 135" />
          <path d="M210 160 L120 220 L80 220" />
          <path d="M210 160 L300 220 L345 220" />
          <path d="M210 160 L145 75 L105 75" />
          <path d="M210 160 L275 75 L315 75" />
          <circle cx="65" cy="135" r="3" fill="#10B981" />
          <circle cx="355" cy="135" r="3" fill="#06B6D4" />
          <circle cx="80" cy="220" r="3" fill="#10B981" />
          <circle cx="345" cy="220" r="3" fill="#06B6D4" />
        </g>

        {/* Glowing Base Pedestal */}
        <ellipse cx="210" cy="255" rx="108" ry="22" fill="#064E3B" fillOpacity="0.55" stroke="#10B981" strokeOpacity="0.5" strokeWidth="1.5" />
        <ellipse cx="210" cy="250" rx="76" ry="14" fill="#10B981" fillOpacity="0.22" />

        {/* Center Glowing 3D Shield (Floating Animation) */}
        <g className="animate-float">
          <path
            d="M210 66 L142 94 V154 C142 198 171 235 210 248 C249 235 278 198 278 154 V94 L210 66Z"
            fill="url(#shieldBody)"
            stroke="#34D399"
            strokeWidth="3"
          />
          <path
            d="M210 82 L156 104 V153 C156 189 180 219 210 230 C240 219 264 189 264 153 V104 L210 82Z"
            fill="#022C22"
            fillOpacity="0.65"
            stroke="#10B981"
            strokeOpacity="0.4"
          />
          <path
            d="M186 156 L203 173 L238 136"
            stroke="#34D399"
            strokeWidth="9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>

        {/* Floating Card Left: HTTPS Verified */}
        <g className="animate-float-delay">
          <rect x="18" y="64" width="128" height="48" rx="10" fill="#0B1622" stroke="#1E293B" strokeWidth="1.5" />
          <circle cx="36" cy="82" r="4" fill="#10B981" />
          <text x="46" y="86" fill="#E2E8F0" fontSize="10" fontFamily="sans-serif" fontWeight="600">sbi.co.in</text>
          <text x="32" y="102" fill="#34D399" fontSize="9.5" fontFamily="monospace">Status: Verified Safe</text>
        </g>

        {/* Floating Card Right: Risk Score 10/100 */}
        <g className="animate-float">
          <rect x="284" y="105" width="118" height="58" rx="10" fill="#0B1622" stroke="#10B981" strokeOpacity="0.45" strokeWidth="1.5" />
          <text x="298" y="124" fill="#94A3B8" fontSize="9.5" fontFamily="sans-serif">Risk Score</text>
          <text x="298" y="144" fill="#FFFFFF" fontSize="16" fontFamily="monospace" fontWeight="bold">10/100</text>
          <text x="298" y="156" fill="#34D399" fontSize="9" fontFamily="sans-serif">Very Low Risk</text>
        </g>

        {/* Floating Lock Pill Bottom Left */}
        <g className="animate-float">
          <rect x="44" y="165" width="52" height="46" rx="12" fill="#0B1622" stroke="#10B981" strokeOpacity="0.4" strokeWidth="1.5" />
          <rect x="61" y="185" width="18" height="14" rx="3" fill="#10B981" />
          <path d="M65 185V180C65 177.2 67.2 175 70 175C72.8 175 75 177.2 75 180V185" stroke="#34D399" strokeWidth="2.5" strokeLinecap="round" />
        </g>

        <defs>
          <linearGradient id="shieldBody" x1="210" y1="66" x2="210" y2="248" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#10B981" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#065F46" stopOpacity="0.95" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
}