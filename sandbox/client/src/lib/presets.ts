export type PresetId = 'blog-post' | 'landing-page' | 'woocommerce-product';

export interface Preset {
  id: PresetId;
  label: string;
  shortLabel: string;
  title: string;
  category: string;
  helper: string;
  markup: string;
}

export const PRESETS: Preset[] = [
  {
    id: 'blog-post',
    label: 'Blog Post',
    shortLabel: 'Blog Post',
    title: 'Building Accessible Themes with Block Patterns',
    category: 'Theme Development',
    helper: 'Long-form article with heading skips, missing alt text, and empty spacer blocks.',
    markup: `<!-- wp:heading {"level":1} -->
<h1 class="wp-block-heading">Building Accessible Themes with Block Patterns</h1>
<!-- /wp:heading -->

<!-- wp:paragraph -->
<p>Block patterns let theme authors ship repeatable editorial layouts directly inside the WordPress inserter. Rather than locking teams into fragile shortcodes, patterns compose core blocks that remain editable, portable, and ready for theme updates.</p>
<!-- /wp:paragraph -->

<!-- wp:image {"id":142,"sizeSlug":"large"} -->
<figure class="wp-block-image size-large"><img src="/pattern-grid.svg" alt=""/><figcaption class="wp-element-caption">Block pattern grid preview showing header, hero, and three-column card areas.</figcaption></figure>
<!-- /wp:image -->

<!-- wp:heading {"level":4} -->
<h4 class="wp-block-heading">Registering Custom Pattern Categories</h4>
<!-- /wp:heading -->

<!-- wp:paragraph -->
<p>Grouping patterns inside named categories keeps the editor inserter predictable for writers. Pair semantic heading levels with concise image descriptions so screen reader navigation and search indexing stay aligned as posts evolve.</p>
<!-- /wp:paragraph -->

<!-- wp:paragraph -->
<p></p>
<!-- /wp:paragraph -->

<!-- wp:group {"layout":{"type":"constrained"}} -->
<div class="wp-block-group"><!-- wp:group {"layout":{"type":"constrained"}} -->
<div class="wp-block-group"><!-- wp:columns -->
<div class="wp-block-columns"><!-- wp:paragraph -->
<p>Nested pattern preview for the inserter card.</p>
<!-- /wp:paragraph --></div>
<!-- /wp:columns --></div>
<!-- /wp:group --></div>
<!-- /wp:group -->
`,
  },
  {
    id: 'landing-page',
    label: 'Landing Page',
    shortLabel: 'Landing Page',
    title: 'Launch a Faster Storefront with Block Themes',
    category: 'Product Marketing',
    helper: 'Multi-column hero and CTA layout with deep nesting and contrast/landmark gaps.',
    markup: `<!-- wp:heading {"level":1} -->
<h1 class="wp-block-heading">Launch a Faster Storefront with Block Themes</h1>
<!-- /wp:heading -->

<!-- wp:group {"layout":{"type":"constrained"},"style":{"color":{"text":"#ffffff"}}} -->
<div class="wp-block-group" style="color:#ffffff"><!-- wp:group {"layout":{"type":"constrained"}} -->
<div class="wp-block-group"><!-- wp:columns -->
<div class="wp-block-columns"><!-- wp:column -->
<div class="wp-block-column"><!-- wp:heading {"level":2} -->
<h2 class="wp-block-heading">Ship campaign pages without a rebuild</h2>
<!-- /wp:heading -->

<!-- wp:paragraph -->
<p>Compose the hero, proof points, and call to action from core blocks so marketing can edit copy without waiting on a theme release.</p>
<!-- /wp:paragraph --></div>
<!-- /wp:column -->

<!-- wp:column -->
<div class="wp-block-column"><!-- wp:image {"id":88,"sizeSlug":"large"} -->
<figure class="wp-block-image size-large"><img src="/pattern-grid.svg" alt="image"/></figure>
<!-- /wp:image --></div>
<!-- /wp:column --></div>
<!-- /wp:columns --></div>
<!-- /wp:group --></div>
<!-- /wp:group -->

<!-- wp:columns -->
<div class="wp-block-columns"><!-- wp:column -->
<div class="wp-block-column"><!-- wp:heading {"level":3} -->
<h3 class="wp-block-heading">Reusable sections</h3>
<!-- /wp:heading -->
<!-- wp:paragraph -->
<p>Keep the offer, FAQ, and footer call to action in synced patterns.</p>
<!-- /wp:paragraph --></div>
<!-- /wp:column -->

<!-- wp:column -->
<div class="wp-block-column"><!-- wp:heading {"level":3} -->
<h3 class="wp-block-heading">Editor-safe defaults</h3>
<!-- /wp:heading -->
<!-- wp:paragraph -->
<p>Lock layout where needed and leave copy, media, and buttons editable.</p>
<!-- /wp:paragraph --></div>
<!-- /wp:column --></div>
<!-- /wp:columns -->

<!-- wp:buttons -->
<div class="wp-block-buttons"><!-- wp:button -->
<div class="wp-block-button"><a class="wp-block-button__link wp-element-button">Start a trial</a></div>
<!-- /wp:button --></div>
<!-- /wp:buttons -->
`,
  },
  {
    id: 'woocommerce-product',
    label: 'WooCommerce Product',
    shortLabel: 'WooCommerce Product',
    title: 'AeroPress Travel Coffee Maker',
    category: 'WooCommerce',
    helper: 'Product description blocks with duplicate headings, unlabelled imagery, and SEO issues.',
    markup: `<!-- wp:heading {"level":1} -->
<h1 class="wp-block-heading">AeroPress Travel Coffee Maker</h1>
<!-- /wp:heading -->

<!-- wp:image {"id":501,"sizeSlug":"large"} -->
<figure class="wp-block-image size-large"><img src="/pattern-grid.svg" alt=""/></figure>
<!-- /wp:image -->

<!-- wp:heading {"level":2} -->
<h2 class="wp-block-heading">Product details</h2>
<!-- /wp:heading -->

<!-- wp:paragraph -->
<p>Compact brewer.</p>
<!-- /wp:paragraph -->

<!-- wp:heading {"level":2} -->
<h2 class="wp-block-heading">Product details</h2>
<!-- /wp:heading -->

<!-- wp:paragraph -->
<p>Includes a scoop, stirrer, and micro-filter papers for hotel-room brewing.</p>
<!-- /wp:paragraph -->

<!-- wp:heading {"level":4} -->
<h4 class="wp-block-heading">Care instructions</h4>
<!-- /wp:heading -->

<!-- wp:paragraph -->
<p></p>
<!-- /wp:paragraph -->
`,
  },
];

export function getPreset(id: string | undefined): Preset {
  return PRESETS.find((preset) => preset.id === id) ?? PRESETS[0];
}
