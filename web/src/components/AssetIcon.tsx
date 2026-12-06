import React from 'react';
import { Layers } from 'lucide-react';

export type AssetCode = 'ALL' | 'XAUUSD' | 'XAGUSD' | 'BTCUSDT' | 'NAS100' | string;

interface AssetIconProps {
  asset: AssetCode;
  size?: number;
  framed?: boolean;
  monochrome?: boolean;
}

export const AssetIcon: React.FC<AssetIconProps> = ({
  asset,
  size = 15,
  framed = false,
  monochrome = false,
}) => {
  const code = asset.toUpperCase();

  const renderGlyph = () => {
    if (code === 'ALL') {
      return <Layers size={size - 1} strokeWidth={1.8} aria-hidden="true" />;
    }

    if (code === 'XAUUSD' || code === 'XAU') {
      // Trapezoidal Gold Bullion Ingot with top bevel facet + subtle shine tick
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 16 16"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M2.2 11.8L4.1 6.2H11.9L13.8 11.8H2.2Z"
            fill={monochrome ? 'none' : 'rgba(180, 125, 18, 0.16)'}
            stroke="currentColor"
            strokeWidth="1.45"
            strokeLinejoin="round"
          />
          <path
            d="M4.6 8.3H11.4"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeLinecap="round"
            opacity="0.75"
          />
          <path
            d="M8 2.6V4.1M5.1 3.5L6 4.5M10.9 3.5L10 4.5"
            stroke="currentColor"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
        </svg>
      );
    }

    if (code === 'XAGUSD' || code === 'XAG') {
      // Twin Stacked Sterling Silver Ingots
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 16 16"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M4.2 7.2L5.5 3.8H12.4L13.7 7.2H4.2Z"
            fill={monochrome ? 'none' : 'rgba(82, 101, 119, 0.14)'}
            stroke="currentColor"
            strokeWidth="1.35"
            strokeLinejoin="round"
          />
          <path
            d="M2.1 12.4L3.5 8.8H10.6L12 12.4H2.1Z"
            fill={monochrome ? 'none' : 'rgba(82, 101, 119, 0.22)'}
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
        </svg>
      );
    }

    if (code === 'BTCUSDT' || code === 'BTC') {
      // Crisp Geometric Bitcoin ₿ Emblem
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 16 16"
          fill="none"
          aria-hidden="true"
        >
          <circle
            cx="8"
            cy="8"
            r="6.3"
            fill={monochrome ? 'none' : 'rgba(196, 93, 14, 0.13)'}
            stroke="currentColor"
            strokeWidth="1.35"
          />
          <path
            d="M6.3 4.8H8.7C9.55 4.8 10.1 5.25 10.1 5.95C10.1 6.55 9.65 6.95 9 7.05C9.85 7.15 10.4 7.6 10.4 8.35C10.4 9.15 9.75 9.65 8.75 9.65H6.3V4.8ZM6.3 7.1H8.6"
            stroke="currentColor"
            strokeWidth="1.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M7.1 3.6V4.8M8.7 3.6V4.8M7.1 9.65V10.9M8.7 9.65V10.9"
            stroke="currentColor"
            strokeWidth="1.25"
            strokeLinecap="round"
          />
        </svg>
      );
    }

    // NAS100 / NQ — Ascending Tech Index Step & Pulse Frame
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden="true"
      >
        <rect
          x="2"
          y="2.2"
          width="12"
          height="11.6"
          rx="2.4"
          fill={monochrome ? 'none' : 'rgba(27, 77, 137, 0.12)'}
          stroke="currentColor"
          strokeWidth="1.35"
        />
        <path
          d="M4.3 10.3L6.8 7.8L8.6 9.2L11.7 5.6"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M9.6 5.6H11.7V7.7"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  };

  const toneClass =
    code === 'XAUUSD' || code === 'XAU'
      ? 'asset-tone-gold'
      : code === 'XAGUSD' || code === 'XAG'
      ? 'asset-tone-silver'
      : code === 'BTCUSDT' || code === 'BTC'
      ? 'asset-tone-btc'
      : code === 'NAS100' || code === 'NQ'
      ? 'asset-tone-nasdaq'
      : 'asset-tone-all';

  if (framed) {
    return <span className={`asset-icon-frame ${toneClass}`}>{renderGlyph()}</span>;
  }

  return (
    <span className={`asset-icon-inline ${monochrome ? '' : toneClass}`}>{renderGlyph()}</span>
  );
};
