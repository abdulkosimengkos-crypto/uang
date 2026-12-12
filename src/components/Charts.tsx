import { useState } from 'react';

export interface BarDatum {
  label: string;
  value: number;
  color: string;
  formattedValue?: string;
}

export function SimpleBarChart({
  title,
  subtitle,
  data,
  height = 180,
}: {
  title: string;
  subtitle: string;
  data: BarDatum[];
  height?: number;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const maxVal = Math.max(1, ...data.map((d) => d.value));

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="mb-4">
        <h3 className="font-display text-sm font-bold text-slate-900">{title}</h3>
        <p className="text-xs text-slate-500">{subtitle}</p>
      </div>

      {data.length === 0 ? (
        <div className="flex h-40 items-center justify-center text-xs text-slate-400">
          Belum ada data grafik / No chart data yet
        </div>
      ) : (
        <div className="space-y-3">
          <div
            className="flex items-end gap-4 border-b border-slate-200 pb-2 pt-4"
            style={{ height }}
          >
            {data.map((item, idx) => {
              const pct = Math.max(4, Math.round((item.value / maxVal) * 100));
              const isHovered = hoveredIdx === idx;
              return (
                <div
                  key={item.label}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className="relative flex flex-1 flex-col items-center justify-end h-full group cursor-pointer"
                >
                  {isHovered && (
                    <div className="absolute -top-2 z-10 rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] font-mono tabular-nums text-white shadow-sm whitespace-nowrap">
                      {item.formattedValue ?? item.value.toLocaleString('id-ID')}
                    </div>
                  )}
                  <div
                    className="w-full max-w-[56px] rounded-t-md transition-opacity duration-150"
                    style={{
                      height: `${pct}%`,
                      backgroundColor: item.color,
                      opacity: hoveredIdx !== null && !isHovered ? 0.65 : 1,
                    }}
                  />
                </div>
              );
            })}
          </div>

          <div className="flex items-start justify-between gap-2">
            {data.map((item) => (
              <div key={item.label} className="flex-1 text-center min-w-0">
                <p className="truncate text-[11px] font-medium text-slate-700" title={item.label}>
                  {item.label}
                </p>
                <p className="font-mono text-[11px] font-semibold tabular-nums text-slate-900">
                  {item.formattedValue ?? item.value.toLocaleString('id-ID')}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export interface DonutSlice {
  label: string;
  value: number;
  color: string;
  formattedValue?: string;
}

export function DonutChart({
  title,
  subtitle,
  slices,
  centerLabel,
  centerValue,
}: {
  title: string;
  subtitle: string;
  slices: DonutSlice[];
  centerLabel: string;
  centerValue: string;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const total = slices.reduce((acc, s) => acc + Math.max(0, s.value), 0);

  const radius = 56;
  const circumference = 2 * Math.PI * radius;

  let cumulativeFraction = 0;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="mb-4">
        <h3 className="font-display text-sm font-bold text-slate-900">{title}</h3>
        <p className="text-xs text-slate-500">{subtitle}</p>
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-6">
        <div className="relative h-40 w-40 shrink-0">
          <svg viewBox="0 0 160 160" className="h-full w-full -rotate-90">
            <circle
              cx="80"
              cy="80"
              r={radius}
              fill="transparent"
              stroke="var(--chart-track)"
              strokeWidth="20"
            />
            {total > 0 &&
              slices.map((slice, idx) => {
                const val = Math.max(0, slice.value);
                if (val === 0) return null;
                const fraction = val / total;
                const dashLength = fraction * circumference;
                const dashOffset = -cumulativeFraction * circumference;
                cumulativeFraction += fraction;

                return (
                  <circle
                    key={slice.label}
                    cx="80"
                    cy="80"
                    r={radius}
                    fill="transparent"
                    stroke={slice.color}
                    strokeWidth={hoveredIdx === idx ? 23 : 20}
                    strokeDasharray={`${dashLength} ${circumference}`}
                    strokeDashoffset={dashOffset}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    className="cursor-pointer transition-all duration-150"
                  />
                );
              })}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-3">
            <span className="text-[11px] font-medium text-slate-500">{centerLabel}</span>
            <span className="font-mono text-xs font-bold tabular-nums text-slate-900 truncate max-w-[100px]">
              {centerValue}
            </span>
          </div>
        </div>

        <div className="flex-1 w-full space-y-2.5">
          {slices.map((slice, idx) => {
            const pct = total > 0 ? Math.round((Math.max(0, slice.value) / total) * 100) : 0;
            return (
              <div
                key={slice.label}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className={`flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs transition-colors ${
                  hoveredIdx === idx ? 'bg-slate-50' : ''
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-xs"
                    style={{ backgroundColor: slice.color }}
                  />
                  <span className="truncate font-medium text-slate-700">{slice.label}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0 font-mono tabular-nums">
                  <span className="font-semibold text-slate-900">
                    {slice.formattedValue ?? slice.value.toLocaleString('id-ID')}
                  </span>
                  <span className="text-slate-400">({pct}%)</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export interface TrendPoint {
  label: string;
  value: number;
  formattedValue?: string;
}

export function TrendAreaChart({
  title,
  subtitle,
  points,
  color = '#7c3aed',
}: {
  title: string;
  subtitle: string;
  points: TrendPoint[];
  color?: string;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (points.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="font-display text-sm font-bold text-slate-900">{title}</h3>
        <p className="text-xs text-slate-500">{subtitle}</p>
        <div className="mt-6 flex h-36 items-center justify-center text-xs text-slate-400">
          Belum ada riwayat tren / No trend history yet
        </div>
      </div>
    );
  }

  const width = 420;
  const height = 140;
  const padX = 20;
  const padY = 18;
  const values = points.map((p) => p.value);
  const minVal = Math.min(...values, 0);
  const maxVal = Math.max(...values, 1);
  const span = Math.max(1, maxVal - minVal);

  const coords = points.map((p, idx) => {
    const x =
      points.length === 1
        ? width / 2
        : padX + (idx / (points.length - 1)) * (width - padX * 2);
    const y =
      height - padY - ((p.value - minVal) / span) * (height - padY * 2);
    return { x, y, ...p };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x} ${c.y}`)
    .join(' ');
  const areaPath = `${linePath} L ${coords[coords.length - 1].x} ${height - padY} L ${coords[0].x} ${height - padY} Z`;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <h3 className="font-display text-sm font-bold text-slate-900">{title}</h3>
          <p className="text-xs text-slate-500">{subtitle}</p>
        </div>
        {hoveredIdx !== null && coords[hoveredIdx] && (
          <div className="font-mono text-xs font-semibold tabular-nums text-violet-700">
            {coords[hoveredIdx].label}:{' '}
            {coords[hoveredIdx].formattedValue ??
              coords[hoveredIdx].value.toLocaleString('id-ID')}
          </div>
        )}
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-36 overflow-visible">
        <defs>
          <linearGradient id="trendGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.22" />
            <stop offset="100%" stopColor={color} stopOpacity="0.01" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill="url(#trendGrad)" />
        <path
          d={linePath}
          fill="none"
          stroke={color}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {coords.map((pt, idx) => (
          <g
            key={pt.label + idx}
            onMouseEnter={() => setHoveredIdx(idx)}
            onMouseLeave={() => setHoveredIdx(null)}
            className="cursor-pointer"
          >
            <circle
              cx={pt.x}
              cy={pt.y}
              r={hoveredIdx === idx ? 5.5 : 3.5}
              fill="var(--chart-dot-fill)"
              stroke={color}
              strokeWidth="2.5"
            />
          </g>
        ))}
      </svg>

      <div className="mt-2 flex items-center justify-between text-[11px] font-mono text-slate-500">
        <span>{points[0]?.label}</span>
        <span>{points[points.length - 1]?.label}</span>
      </div>
    </div>
  );
}
