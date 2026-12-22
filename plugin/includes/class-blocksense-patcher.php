<?php
/**
 * Safe Gutenberg block patch applicator.
 *
 * @package BlockSense
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Applies selected auto-fixable issues and returns valid block markup.
 */
class BlockSense_Patcher {

	/**
	 * Parser instance.
	 *
	 * @var BlockSense_Parser
	 */
	private $parser;

	/**
	 * Constructor.
	 *
	 * @param BlockSense_Parser|null $parser Optional parser.
	 */
	public function __construct( $parser = null ) {
		$this->parser = $parser ? $parser : new BlockSense_Parser();
	}

	/**
	 * Apply selected issue patches.
	 *
	 * @param string                           $markup    Original markup.
	 * @param array<int, array<string, mixed>> $issues    Audit issues.
	 * @param array<int, string>               $issue_ids Selected issue ids.
	 * @return array{patchedDocument: string, appliedCount: int}
	 */
	public function apply( $markup, $issues, $issue_ids ) {
		$selected = array_fill_keys( $issue_ids, true );
		$blocks   = $this->parser->flatten( $this->parser->parse( $markup ) );
		$by_index = array();
		foreach ( $blocks as $block ) {
			$by_index[ $block['index'] ] = $block;
		}

		$replacements = array();
		$used         = array();
		foreach ( $issues as $issue ) {
			if ( empty( $selected[ $issue['id'] ] ) || empty( $issue['autoFixable'] ) ) {
				continue;
			}
			$index = (int) $issue['blockIndex'];
			if ( isset( $used[ $index ] ) || ! isset( $by_index[ $index ] ) ) {
				continue;
			}
			$block          = $by_index[ $index ];
			$replacements[] = array(
				'start'  => $block['start'],
				'end'    => $block['end'],
				'markup' => $issue['patchedMarkup'],
			);
			$used[ $index ] = true;
		}

		usort(
			$replacements,
			static function ( $left, $right ) {
				return $right['start'] - $left['start'];
			}
		);

		$patched = $markup;
		foreach ( $replacements as $replacement ) {
			$patched = substr( $patched, 0, $replacement['start'] ) . $replacement['markup'] . substr( $patched, $replacement['end'] );
		}

		$patched = trim( preg_replace( "/\n{3,}/", "\n\n", $patched ) );
		if ( '' !== $patched ) {
			$patched .= "\n";
		}

		return array(
			'patchedDocument' => $patched,
			'appliedCount'    => count( $replacements ),
		);
	}

	/**
	 * Sanitize block markup while preserving Gutenberg comments.
	 *
	 * @param string $markup Raw markup.
	 * @return string
	 */
	public function sanitize_markup( $markup ) {
		$parts = preg_split( '/(<!--\s+\/?wp:.*?-->)/s', $markup, -1, PREG_SPLIT_DELIM_CAPTURE );
		if ( ! is_array( $parts ) ) {
			return wp_kses_post( $markup );
		}

		$clean = '';
		foreach ( $parts as $part ) {
			if ( preg_match( '/^<!--\s+\/?wp:/', $part ) ) {
				$clean .= $part;
			} else {
				$clean .= wp_kses_post( $part );
			}
		}
		return $clean;
	}
}
