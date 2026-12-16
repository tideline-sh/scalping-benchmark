import { ContenderEntry } from './types';

export interface VsMatchupSpec {
  slug: string;
  modelA: string;
  modelB: string;
  highlightEpisode: string;
}

export const FEATURED_VS_PAIRS: VsMatchupSpec[] = [
  {
    slug: 'google-gemini-decision-2-vs-liquid-d1.2-ultra',
    modelA: 'google-gemini-decision-2',
    modelB: 'liquid-d1.2-ultra',
    highlightEpisode: 'EP-09',
  },
  {
    slug: 'google-gemini-decision-2-vs-google-gemini-decision-1',
    modelA: 'google-gemini-decision-2',
    modelB: 'google-gemini-decision-1',
    highlightEpisode: 'EP-10',
  },
  {
    slug: 'google-gemini-decision-2-vs-cloudflare-clef',
    modelA: 'google-gemini-decision-2',
    modelB: 'cloudflare-clef',
    highlightEpisode: 'EP-06',
  },
  {
    slug: 'google-gemini-decision-2-vs-openai-gpt-6-luna-decisions',
    modelA: 'google-gemini-decision-2',
    modelB: 'openai-gpt-6-luna-decisions',
    highlightEpisode: 'EP-01',
  },
  {
    slug: 'liquid-d1.2-ultra-vs-google-gemini-decision-1',
    modelA: 'liquid-d1.2-ultra',
    modelB: 'google-gemini-decision-1',
    highlightEpisode: 'EP-07',
  },
  {
    slug: 'google-gemini-decision-1-vs-openai-gpt-6-luna-decisions',
    modelA: 'google-gemini-decision-1',
    modelB: 'openai-gpt-6-luna-decisions',
    highlightEpisode: 'EP-07',
  },
  {
    slug: 'liquid-d1.3-ultra-vs-liquid-d1.2-ultra',
    modelA: 'liquid-d1.3-ultra',
    modelB: 'liquid-d1.2-ultra',
    highlightEpisode: 'EP-09',
  },
  {
    slug: 'liquid-d1.2-ultra-vs-cloudflare-clef',
    modelA: 'liquid-d1.2-ultra',
    modelB: 'cloudflare-clef',
    highlightEpisode: 'EP-09',
  },
  {
    slug: 'google-gemini-decision-1-vs-typesafe-jev-1.14',
    modelA: 'google-gemini-decision-1',
    modelB: 'typesafe-jev-1.14',
    highlightEpisode: 'EP-07',
  },
  {
    slug: 'openai-gpt-6-luna-decisions-vs-typesafe-jev-1.14',
    modelA: 'openai-gpt-6-luna-decisions',
    modelB: 'typesafe-jev-1.14',
    highlightEpisode: 'EP-11',
  },
  {
    slug: 'google-gemini-decision-1-vs-microsoft-decision-1.1',
    modelA: 'google-gemini-decision-1',
    modelB: 'microsoft-decision-1.1',
    highlightEpisode: 'EP-10',
  },
  {
    slug: 'openai-gpt-6-luna-decisions-vs-microsoft-decision-1.1',
    modelA: 'openai-gpt-6-luna-decisions',
    modelB: 'microsoft-decision-1.1',
    highlightEpisode: 'EP-05',
  },
  {
    slug: 'typesafe-jev-1.14-vs-typesafe-jev-1.13',
    modelA: 'typesafe-jev-1.14',
    modelB: 'typesafe-jev-1.13',
    highlightEpisode: 'EP-07M',
  },
  {
    slug: 'liquid-d1.2-ultra-vs-openai-gpt-6-luna-decisions',
    modelA: 'liquid-d1.2-ultra',
    modelB: 'openai-gpt-6-luna-decisions',
    highlightEpisode: 'EP-07M',
  },
];

export function buildVsSlug(modelA: string, modelB: string): string {
  const exact = FEATURED_VS_PAIRS.find(
    (p) =>
      (p.modelA === modelA && p.modelB === modelB) ||
      (p.modelA === modelB && p.modelB === modelA)
  );
  if (exact && exact.modelA === modelA && exact.modelB === modelB) {
    return exact.slug;
  }
  return `${modelA}-vs-${modelB}`;
}

export function parseVsSlug(
  rawSlug: string,
  contenders: ContenderEntry[]
): { modelA: string; modelB: string } | null {
  const slug = rawSlug.replace(/^\/+|\/+$/g, '').trim();
  const featured = FEATURED_VS_PAIRS.find((p) => p.slug === slug);
  if (featured) {
    return { modelA: featured.modelA, modelB: featured.modelB };
  }
  const sepIdx = slug.indexOf('-vs-');
  if (sepIdx <= 0) return null;

  // Match against known contender IDs safely even if an ID contains hyphens
  for (const ca of contenders) {
    const prefix = `${ca.id}-vs-`;
    if (slug.startsWith(prefix)) {
      const rest = slug.slice(prefix.length);
      const cb = contenders.find((c) => c.id === rest);
      if (cb) {
        return { modelA: ca.id, modelB: cb.id };
      }
    }
  }
  return null;
}

export interface ReplayPreset {
  id: string;
  episodeId: string;
  modelA: string;
  modelB: string;
  labelKey: 'presetGemini2' | 'presetSniper' | 'presetMirror' | 'presetReversal' | 'presetChurn';
}

export const REPLAY_PRESETS: ReplayPreset[] = [
  {
    id: 'gemini2-vs-liquid-spike',
    episodeId: 'EP-09',
    modelA: 'google-gemini-decision-2',
    modelB: 'liquid-d1.2-ultra',
    labelKey: 'presetGemini2',
  },
  {
    id: 'gemini-btc-sniper',
    episodeId: 'EP-07',
    modelA: 'google-gemini-decision-1',
    modelB: 'typesafe-jev-1.14',
    labelKey: 'presetSniper',
  },
  {
    id: 'liquid-mirror-short',
    episodeId: 'EP-07M',
    modelA: 'liquid-d1.2-ultra',
    modelB: 'openai-gpt-6-luna-decisions',
    labelKey: 'presetMirror',
  },
  {
    id: 'clef-vs-liquid-spike',
    episodeId: 'EP-09',
    modelA: 'cloudflare-clef',
    modelB: 'liquid-d1.2-ultra',
    labelKey: 'presetReversal',
  },
  {
    id: 'nasdaq-flip-churn',
    episodeId: 'EP-10',
    modelA: 'liquid-d1.2-ultra',
    modelB: 'microsoft-decision-1.1',
    labelKey: 'presetChurn',
  },
];
