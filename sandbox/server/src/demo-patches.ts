import type { AuditIssue } from '../../shared/types.js';
import { flattenBlocks, parseBlocks } from './parser.js';

interface DemoPatchSeed {
  rule: string;
  blockName: string;
  title: string;
  explanation: string;
  patchedMarkup: string;
}

const DEMO_PATCHES: Record<string, DemoPatchSeed[]> = {
  'blog-post': [
    {
      rule: 'ai-clarify-intro',
      blockName: 'core/paragraph',
      title: 'Tighten the opening paragraph',
      explanation: 'A shorter lead names the publishing problem and the BlockSense workflow in one pass.',
      patchedMarkup: `<!-- wp:paragraph -->
<p>Teams publish posts quickly, then find skipped headings, empty media, and leftover spacer blocks after the article is already live. BlockSense flags those issues and offers a reviewable block patch.</p>
<!-- /wp:paragraph -->`,
    },
  ],
  'landing-page': [
    {
      rule: 'ai-hero-cta',
      blockName: 'core/paragraph',
      title: 'Make the hero supporting copy more specific',
      explanation: 'The nested hero paragraph can name the catalog refresh and the next action more clearly.',
      patchedMarkup: `<!-- wp:paragraph {"textColor":"white","backgroundColor":"pale-cyan-blue"} -->
<p class="has-white-color has-pale-cyan-blue-background-color has-text-color has-background">Refresh the catalog with clearer product copy, stronger contrast, and a single call to action.</p>
<!-- /wp:paragraph -->`,
    },
  ],
  'woocommerce-product': [
    {
      rule: 'ai-product-summary',
      blockName: 'core/paragraph',
      title: 'Add product specifics to the summary',
      explanation: 'Shoppers need capacity, lid fit, and care details instead of a repeated product title.',
      patchedMarkup: `<!-- wp:paragraph -->
<p>The Trail Mug 16oz keeps drinks hot on day hikes, seals with a leak-resistant lid, and rinses clean after the trail. Hand wash the steel body and lid gasket.</p>
<!-- /wp:paragraph -->`,
    },
  ],
};

export function buildDemoAiIssues(presetId: string | undefined, markup: string): AuditIssue[] {
  if (!presetId) {
    return [];
  }
  const seeds = DEMO_PATCHES[presetId];
  if (!seeds) {
    return [];
  }

  const blocks = flattenBlocks(parseBlocks(markup));
  const issues: AuditIssue[] = [];

  for (const seed of seeds) {
    const block = blocks.find((candidate) => candidate.name === seed.blockName && candidate.originalMarkup.includes('<p'));
    if (!block) {
      continue;
    }
    issues.push({
      id: `${seed.rule}-${block.index}`,
      blockIndex: block.index,
      blockName: block.name,
      severity: 'info',
      category: 'seo',
      rule: seed.rule,
      title: seed.title,
      explanation: seed.explanation,
      originalMarkup: block.originalMarkup,
      patchedMarkup: seed.patchedMarkup,
      autoFixable: true,
      source: 'claude-haiku',
    });
  }

  return issues;
}
