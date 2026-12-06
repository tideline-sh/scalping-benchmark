import React from 'react';
import { TRAIT_AXES, TraitKey, TraitProfile } from '../grades';

interface HexRadarProps {
  profile: TraitProfile;
  modelName: string;
  isBaseline?: boolean;
  compareProfile?: TraitProfile | null;
  compareName?: string;
  traitLabels?: Record<TraitKey, string>;
  variant?: 'mini' | 'full';
}

function vertexAt(cx: number, cy: number, radius: number, idx: number): [number, number] {
  const angleRad = ((-90 + idx * 60) * Math.PI) / 180;
  return [cx + radius * Math.cos(angleRad), cy + radius * Math.sin(angleRad)];
}

function polygonPoints(cx: number, cy: number, maxR: number, values: number[]): string {
  return values
    .map((val, i) => {
      const r = (Math.max(8, Math.min(100, val)) / 100) * maxR;
      const [x, y] = vertexAt(cx, cy, r, i);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

export const HexRadar: React.FC<HexRadarProps> = ({
  profile,
  modelName,
  isBaseline = false,
  compareProfile,
  compareName,
  traitLabels,
  variant = 'full',
}) => {
  const valuesA = TRAIT_AXES.map((ax) => profile.scores[ax.key]);

  if (variant === 'mini') {
    const size = 44;
    const cx = 22;
    const cy = 22;
    const maxR = 18.5;
    const outerRing = polygonPoints(cx, cy, maxR, [100, 100, 100, 100, 100, 100]);
    const midRing = polygonPoints(cx, cy, maxR, [55, 55, 55, 55, 55, 55]);
    const polyA = polygonPoints(cx, cy, maxR, valuesA);
    const strokeColor = isBaseline ? '#5C6B77' : '#1B4D89';
    const fillColor = isBaseline ? 'rgba(92, 107, 119, 0.16)' : 'rgba(27, 77, 137, 0.16)';

    return (
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        direction="ltr"
        className="hex-radar-mini"
        aria-hidden="true"
      >
        <polygon points={outerRing} fill="#FFFFFF" stroke="#C8C4B8" strokeWidth="1" />
        <polygon points={midRing} fill="none" stroke="#E6E3DA" strokeWidth="0.8" />
        {[0, 1, 2].map((i) => {
          const [x1, y1] = vertexAt(cx, cy, maxR, i);
          const [x2, y2] = vertexAt(cx, cy, maxR, i + 3);
          return (
            <line
              key={i}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="#ECE9E0"
              strokeWidth="0.8"
            />
          );
        })}
        <polygon
          points={polyA}
          fill={fillColor}
          stroke={strokeColor}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  // Unified Architectural Instrument Hexagon (generous horizontal margin for CJK/DE/RU/AR labels)
  const w = 372;
  const h = 246;
  const cx = w / 2;
  const cy = 123;
  const maxR = 74;

  const rings = [100, 75, 50, 25];
  const valuesB = compareProfile ? TRAIT_AXES.map((ax) => compareProfile.scores[ax.key]) : null;
  const polyA = polygonPoints(cx, cy, maxR, valuesA);
  const polyB = valuesB ? polygonPoints(cx, cy, maxR, valuesB) : null;

  return (
    <div className="chart-surface">
      <div className="chart-meta-bar" aria-hidden="true">
        <span className="chart-legend-item">
          <span className="chart-swatch chart-swatch-primary" />
          <span>{modelName}</span>
        </span>
        {compareName && compareProfile && (
          <span className="chart-legend-item">
            <span className="chart-swatch chart-swatch-ref" />
            <span>{compareName}</span>
          </span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${w} ${h}`}
        width="100%"
        height="auto"
        direction="ltr"
        role="img"
        aria-label={`Six-axis capability hexagon for ${modelName}: ${TRAIT_AXES.map(
          (ax) => `${traitLabels?.[ax.key] || ax.label} ${profile.scores[ax.key].toFixed(0)}`
        ).join(', ')}`}
        className="chart-svg"
      >
        <defs>
          <radialGradient id="hex-primary-grad" cx="50%" cy="50%" r="55%">
            <stop offset="0%" stopColor="#1B4D89" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#1B4D89" stopOpacity="0.20" />
          </radialGradient>
        </defs>

        {rings.map((pct, rIdx) => {
          const pts = polygonPoints(cx, cy, maxR, [pct, pct, pct, pct, pct, pct]);
          const isOuter = rIdx === 0;
          return (
            <polygon
              key={pct}
              points={pts}
              fill={isOuter ? '#FCFBF8' : 'none'}
              stroke={isOuter ? '#B8B4A6' : '#E6E3DA'}
              strokeWidth={isOuter ? 1.15 : 0.85}
              strokeDasharray={rIdx === 2 ? '2.5 2.5' : undefined}
            />
          );
        })}

        {TRAIT_AXES.map((ax, i) => {
          const [vx, vy] = vertexAt(cx, cy, maxR, i);
          return (
            <line
              key={ax.key}
              x1={cx}
              y1={cy}
              x2={vx}
              y2={vy}
              stroke="#E2DFD5"
              strokeWidth="0.85"
            />
          );
        })}

        {polyB && valuesB && (
          <polygon
            points={polyB}
            fill="rgba(138, 133, 120, 0.07)"
            stroke="#8A8578"
            strokeWidth="1.45"
            strokeDasharray="3.5 2.5"
            strokeLinejoin="round"
          />
        )}

        <polygon
          points={polyA}
          fill="url(#hex-primary-grad)"
          stroke="#1B4D89"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {valuesA.map((val, i) => {
          const r = (Math.max(8, Math.min(100, val)) / 100) * maxR;
          const [px, py] = vertexAt(cx, cy, r, i);
          return (
            <circle
              key={i}
              cx={px}
              cy={py}
              r="3"
              fill="#FFFFFF"
              stroke="#1B4D89"
              strokeWidth="1.75"
            />
          );
        })}

        {TRAIT_AXES.map((ax, i) => {
          const sc = profile.scores[ax.key].toFixed(0);
          const lbl = traitLabels?.[ax.key] || ax.label;
          const [vx, vy] = vertexAt(cx, cy, maxR, i);

          if (i === 0 || i === 3) {
            const labelY = i === 0 ? vy - 12 : vy + 18;
            return (
              <text
                key={ax.key}
                x={cx}
                y={labelY}
                textAnchor="middle"
                fontSize="10.2"
                fontWeight="600"
                fill="#111C24"
                fontFamily="var(--font-display)"
              >
                {lbl}{' '}
                <tspan fill="#4F606E" fontFamily="var(--font-mono)" fontSize="9.6" fontWeight="500">
                  {sc}
                </tspan>
              </text>
            );
          }

          if (i === 1 || i === 2) {
            return (
              <text
                key={ax.key}
                x={vx + 8}
                y={vy + 3.5}
                textAnchor="start"
                fontSize="10.2"
                fontWeight="600"
                fill="#111C24"
                fontFamily="var(--font-display)"
              >
                {lbl}{' '}
                <tspan fill="#4F606E" fontFamily="var(--font-mono)" fontSize="9.6" fontWeight="500">
                  {sc}
                </tspan>
              </text>
            );
          }

          return (
            <text
              key={ax.key}
              x={vx - 8}
              y={vy + 3.5}
              textAnchor="end"
              fontSize="10.2"
              fontWeight="600"
              fill="#111C24"
              fontFamily="var(--font-display)"
            >
              <tspan fill="#4F606E" fontFamily="var(--font-mono)" fontSize="9.6" fontWeight="500">
                {sc}
              </tspan>{' '}
              {lbl}
            </text>
          );
        })}
      </svg>
    </div>
  );
};
