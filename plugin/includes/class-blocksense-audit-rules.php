<?php
/**
 * Shared deterministic audit rules.
 *
 * @package BlockSense
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Image, link, structure, and SEO rule helpers.
 */
class BlockSense_Audit_Rules {

	/**
	 * Create an issue array matching the shared contract.
	 *
	 * @param array<string, mixed> $block          Block.
	 * @param string               $rule           Rule id.
	 * @param string               $severity       Severity.
	 * @param string               $category       Category.
	 * @param string               $title          Title.
	 * @param string               $explanation    Explanation.
	 * @param string               $patched_markup Patched markup.
	 * @param bool                 $auto_fixable   Whether the issue can be applied.
	 * @param string               $suffix         Optional id suffix.
	 * @return array<string, mixed>
	 */
	public static function issue( $block, $rule, $severity, $category, $title, $explanation, $patched_markup, $auto_fixable, $suffix = '' ) {
		return array(
			'id'             => $rule . '-' . $block['index'] . $suffix,
			'blockIndex'     => $block['index'],
			'blockName'      => $block['name'],
			'severity'       => $severity,
			'category'       => $category,
			'rule'           => $rule,
			'title'          => $title,
			'explanation'    => $explanation,
			'originalMarkup' => $block['originalMarkup'],
			'patchedMarkup'  => $patched_markup,
			'autoFixable'    => $auto_fixable,
			'source'         => 'deterministic',
		);
	}

	/**
	 * Strip tags and collapse whitespace.
	 *
	 * @param string $html HTML.
	 * @return string
	 */
	public static function text( $html ) {
		return trim( preg_replace( '/\s+/', ' ', wp_strip_all_tags( $html ) ) );
	}

	/**
	 * Image alt and dimension rules.
	 *
	 * @param array<int, array<string, mixed>> $blocks Flat blocks.
	 * @return array<int, array<string, mixed>>
	 */
	public static function image_rules( $blocks ) {
		$issues = array();
		foreach ( $blocks as $block ) {
			if ( ! preg_match_all( '/<img\b[^>]*>/i', $block['innerHTML'], $matches ) ) {
				continue;
			}
			foreach ( $matches[0] as $image_index => $tag ) {
				$suffix    = count( $matches[0] ) > 1 ? '-' . $image_index : '';
				$suggested = 'Descriptive product or article image';
				if ( ! preg_match( '/\balt\s*=/i', $tag ) ) {
					$patched  = preg_replace( '/<img\b/i', '<img alt="' . esc_attr( $suggested ) . '"', $block['originalMarkup'], 1 );
					$issues[] = self::issue( $block, 'image-missing-alt', 'error', 'accessibility', 'Image is missing an alt attribute', 'Content images need alt text so assistive technology can describe them.', $patched, true, $suffix );
					continue;
				}
				preg_match( '/\balt\s*=\s*("([^"]*)"|\'([^\']*)\')/i', $tag, $alt_match );
				$alt = '';
				if ( isset( $alt_match[2] ) && '' !== $alt_match[2] ) {
					$alt = $alt_match[2];
				} elseif ( isset( $alt_match[3] ) ) {
					$alt = $alt_match[3];
				}
				if ( '' === trim( $alt ) ) {
					$patched  = preg_replace( '/\balt\s*=\s*(""|\'\')/i', 'alt="' . esc_attr( $suggested ) . '"', $block['originalMarkup'], 1 );
					$issues[] = self::issue( $block, 'image-empty-alt', 'warning', 'accessibility', 'Image alt text is empty', 'Empty alt text marks an image as decorative. Add a specific description if the image carries meaning.', $patched, true, $suffix );
					continue;
				}
				if ( preg_match( '/^(image|photo|picture|img|untitled|screenshot|graphic|icon)$/i', $alt ) || preg_match( '/\.(png|jpe?g|gif|webp|svg)$/i', $alt ) || preg_match( '/^(img|dsc|pxl|photo)[_-]?\d+/i', $alt ) || strlen( $alt ) < 4 ) {
					$patched  = preg_replace( '/\balt\s*=\s*("[^"]*"|\'[^\']*\')/i', 'alt="' . esc_attr( $suggested ) . '"', $block['originalMarkup'], 1 );
					$issues[] = self::issue( $block, 'image-weak-alt', 'warning', 'accessibility', 'Image alt text is too generic', 'Replace filenames and words like "image" with a short description of what the picture shows.', $patched, true, $suffix );
				}
				if ( ! preg_match( '/\bwidth\s*=/i', $tag ) || ! preg_match( '/\bheight\s*=/i', $tag ) ) {
					$issues[] = self::issue( $block, 'image-missing-dimensions', 'info', 'performance', 'Image is missing width or height', 'Width and height help the browser reserve space and reduce layout shift.', $block['originalMarkup'], false, $suffix );
				}
			}
		}
		return $issues;
	}

