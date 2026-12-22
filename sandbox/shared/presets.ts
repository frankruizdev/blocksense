import type { PresetDocument } from './types.js';

export const PRESETS: PresetDocument[] = [
  {
    id: 'blog-post',
    title: 'Blog Post',
    description:
      'Long-form article with heading skips, missing alt text, and empty spacer blocks.',
    markup: `<!-- wp:heading {"level":1} -->
<h1 class="wp-block-heading">Shipping Gutenberg Content Without the Guesswork</h1>
<!-- /wp:heading -->

<!-- wp:paragraph -->
<p>Teams publish posts quickly, then discover skipped headings, empty media, and leftover spacer blocks after the article is already live.</p>
<!-- /wp:paragraph -->

<!-- wp:heading {"level":3} -->
<h3 class="wp-block-heading">Why heading order still matters</h3>
<!-- /wp:heading -->

<!-- wp:paragraph -->
<p>Screen readers and search engines both use the heading ladder. Jumping from an H1 to an H3 hides the missing section and makes the outline harder to scan.</p>
<!-- /wp:paragraph -->

<!-- wp:image {"id":42,"sizeSlug":"large"} -->
<figure class="wp-block-image size-large"><img src="https://example.com/editor-outline.png" alt=""/></figure>
<!-- /wp:image -->

<!-- wp:paragraph -->
<p>Read the <a href="">style guide</a> before the next publish, or jump to <a href="javascript:void(0)">this draft note</a>.</p>
<!-- /wp:paragraph -->

<!-- wp:spacer {"height":"48px"} -->
<div style="height:48px" aria-hidden="true" class="wp-block-spacer"></div>
<!-- /wp:spacer -->

<!-- wp:spacer {"height":"48px"} -->
<div style="height:48px" aria-hidden="true" class="wp-block-spacer"></div>
<!-- /wp:spacer -->

<!-- wp:heading {"level":2} -->
<h2 class="wp-block-heading">A cleaner publishing checklist</h2>
<!-- /wp:heading -->

<!-- wp:paragraph -->
<p></p>
<!-- /wp:paragraph -->

<!-- wp:list -->
<ul class="wp-block-list"><!-- wp:list-item -->
<li>Keep one H1 and step down one level at a time.</li>
<!-- /wp:list-item -->

<!-- wp:list-item -->
<li>Give every content image a specific alt description.</li>
<!-- /wp:list-item --></ul>
<!-- /wp:list -->
`,
  },
  {
    id: 'landing-page',
    title: 'Landing Page',
    description:
      'Multi-column hero and CTA layout with deep nesting and contrast/landmark gaps.',
    markup: `<!-- wp:cover {"dimRatio":40,"minHeight":420} -->
<div class="wp-block-cover" style="min-height:420px"><span aria-hidden="true" class="wp-block-cover__background has-background-dim-40"></span><div class="wp-block-cover__inner-container">
<!-- wp:group -->
<div class="wp-block-group">
<!-- wp:columns -->
<div class="wp-block-columns">
<!-- wp:column -->
<div class="wp-block-column">
<!-- wp:group -->
<div class="wp-block-group">
<!-- wp:heading {"textColor":"white","backgroundColor":"cyan-bluish-gray"} -->
<h2 class="wp-block-heading has-white-color has-cyan-bluish-gray-background-color has-text-color has-background">Launch the catalog refresh</h2>
<!-- /wp:heading -->

<!-- wp:paragraph {"textColor":"white","backgroundColor":"pale-cyan-blue"} -->
<p class="has-white-color has-pale-cyan-blue-background-color has-text-color has-background">A nested hero with light text on a light panel is hard to read and easy to miss.</p>
<!-- /wp:paragraph -->

<!-- wp:buttons -->
<div class="wp-block-buttons">
<!-- wp:button -->
<div class="wp-block-button"><a class="wp-block-button__link wp-element-button" href="/start"></a></div>
<!-- /wp:button -->
</div>
<!-- /wp:buttons -->
</div>
<!-- /wp:group -->
</div>
<!-- /wp:column -->

<!-- wp:column -->
<div class="wp-block-column">
<!-- wp:image {"id":88} -->
<figure class="wp-block-image"><img src="https://example.com/hero-product.jpg" alt="image"/></figure>
<!-- /wp:image -->
</div>
<!-- /wp:column -->
</div>
<!-- /wp:columns -->
</div>
<!-- /wp:group -->
</div></div>
<!-- /wp:cover -->

<!-- wp:heading {"level":2} -->
<h2 class="wp-block-heading">What the refresh includes</h2>
<!-- /wp:heading -->

<!-- wp:paragraph -->
<p>The landing page stacks layout wrappers until the call to action sits five levels deep, which makes the primary landmark harder to find.</p>
<!-- /wp:paragraph -->

<!-- wp:buttons -->
<div class="wp-block-buttons">
<!-- wp:button -->
<div class="wp-block-button"><a class="wp-block-button__link wp-element-button">Talk to sales</a></div>
<!-- /wp:button -->
</div>
<!-- /wp:buttons -->
`,
  },
  {
    id: 'woocommerce-product',
    title: 'WooCommerce Product',
    description:
      'Product description blocks with duplicate headings, unlabelled imagery, and SEO issues.',
    markup: `<!-- wp:heading {"level":1} -->
<h1 class="wp-block-heading">Trail Mug 16oz</h1>
<!-- /wp:heading -->

<!-- wp:woocommerce/product-price -->
<div class="wp-block-woocommerce-product-price"><div class="wc-block-components-product-price"><span class="woocommerce-Price-amount amount"><bdi><span class="woocommerce-Price-currencySymbol">$</span>28.00</bdi></span></div></div>
<!-- /wp:woocommerce/product-price -->

<!-- wp:image {"id":201} -->
<figure class="wp-block-image"><img src="https://example.com/trail-mug.jpg"/></figure>
<!-- /wp:image -->

<!-- wp:heading {"level":2} -->
<h2 class="wp-block-heading">Trail Mug 16oz</h2>
<!-- /wp:heading -->

<!-- wp:paragraph -->
<p>Insulated steel mug for day hikes. The product story is short, repeats the title, and never explains capacity, lid fit, or care.</p>
<!-- /wp:paragraph -->

<!-- wp:heading {"level":2} -->
<h2 class="wp-block-heading">Trail Mug 16oz</h2>
<!-- /wp:heading -->

<!-- wp:gallery {"linkTo":"none"} -->
<figure class="wp-block-gallery has-nested-images columns-default is-cropped">
<!-- wp:image {"id":202} -->
<figure class="wp-block-image"><img src="https://example.com/trail-mug-lid.jpg" alt="IMG_2024"/></figure>
<!-- /wp:image -->

<!-- wp:image {"id":203} -->
<figure class="wp-block-image"><img src="https://example.com/trail-mug-pack.jpg" alt=""/></figure>
<!-- /wp:image -->
</figure>
<!-- /wp:gallery -->

<!-- wp:heading {"level":4} -->
<h4 class="wp-block-heading">Care notes</h4>
<!-- /wp:heading -->

<!-- wp:paragraph -->
<p>Hand wash. See <a href="http://">shipping details</a> or <a href="/returns"> </a>.</p>
<!-- /wp:paragraph -->

<!-- wp:woocommerce/product-button -->
<div class="wp-block-woocommerce-product-button"><a class="wp-block-button__link wp-element-button" href="/cart">Add to cart</a></div>
<!-- /wp:woocommerce/product-button -->
`,
  },
];

export function getPreset(id: string): PresetDocument | undefined {
  return PRESETS.find((preset) => preset.id === id);
}
