import type { DiagnosticScanRecord } from '../lib/types';

interface Props {
  scans: DiagnosticScanRecord[];
}

export function TelemetryTrendChart({ scans }: Props) {
  const ordered = [...scans]
    .sort((a, b) => (a.createdAtMs ?? 0) - (b.createdAtMs ?? 0))
    .slice(-10);

  if (ordered.length === 0) {
    return (
      <div className="h-52 flex items-center justify-center border border-dashed border-slate-200 rounded-lg bg-slate-50/50 text-sm text-slate-500">
        Run a telemetry diagnostic scan to plot historical health and risk curves.
      </div>
    );
  }

  const width = 640;
  const height = 200;
  const padLeft = 40;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 32;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const points = ordered.map((scan, idx) => {
    const x =
      ordered.length === 1
        ? padLeft + innerW / 2
        : padLeft + (idx / (ordered.length - 1)) * innerW;
    const health = Math.max(0, Math.min(100, 100 - scan.overallRiskScore));
    const yHealth = padTop + ((100 - health) / 100) * innerH;
    const yRisk = padTop + ((100 - scan.overallRiskScore) / 100) * innerH;
    return {
      x,
      yHealth,
      yRisk,
      health,
      risk: scan.overallRiskScore,
      temp: scan.engineTempC,
      km: scan.mileageKm,
    };
  });

  const healthPath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.yHealth.toFixed(1)}`)
    .join(' ');
  const riskPath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.yRisk.toFixed(1)}`)
    .join(' ');

  return (
    <div className="w-full">
      <div className="flex items-center justify-between mb-3 text-xs text-slate-500">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5 text-slate-700 font-medium">
            <span className="w-3 h-0.5 bg-slate-900 inline-block" />
            Health Index (%)
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-600">
            <span className="w-3 h-0.5 bg-amber-600 inline-block" />
            Fault Risk (%)
          </span>
        </div>
        <span className="font-mono tabular-nums">
          Last {ordered.length} {ordered.length === 1 ? 'scan' : 'scans'}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-48 overflow-visible"
        role="img"
        aria-label="Vehicle health and fault risk trend chart"
      >
        {[0, 25, 50, 75, 100].map((tick) => {
          const y = padTop + ((100 - tick) / 100) * innerH;
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={y}
                y2={y}
                stroke="#E2E8F0"
                strokeWidth="1"
              />
              <text
                x={padLeft - 8}
                y={y + 3}
                textAnchor="end"
                className="fill-slate-400 text-[10px] font-mono"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {points.length > 1 && (
          <>
            <path
              d={riskPath}
              fill="none"
              stroke="#D97706"
              strokeWidth="2"
              strokeDasharray="4 3"
              strokeLinecap="round"
            />
            <path
              d={healthPath}
              fill="none"
              stroke="#0F172A"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        )}

        {points.map((p, idx) => (
          <g key={idx}>
            <circle cx={p.x} cy={p.yRisk} r="3.5" fill="#D97706" />
            <circle cx={p.x} cy={p.yHealth} r="4.5" fill="#0F172A" stroke="#FFFFFF" strokeWidth="1.5" />
            <text
              x={p.x}
              y={height - 8}
              textAnchor="middle"
              className="fill-slate-500 text-[10px] font-mono"
            >
              {(p.km / 1000).toFixed(1)}k
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}