	/**
	 * Link rules.
	 *
	 * @param array<int, array<string, mixed>> $blocks Flat blocks.
	 * @return array<int, array<string, mixed>>
	 */
	public static function link_rules( $blocks ) {
		$issues = array();
		foreach ( $blocks as $block ) {
			if ( ! preg_match_all( '/<a\b([^>]*)>(.*?)<\/a>/is', $block['innerHTML'], $matches, PREG_SET_ORDER ) ) {
				continue;
			}
			foreach ( $matches as $link_index => $match ) {
				$suffix = count( $matches ) > 1 ? '-' . $link_index : '';
				$tag    = '<a' . $match[1] . '>';
				$text   = self::text( $match[2] );
				$href   = null;
				if ( preg_match( '/\bhref\s*=\s*("([^"]*)"|\'([^\']*)\')/i', $tag, $href_match ) ) {
					$href = ( isset( $href_match[2] ) && '' !== $href_match[2] ) ? $href_match[2] : ( isset( $href_match[3] ) ? $href_match[3] : '' );
				}
				if ( '' === $text ) {
					$issues[] = self::issue( $block, 'link-empty-text', 'error', 'accessibility', 'Link has no accessible name', 'Links need visible text or an accessible name so people know where they go.', str_replace( $tag, $tag . 'Learn more', $block['originalMarkup'] ), true, $suffix );
				}
				if ( null === $href || '' === trim( (string) $href ) ) {
					$issues[] = self::issue( $block, 'link-empty-href', 'error', 'accessibility', 'Link is missing a destination', 'Empty href values create dead controls. Point the link at a real URL or remove it.', preg_replace( '/href=(["\'])\s*\1/', 'href="/"', $block['originalMarkup'] ), true, $suffix );
				} elseif ( self::malformed_href( trim( (string) $href ) ) ) {
					$issues[] = self::issue( $block, 'link-malformed', 'warning', 'accessibility', 'Link destination looks malformed', 'Use a full URL, a site path, or a mailto/tel link instead of a placeholder or script URL.', str_replace( $href, '/', $block['originalMarkup'] ), true, $suffix );
				}
			}
		}
		return $issues;
	}

	/**
	 * Whether an href is malformed.
	 *
	 * @param string $href Link target.
	 * @return bool
	 */
	public static function malformed_href( $href ) {
		if ( in_array( $href, array( '', '#', 'http://', 'https://' ), true ) ) {
			return true;
		}
		if ( preg_match( '/^javascript:/i', $href ) ) {
			return true;
		}
		return ! preg_match( '/^(https?:\/\/|\/|#|mailto:|tel:)/i', $href );
	}

