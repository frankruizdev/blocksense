<?php
/**
 * Deterministic Gutenberg auditor.
 *
 * @package BlockSense
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Runs Stage 1 accessibility, SEO, and structure rules.
 */
class BlockSense_Auditor {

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
	 * Audit markup and return an AuditResponse-shaped array.
	 *
	 * @param string $markup Block markup.
	 * @param string $mode   Audit mode.
	 * @return array<string, mixed>
	 */
	public function audit( $markup, $mode = 'demo' ) {
		$roots  = $this->parser->parse( $markup );
		$blocks = $this->parser->flatten( $roots );
		$issues = array_merge(
			$this->heading_rules( $blocks ),
			BlockSense_Audit_Rules::image_rules( $blocks ),
			BlockSense_Audit_Rules::link_rules( $blocks ),
			BlockSense_Audit_Rules::structure_rules( $blocks, $markup, $this->parser )
		);

		$patcher = new BlockSense_Patcher( $this->parser );
		$ids     = array();
		foreach ( $issues as $issue ) {
			if ( ! empty( $issue['autoFixable'] ) ) {
				$ids[] = $issue['id'];
			}
		}
		$patched = $patcher->apply( $markup, $issues, $ids );

		return array(
			'summary'         => $this->summarize( $issues, count( $blocks ), $mode ),
			'issues'          => $issues,
			'patchedDocument' => $patched['patchedDocument'],
		);
	}

	/**
	 * Build summary counts and score.
	 *
	 * @param array<int, array<string, mixed>> $issues      Issues.
	 * @param int                              $block_count Block count.
	 * @param string                           $mode        Mode.
	 * @return array<string, mixed>
	 */
	private function summarize( $issues, $block_count, $mode ) {
		$score   = 100;
		$errors  = 0;
		$warning = 0;
		$info    = 0;
		foreach ( $issues as $issue ) {
			if ( 'error' === $issue['severity'] ) {
				++$errors;
				$score -= 12;
			} elseif ( 'warning' === $issue['severity'] ) {
				++$warning;
				$score -= 6;
			} else {
				++$info;
				$score -= 2;
			}
		}

		return array(
			'score'        => max( 0, min( 100, $score ) ),
			'blockCount'   => $block_count,
			'errorCount'   => $errors,
			'warningCount' => $warning,
			'infoCount'    => $info,
			'mode'         => $mode,
		);
	}

	/**
	 * Heading level for a block.
	 *
	 * @param array<string, mixed> $block Block.
	 * @return int|null
	 */
	private function heading_level( $block ) {
		if ( 'core/heading' === $block['name'] && isset( $block['attrs']['level'] ) ) {
			return (int) $block['attrs']['level'];
		}
		if ( preg_match( '/<h([1-6])\b/i', $block['innerHTML'], $match ) ) {
			return (int) $match[1];
		}
		return 'core/heading' === $block['name'] ? 2 : null;
	}

	/**
	 * Replace a heading level in markup.
	 *
	 * @param string $markup Markup.
	 * @param int    $from   Current level.
	 * @param int    $to     Next level.
	 * @return string
	 */
	private function replace_heading_level( $markup, $from, $to ) {
		$markup = preg_replace( '/<h' . $from . '\b/i', '<h' . $to, $markup );
		$markup = preg_replace( '/<\/h' . $from . '>/i', '</h' . $to . '>', $markup );
		return preg_replace( '/"level"\s*:\s*\d+/', '"level":' . $to, $markup );
	}

	/**
	 * Heading hierarchy rules.
	 *
	 * @param array<int, array<string, mixed>> $blocks Flat blocks.
	 * @return array<int, array<string, mixed>>
	 */
	private function heading_rules( $blocks ) {
		$issues   = array();
		$previous = 0;
		$h1_count = 0;
		$seen     = array();
		$headings = array();

		foreach ( $blocks as $block ) {
			if ( null !== $this->heading_level( $block ) ) {
				$headings[] = $block;
			}
		}

		foreach ( $headings as $block ) {
			$level = $this->heading_level( $block );
			$text  = BlockSense_Audit_Rules::text( $block['innerHTML'] );
			if ( '' === $text ) {
				$issues[] = BlockSense_Audit_Rules::issue( $block, 'empty-heading', 'error', 'accessibility', 'Heading has no text', 'Empty headings announce a section that does not exist. Add a short label or remove the block.', $block['originalMarkup'], true );
			}
			if ( 1 === $level ) {
				++$h1_count;
				if ( $h1_count > 1 ) {
					$issues[] = BlockSense_Audit_Rules::issue( $block, 'multiple-h1', 'warning', 'seo', 'Document has more than one H1', 'Keep a single H1 for the page title and use H2 for later sections.', $this->replace_heading_level( $block['originalMarkup'], 1, 2 ), true );
				}
			}
			if ( $previous > 0 && $level > $previous + 1 ) {
				$next     = $previous + 1;
				$issues[] = BlockSense_Audit_Rules::issue( $block, 'heading-skip', 'error', 'seo', 'Heading skips from H' . $previous . ' to H' . $level, 'Heading levels should step down one at a time so the outline stays readable.', $this->replace_heading_level( $block['originalMarkup'], $level, $next ), true );
			}
			$previous = $level;
			$key      = strtolower( $text );
			if ( '' !== $key ) {
				if ( isset( $seen[ $key ] ) ) {
					$issues[] = BlockSense_Audit_Rules::issue( $block, 'duplicate-heading', 'warning', 'seo', 'Heading text is repeated', 'Repeated headings make the outline and search snippets less specific.', $block['originalMarkup'], false );
				} else {
					$seen[ $key ] = true;
				}
			}
		}

		if ( ! empty( $headings ) && 0 === $h1_count ) {
			$first    = $headings[0];
			$issues[] = BlockSense_Audit_Rules::issue( $first, 'missing-h1', 'warning', 'seo', 'Document is missing an H1', 'Start the document with one H1 that names the page or product.', $this->replace_heading_level( $first['originalMarkup'], $this->heading_level( $first ), 1 ), true );
		}

		return $issues;
	}
}
