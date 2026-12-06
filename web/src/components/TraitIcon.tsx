import React from 'react';
import { Compass, Cpu, Scale, ShieldCheck, Target, Zap } from 'lucide-react';
import { TraitKey } from '../grades';

interface TraitIconProps {
  trait: TraitKey;
  size?: number;
}

export const TraitIcon: React.FC<TraitIconProps> = ({ trait, size = 15 }) => {
  const strokeWidth = 1.85;
  switch (trait) {
    case 'judgment':
      return <Compass size={size} strokeWidth={strokeWidth} aria-hidden="true" />;
    case 'restraint':
      return <ShieldCheck size={size} strokeWidth={strokeWidth} aria-hidden="true" />;
    case 'calibration':
      return <Target size={size} strokeWidth={strokeWidth} aria-hidden="true" />;
    case 'reflex':
      return <Zap size={size} strokeWidth={strokeWidth} aria-hidden="true" />;
    case 'objectivity':
      return <Scale size={size} strokeWidth={strokeWidth} aria-hidden="true" />;
    case 'efficiency':
      return <Cpu size={size} strokeWidth={strokeWidth} aria-hidden="true" />;
  }
};
