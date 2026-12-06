import React from 'react';
import { Layers } from 'lucide-react';

export type ConditionCode =
  | 'ALL'
  | 'trend_breakout'
  | 'mean_reversion'
  | 'volatility_spike'
  | string;

interface ConditionIconProps {
  condition: ConditionCode;
  size?: number;
  framed?: boolean;
}

export const ConditionIcon: React.FC<ConditionIconProps> = ({
  condition,
  size = 15,
  framed = false,
}) => {
  const key = condition.toLowerCase();

  const renderGlyph = () => {
    if (key === 'all') {
      return <Layers size={size - 1} strokeWidth={1.8} aria-hidden="true" />;
    }

    if (key === 'trend_breakout') {
      // Dashed resistance ceiling pierced by a decisive upward breakout trajectory
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path
            d="M2 7.2H14"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeDasharray="1.8 1.8"
            strokeLinecap="round"
            opacity="0.65"
          />
          <path
            d="M2.2 12.2L6.2 9.4L8.5 10.4L13.4 3.6"
            stroke="currentColor"
            strokeWidth="1.55"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M10.5 3.6H13.4V6.5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    }

    if (key === 'mean_reversion') {
      // Parallel upper/lower range rails + oscillating mean-reverting wave
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path
            d="M2 3.5H14M2 12.5H14"
            stroke="currentColor"
            strokeWidth="1.15"
            strokeLinecap="round"
            opacity="0.55"
          />
          <path
            d="M2 8C3.5 4.8 4.8 4.8 6 8C7.2 11.2 8.8 11.2 10 8C11.2 4.8 12.5 4.8 14 8"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    }

    // volatility_spike — Sharp V-Spike Whip & Reversal Snap
    return (
      <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path
          d="M1.8 9.2H4.6L7.3 2.6L10.4 13.4L12.6 7.8H14.2"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  };

  const toneClass =
    key === 'trend_breakout'
      ? 'cond-tone-breakout'
      : key === 'mean_reversion'
      ? 'cond-tone-range'
      : key === 'volatility_spike'
      ? 'cond-tone-spike'
      : 'cond-tone-all';

  if (framed) {
    return <span className={`asset-icon-frame ${toneClass}`}>{renderGlyph()}</span>;
  }

  return <span className={`asset-icon-inline ${toneClass}`}>{renderGlyph()}</span>;
};
