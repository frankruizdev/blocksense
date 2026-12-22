import { PRESETS as SHARED_PRESETS, getPreset as getSharedPreset } from '@shared/presets';
import type { PresetDocument } from '@shared/types';

export type PresetId = 'blog-post' | 'landing-page' | 'woocommerce-product';

export interface Preset extends Omit<PresetDocument, 'id'> {
  id: PresetId;
  label: string;
  shortLabel: string;
  category: string;
  helper: string;
  postTitle: string;
}

const CATEGORY: Record<PresetId, string> = {
  'blog-post': 'Theme Development',
  'landing-page': 'Product Marketing',
  'woocommerce-product': 'WooCommerce',
};

function firstHeading(markup: string): string {
  const match = markup.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
  return match ? match[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim() : '';
}

function toClientPreset(preset: PresetDocument): Preset {
  const id = preset.id as PresetId;
  return {
    ...preset,
    id,
    label: preset.title,
    shortLabel: preset.title,
    category: CATEGORY[id] ?? preset.title,
    helper: preset.description,
    postTitle: firstHeading(preset.markup) || preset.title,
  };
}

export const PRESETS: Preset[] = SHARED_PRESETS.map(toClientPreset);

export function getPreset(id: string | undefined): Preset {
  const shared = getSharedPreset(id ?? '') ?? SHARED_PRESETS[0];
  return toClientPreset(shared);
}
