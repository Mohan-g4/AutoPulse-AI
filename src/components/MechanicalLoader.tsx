import { useEffect, useState } from 'react';

interface Props {
  title?: string;
  stages?: string[];
}

const DEFAULT_STAGES = [
  'Sampling OBD-II sensor channels and thermal delta...',
  'Cross-referencing mechanical wear & combustion trim...',
  'Calculating Remaining Useful Life and service priority...',
];

function GearPath({
  cx,
  cy,
  outerR,
  innerR,
  teeth,
}: {
  cx: number;
  cy: number;
  outerR: number;
  innerR: number;
  teeth: number;
}) {
  const step = (Math.PI * 2) / teeth;
  const parts: string[] = [];

  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.22;
    const a2 = a0 + step * 0.34;
    const a3 = a0 + step * 0.66;
    const a4 = a0 + step * 0.78;

    const pt = (angle: number, r: number) =>
      `${(cx + Math.cos(angle) * r).toFixed(2)},${(cy + Math.sin(angle) * r).toFixed(2)}`;

    parts.push(
      `${i === 0 ? 'M' : 'L'} ${pt(a0, innerR)} L ${pt(a1, innerR)} L ${pt(a2, outerR)} L ${pt(a3, outerR)} L ${pt(a4, innerR)}`,
    );
  }
  parts.push('Z');
  return <path d={parts.join(' ')} />;
}

export function MechanicalLoader({
  title = 'Analyzing Powertrain Telemetry',
  stages = DEFAULT_STAGES,
}: Props) {
  const [stageIdx, setStageIdx] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setStageIdx((prev) => (prev + 1) % stages.length);
    }, 1700);
    return () => window.clearInterval(timer);
  }, [stages.length]);

  return (
    <div
      className="border border-slate-200 rounded-xl bg-slate-50/80 p-6 flex flex-col items-center justify-center text-center space-y-4"
      role="status"
      aria-live="polite"
    >
      <svg
        viewBox="0 0 320 140"
        className="w-full max-w-[300px] h-32 overflow-visible"
        aria-hidden="true"
      >
        {/* Engine Block & Cylinder Housing */}
        <rect
          x="22"
          y="22"
          width="116"
          height="96"
          rx="10"
          fill="#FFFFFF"
          stroke="#CBD5E1"
          strokeWidth="1.5"
        />
        {/* Cylinder Bore A */}
        <rect x="38" y="32" width="34" height="58" rx="4" fill="#F1F5F9" stroke="#CBD5E1" strokeWidth="1" />
        {/* Cylinder Bore B */}
        <rect x="88" y="32" width="34" height="58" rx="4" fill="#F1F5F9" stroke="#CBD5E1" strokeWidth="1" />

        {/* Piston A + Connecting Rod */}
        <g className="animate-piston-a">
          <g className="animate-conrod-a" style={{ transformOrigin: '55px 52px' }}>
            <line x1="55" y1="52" x2="55" y2="96" stroke="#64748B" strokeWidth="4" strokeLinecap="round" />
          </g>
          <rect x="41" y="38" width="28" height="20" rx="3" fill="#0F172A" />
          <line x1="42" y1="43" x2="68" y2="43" stroke="#94A3B8" strokeWidth="1.2" />
          <line x1="42" y1="47" x2="68" y2="47" stroke="#94A3B8" strokeWidth="1.2" />
          <circle cx="55" cy="52" r="2.5" fill="#E2E8F0" />
        </g>

        {/* Piston B + Connecting Rod */}
        <g className="animate-piston-b">
          <g className="animate-conrod-b" style={{ transformOrigin: '105px 52px' }}>
            <line x1="105" y1="52" x2="105" y2="96" stroke="#64748B" strokeWidth="4" strokeLinecap="round" />
          </g>
          <rect x="91" y="38" width="28" height="20" rx="3" fill="#0F172A" />
          <line x1="92" y1="43" x2="118" y2="43" stroke="#94A3B8" strokeWidth="1.2" />
          <line x1="92" y1="47" x2="118" y2="47" stroke="#94A3B8" strokeWidth="1.2" />
          <circle cx="105" cy="52" r="2.5" fill="#E2E8F0" />
        </g>

        {/* Crankshaft Journal */}
        <line x1="34" y1="98" x2="126" y2="98" stroke="#475569" strokeWidth="3" strokeLinecap="round" />
        <g className="animate-fan-cw" style={{ transformOrigin: '80px 98px' }}>
          <circle cx="80" cy="98" r="10" fill="#1E293B" stroke="#94A3B8" strokeWidth="1.5" />
          <circle cx="80" cy="92" r="2.5" fill="#38BDF8" />
        </g>

        {/* Drive Shaft Coupling */}
        <line x1="138" y1="74" x2="165" y2="74" stroke="#94A3B8" strokeWidth="3" strokeDasharray="3 3" />

        {/* Meshed Spur Gear 1 (Large Drive Gear, 12 teeth) */}
        <g className="animate-gear-cw" style={{ transformOrigin: '198px 74px' }}>
          <g fill="#0F172A" stroke="#334155" strokeWidth="1">
            <GearPath cx={198} cy={74} outerR={34} innerR={26} teeth={12} />
          </g>
          <circle cx="198" cy="74" r="18" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.5" />
          <circle cx="198" cy="74" r="6" fill="#0F172A" />
          <line x1="198" y1="56" x2="198" y2="92" stroke="#94A3B8" strokeWidth="2" />
          <line x1="180" y1="74" x2="216" y2="74" stroke="#94A3B8" strokeWidth="2" />
        </g>

        {/* Meshed Spur Gear 2 (Driven Pinion Gear, 9 teeth) */}
        <g className="animate-gear-ccw" style={{ transformOrigin: '253px 54px' }}>
          <g fill="#1D4ED8" stroke="#1E40AF" strokeWidth="1">
            <GearPath cx={253} cy={54} outerR={26} innerR={19} teeth={9} />
          </g>
          <circle cx="253" cy="54" r="11" fill="#FFFFFF" stroke="#BFDBFE" strokeWidth="1.5" />
          <circle cx="253" cy="54" r="4" fill="#1D4ED8" />
        </g>

        {/* Cooling / Alternator Pulley Wheel */}
        <g className="animate-fan-cw" style={{ transformOrigin: '266px 102px' }}>
          <circle cx="266" cy="102" r="18" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="2" />
          <path d="M 266 86 Q 272 95 266 102 Q 260 95 266 86 Z" fill="#334155" />
          <path d="M 282 102 Q 273 108 266 102 Q 273 96 282 102 Z" fill="#334155" />
          <path d="M 266 118 Q 260 109 266 102 Q 272 109 266 118 Z" fill="#334155" />
          <path d="M 250 102 Q 259 96 266 102 Q 259 108 250 102 Z" fill="#334155" />
          <circle cx="266" cy="102" r="3.5" fill="#0F172A" />
        </g>
      </svg>

      <div className="space-y-1">
        <p className="text-sm font-semibold text-slate-900">{title}</p>
        <p className="text-xs text-slate-500 font-mono transition-opacity duration-200">
          {stages[stageIdx]}
        </p>
      </div>
    </div>
  );
}
