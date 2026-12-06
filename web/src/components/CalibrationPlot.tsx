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
  const width = 460;
  const height = 196;
  const padL = 40;
  const padR = 16;
  const padT = 14;
  const padB = 26;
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
    .map(
      (b, idx) =>
        `${idx === 0 ? 'M' : 'L'} ${toX(b.pred_prob).toFixed(1)} ${toY(b.empirical_rate).toFixed(1)}`
    )
    .join(' ');

  const compPath = compActive
    .map(
      (b, idx) =>
        `${idx === 0 ? 'M' : 'L'} ${toX(b.pred_prob).toFixed(1)} ${toY(b.empirical_rate).toFixed(1)}`
    )
    .join(' ');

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
    <div className="chart-surface">
      <div className="chart-meta-bar">
        <span className="num" style={{ fontWeight: 600, color: 'var(--ink-primary)' }}>
          ECE {ece.toFixed(3)} · Brier {brier.toFixed(3)}
        </span>
        <span className="chart-legend-group">
          <span className="chart-legend-item">
            <span className="chart-swatch chart-swatch-primary" />
            <span>{modelName}</span>
          </span>
          {compareName && (
            <span className="chart-legend-item">
              <span className="chart-swatch chart-swatch-ref" />
              <span>{compareName}</span>
            </span>
          )}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        width="100%"
        height="auto"
        direction="ltr"
        role="img"
        aria-label={`Probability calibration diagram for ${modelName}, ECE ${ece.toFixed(3)}`}
        className="chart-svg"
      >
        {/* Crisp Architectural Gridlines */}
        {[0, 0.25, 0.5, 0.75, 1.0].map((tick) => (
          <g key={tick}>
            <line
              x1={padL}
              y1={toY(tick)}
              x2={width - padR}
              y2={toY(tick)}
              stroke="#ECE9E0"
              strokeWidth="1"
            />
            <line
              x1={toX(tick)}
              y1={padT}
              x2={toX(tick)}
              y2={height - padB}
              stroke="#ECE9E0"
              strokeWidth="1"
            />
            <text
              x={padL - 7}
              y={toY(tick) + 3}
              textAnchor="end"
              fill="#687785"
              fontSize="9.2"
              fontFamily="var(--font-mono)"
            >
              {(tick * 100).toFixed(0)}%
            </text>
            <text
              x={toX(tick)}
              y={height - 9}
              textAnchor="middle"
              fill="#687785"
              fontSize="9.2"
              fontFamily="var(--font-mono)"
            >
              {(tick * 100).toFixed(0)}%
            </text>
          </g>
        ))}

        {/* Calm Miscalibration Gap Band */}
        {gapAreaPath && <path d={gapAreaPath} fill="rgba(27, 77, 137, 0.07)" />}

        {/* Ideal 1:1 Perfect Calibration Diagonal */}
        <line
          x1={toX(0)}
          y1={toY(0)}
          x2={toX(1)}
          y2={toY(1)}
          stroke="#9CA6B0"
          strokeWidth="1.2"
          strokeDasharray="3.5 3"
        />

        {/* Comparator Calibration Curve */}
        {compActive.length > 1 && (
          <path
            d={compPath}
            fill="none"
            stroke="#8A8578"
            strokeWidth="1.5"
            strokeDasharray="3.5 2.5"
            strokeLinecap="round"
          />
        )}

        {/* Primary Empirical Curve */}
        {activeBins.length > 1 && (
          <path
            d={linePath}
            fill="none"
            stroke="#1B4D89"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* Hollow Precision Instrument Nodes */}
        {activeBins.map((b) => {
          const radius = Math.max(3, Math.min(5.2, 2.4 + Math.sqrt(b.count) * 0.16));
          return (
            <circle
              key={`pt-${b.bin_center}`}
              cx={toX(b.pred_prob)}
              cy={toY(b.empirical_rate)}
              r={radius}
              fill="#FFFFFF"
              stroke="#1B4D89"
              strokeWidth="1.75"
            />
          );
        })}
      </svg>

      <div className="chart-foot-bar">
        <span>Predicted</span>
        <span>Realized</span>
      </div>
    </div>
  );
};
