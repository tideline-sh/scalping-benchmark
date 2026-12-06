import React from 'react';
import { FunctionSquare } from 'lucide-react';

interface VendorIconProps {
  vendor: string;
  modelId?: string;
  size?: 'sm' | 'md' | 'lg';
}

function resolveLogoFile(vendor: string, modelId: string): string | null {
  const v = vendor.toLowerCase();
  const id = modelId.toLowerCase();
  if (v.includes('google') || id.includes('gemini')) return '/logos/google.svg';
  if (v.includes('openai') || id.includes('gpt')) return '/logos/openai.svg';
  if (v.includes('cloudflare') || id.includes('clef')) return '/logos/cloudflare.svg';
  if (v.includes('microsoft')) return '/logos/microsoft.svg';
  if (v.includes('liquid')) return '/logos/liquid.svg';
  if (v.includes('typesafe') || id.includes('jev')) return '/logos/typesafe.svg';
  if (v.includes('upstage') || id.includes('solar')) return '/logos/upstage.svg';
  return null;
}

export const VendorIcon: React.FC<VendorIconProps> = ({ vendor, modelId = '', size = 'md' }) => {
  const px = size === 'lg' ? 22 : size === 'sm' ? 14 : 16;
  const logoSrc = resolveLogoFile(vendor, modelId);

  if (logoSrc) {
    return (
      <span className={`vendor-icon vendor-size-${size}`} aria-hidden="true">
        <img
          src={logoSrc}
          alt=""
          width={px}
          height={px}
          style={{ display: 'block', width: px, height: px, objectFit: 'contain' }}
        />
      </span>
    );
  }

  // Deterministic Rule Baseline (non-company formula)
  return (
    <span className={`vendor-icon vendor-size-${size} vendor-baseline`} aria-hidden="true">
      <FunctionSquare size={px} strokeWidth={1.75} />
    </span>
  );
};
