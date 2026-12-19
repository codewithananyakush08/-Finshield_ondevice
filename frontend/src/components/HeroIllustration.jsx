export default function HeroIllustration() {
  return (
    <div className="relative w-full max-w-sm mx-auto select-none">
      <div className="absolute -inset-4 bg-emerald-500/10 blur-2xl rounded-full pointer-events-none" />
      <svg
        viewBox="0 0 360 300"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="relative w-full h-auto"
      >
        {/* Outer Radar Rings */}
        <circle cx="180" cy="150" r="120" stroke="#10B981" strokeOpacity="0.22" strokeWidth="1.5" strokeDasharray="6 6" />
        <circle cx="180" cy="150" r="88" stroke="#06B6D4" strokeOpacity="0.28" strokeWidth="1.5" />
        <circle cx="180" cy="150" r="54" stroke="#10B981" strokeOpacity="0.35" strokeWidth="1.5" />

        {/* Crosshairs */}
        <line x1="45" y1="150" x2="315" y2="150" stroke="#1E293B" strokeWidth="1" />
        <line x1="180" y1="15" x2="180" y2="285" stroke="#1E293B" strokeWidth="1" />

        {/* Rotating Radar Sweep Wedge */}
        <g className="animate-radar-spin">
          <path
            d="M180 150 L180 30 A120 120 0 0 1 284 90 Z"
            fill="url(#radarGrad)"
          />
          <line x1="180" y1="150" x2="180" y2="30" stroke="#34D399" strokeWidth="2" />
        </g>

        {/* Threat Blips */}
        <circle cx="242" cy="96" r="5" fill="#EF4444" className="animate-ping" />
        <circle cx="242" cy="96" r="4" fill="#EF4444" />
        <circle cx="112" cy="198" r="4" fill="#F59E0B" className="animate-pulse" />
        <circle cx="230" cy="212" r="3.5" fill="#06B6D4" />

        {/* Center Shield Core */}
        <path
          d="M180 104 L142 120 V152 C142 178 158 201 180 209 C202 201 218 178 218 152 V120 L180 104Z"
          fill="#0F172A"
          stroke="#10B981"
          strokeWidth="2.5"
        />
        <path
          d="M167 156 L176 165 L195 144"
          stroke="#34D399"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Floating Telemetry Tags */}
        <rect x="20" y="34" width="114" height="24" rx="6" fill="#0F172A" stroke="#1E293B" />
        <circle cx="33" cy="46" r="3.5" fill="#10B981" />
        <text x="43" y="50" fill="#94A3B8" fontSize="10" fontFamily="monospace">APK_TRAP: BLOCKED</text>

        <rect x="228" y="242" width="116" height="24" rx="6" fill="#0F172A" stroke="#1E293B" />
        <circle cx="241" cy="254" r="3.5" fill="#EF4444" />
        <text x="251" y="258" fill="#FCA5A5" fontSize="10" fontFamily="monospace">PHISH_URI: CAUGHT</text>

        <defs>
          <linearGradient id="radarGrad" x1="180" y1="30" x2="284" y2="90" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#10B981" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#10B981" stopOpacity="0.0" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
}