	/**
	 * Structure, nesting, contrast, and SEO rules.
	 *
	 * @param array<int, array<string, mixed>> $blocks Flat blocks.
	 * @param string                           $markup Full markup.
	 * @param BlockSense_Parser                $parser Parser.
	 * @return array<int, array<string, mixed>>
	 */
	public static function structure_rules( $blocks, $markup, $parser ) {
		$issues      = array();
		$empty_names = array( 'core/paragraph', 'core/quote', 'core/verse', 'core/preformatted', 'core/list' );
		$light       = array( 'white', 'cyan-bluish-gray', 'pale-cyan-blue', 'luminous-vivid-amber' );
		$dark        = array( 'black', 'vivid-red', 'dark' );

		foreach ( $blocks as $block ) {
			if ( in_array( $block['name'], $empty_names, true ) && '' === self::text( $block['innerHTML'] ) && empty( $block['innerBlocks'] ) ) {
				$issues[] = self::issue( $block, 'empty-block', 'warning', 'structure', 'Block has no content', 'Empty blocks add noise to the document. Remove them or add the missing copy.', '', true );
			}
			if ( in_array( $block['name'], array( 'core/group', 'core/columns', 'core/column' ), true ) && empty( $block['innerBlocks'] ) && '' === self::text( $block['innerHTML'] ) ) {
				$issues[] = self::issue( $block, 'empty-container', 'warning', 'structure', 'Container block is empty', 'Empty groups and columns leave unused wrappers in the saved markup.', '', true );
			}
			if ( $block['depth'] >= 4 ) {
				$issues[] = self::issue( $block, 'deep-nesting', $block['depth'] >= 6 ? 'error' : 'warning', 'structure', 'Block is nested ' . ( $block['depth'] + 1 ) . ' levels deep', 'Deep layout wrappers make the editor harder to use and can hide the primary landmark.', $block['originalMarkup'], false );
			}
			if ( 'core/cover' === $block['name'] ) {
				$nested      = $parser->flatten( $block['innerBlocks'] );
				$has_heading = false;
				foreach ( $nested as $child ) {
					if ( 'core/heading' === $child['name'] ) {
						$has_heading = true;
					}
				}
				if ( ! $has_heading ) {
					$issues[] = self::issue( $block, 'cover-missing-heading', 'info', 'accessibility', 'Cover block has no heading landmark', 'A cover used as a hero should include a heading so the section has a name.', $block['originalMarkup'], false );
				}
			}
			$text_color = isset( $block['attrs']['textColor'] ) ? $block['attrs']['textColor'] : '';
			$bg_color   = isset( $block['attrs']['backgroundColor'] ) ? $block['attrs']['backgroundColor'] : '';
			if ( $text_color && $bg_color ) {
				$both_light = in_array( $text_color, $light, true ) && in_array( $bg_color, $light, true );
				$both_dark  = in_array( $text_color, $dark, true ) && in_array( $bg_color, $dark, true );
				if ( $both_light || $both_dark ) {
					$issues[] = self::issue( $block, 'contrast-hint', 'warning', 'accessibility', 'Text and background colors may lack contrast', 'Light text on a light background, or dark text on a dark background, is hard to read.', $block['originalMarkup'], false );
				}
			}
			if ( 'core/button' === $block['name'] && '' === self::text( $block['innerHTML'] ) ) {
				$issues[] = self::issue( $block, 'button-empty-label', 'error', 'accessibility', 'Button has no label', 'Buttons need visible text so keyboard and screen reader users know the action.', preg_replace( '/<\/a>/i', 'Continue</a>', $block['originalMarkup'], 1 ), true );
			}
		}

		$count = count( $blocks );
		for ( $i = 0; $i < $count - 1; $i++ ) {
			if ( 'core/spacer' === $blocks[ $i ]['name'] && 'core/spacer' === $blocks[ $i + 1 ]['name'] ) {
				$issues[] = self::issue( $blocks[ $i + 1 ], 'orphan-spacer', 'info', 'structure', 'Consecutive spacer blocks', 'Stacked spacers usually mean leftover layout. Keep one spacer or use block spacing instead.', '', true );
			}
		}

		$words = preg_split( '/\s+/', self::text( $markup ), -1, PREG_SPLIT_NO_EMPTY );
		if ( ! empty( $blocks ) && count( $words ) > 0 && count( $words ) < 40 ) {
			$issues[] = self::issue( $blocks[0], 'thin-content', 'info', 'seo', 'Document copy is very short', 'Short product or article copy often misses the details readers and search snippets need.', $blocks[0]['originalMarkup'], false );
		}

		return $issues;
	}
}
