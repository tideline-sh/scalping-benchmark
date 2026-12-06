import React from 'react';
import { CalibrationBin } from '../types';

interface CalibrationPlotProps {
  bins: CalibrationBin[];
  ece: number;
  brier: number;
  modelName: string;
  compareBins?: CalibrationBin[];
  compareName?: string;
}

export const CalibrationPlot: React.FC<CalibrationPlotProps> = ({
  bins,
  ece,
  brier,
  modelName,
  compareBins,
  compareName,
}) => {
  const width = 340;
  const height = 192;
  const padL = 38;
  const padR = 16;
  const padT = 14;
  const padB = 30;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const toX = (p: number) => padL + Math.max(0, Math.min(1, p)) * plotW;
  const toY = (r: number) => padT + (1 - Math.max(0, Math.min(1, r))) * plotH;

  const activeBins = bins.filter(
    (b): b is CalibrationBin & { empirical_rate: number } =>
      b.empirical_rate !== null && b.count > 0
  );

  const compActive = (compareBins || []).filter(
    (b): b is CalibrationBin & { empirical_rate: number } =>
      b.empirical_rate !== null && b.count > 0
  );

  const linePath = activeBins
    .map((b, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(b.pred_prob).toFixed(1)} ${toY(b.empirical_rate).toFixed(1)}`)
    .join(' ');

  const compPath = compActive
    .map((b, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(b.pred_prob).toFixed(1)} ${toY(b.empirical_rate).toFixed(1)}`)
    .join(' ');

  // Hatched miscalibration zone polygon between empirical curve and 1:1 ideal diagonal
  const gapAreaPath =
    activeBins.length > 1
      ? [
          ...activeBins.map(
            (b, idx) =>
              `${idx === 0 ? 'M' : 'L'} ${toX(b.pred_prob).toFixed(1)} ${toY(b.empirical_rate).toFixed(1)}`
          ),
          ...[...activeBins]
            .reverse()
            .map((b) => `L ${toX(b.pred_prob).toFixed(1)} ${toY(b.pred_prob).toFixed(1)}`),
          'Z',
        ].join(' ')
      : '';

  return (
    <div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '6px',
          padding: '5px 8px',
          marginBottom: '6px',
          backgroundColor: 'var(--bg-vellum)',
          border: '1px solid var(--rule-hairline)',
          borderRadius: '6px',
          fontSize: '0.72rem',
        }}
      >
        <span className="num" style={{ fontWeight: 600, color: 'var(--ink-primary)' }}>
          ECE: {ece.toFixed(3)} · Brier: {brier.toFixed(3)}
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ color: '#174BB8', fontWeight: 600 }}>― {modelName}</span>
          {compareName && (
            <span style={{ color: '#8C5808', fontWeight: 600 }}>-- {compareName}</span>
          )}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        width="100%"
        height="auto"
        role="img"
        aria-label={`Probability calibration diagram for ${modelName}, ECE ${ece.toFixed(3)}`}
        style={{
          display: 'block',
          backgroundColor: '#FFFFFF',
          border: '1px solid var(--rule-hairline)',
          borderRadius: '8px',
        }}
      >
        <defs>
          <pattern
            id="cal-gap-hatch"
            width="6"
            height="6"
            patternTransform="rotate(-45 0 0)"
            patternUnits="userSpaceOnUse"
          >
            <rect width="6" height="6" fill="#FAEAE7" fillOpacity="0.45" />
            <line x1="0" y1="0" x2="0" y2="6" stroke="#D97F70" strokeWidth="1.35" strokeOpacity="0.55" />
          </pattern>
        </defs>

        {/* Gridlines */}
        {[0, 0.25, 0.5, 0.75, 1.0].map((tick) => (
          <g key={tick}>
            <line
              x1={padL}
              y1={toY(tick)}
              x2={width - padR}
              y2={toY(tick)}
              stroke="#ECEAE2"
              strokeWidth="1"
            />
            <line
              x1={toX(tick)}
              y1={padT}
              x2={toX(tick)}
              y2={height - padB}
              stroke="#ECEAE2"
              strokeWidth="1"
            />
            <text
              x={padL - 6}
              y={toY(tick) + 3}
              textAnchor="end"
              fill="#4F606E"
              fontSize="9.5"
              fontFamily="var(--font-mono)"
            >
              {(tick * 100).toFixed(0)}%
            </text>
            <text
              x={toX(tick)}
              y={height - 10}
              textAnchor="middle"
              fill="#4F606E"
              fontSize="9.5"
              fontFamily="var(--font-mono)"
            >
              {(tick * 100).toFixed(0)}%
            </text>
          </g>
        ))}

        {/* Hatched Miscalibration Zone Polygon */}
        {gapAreaPath && <path d={gapAreaPath} fill="url(#cal-gap-hatch)" />}

        {/* Ideal 1:1 Diagonal Reference */}
        <line
          x1={toX(0)}
          y1={toY(0)}
          x2={toX(1)}
          y2={toY(1)}
          stroke="#4F606E"
          strokeWidth="1.25"
          strokeDasharray="4 3"
        />

        {/* Head-to-Head Comparator Calibration Curve */}
        {compActive.length > 1 && (
          <path
            d={compPath}
            fill="none"
            stroke="#8C5808"
            strokeWidth="1.75"
            strokeDasharray="3 2.5"
            strokeLinecap="round"
          />
        )}

        {/* Calibration Error Vertical Residuals */}
        {activeBins.map((b) => (
          <line
            key={`res-${b.bin_center}`}
            x1={toX(b.pred_prob)}
            y1={toY(b.pred_prob)}
            x2={toX(b.pred_prob)}
            y2={toY(b.empirical_rate)}
            stroke="#CF402C"
            strokeWidth="1.4"
            strokeOpacity="0.6"
          />
        ))}

        {/* Empirical Curve */}
        {activeBins.length > 1 && (
          <path
            d={linePath}
            fill="none"
            stroke="#1D5BD6"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* Bin Nodes */}
        {activeBins.map((b) => {
          const radius = Math.max(3.5, Math.min(6.8, 2.8 + Math.sqrt(b.count) * 0.22));
          return (
            <circle
              key={`pt-${b.bin_center}`}
              cx={toX(b.pred_prob)}
              cy={toY(b.empirical_rate)}
              r={radius}
              fill="#1D5BD6"
              stroke="#FFFFFF"
              strokeWidth="1.5"
            />
          );
        })}
      </svg>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          fontSize: '0.72rem',
          color: 'var(--ink-muted)',
          marginTop: '4px',
        }}
      >
        <span>X: Predicted P(+1 ATR &lt; 10m)</span>
        <span>Y: Realized Hit Rate</span>
      </div>
    </div>
  );
};
