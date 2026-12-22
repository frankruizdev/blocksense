<?php
/**
 * AI provider contract.
 *
 * @package BlockSense
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Provider interface for optional live patch generation.
 */
interface BlockSense_Provider_Interface {

	/**
	 * Whether the provider has a usable API key.
	 *
	 * @return bool
	 */
	public function is_available();

	/**
	 * Generate schema-shaped issues for the given markup.
	 *
	 * @param string                           $markup Block markup.
	 * @param array<int, array<string, mixed>> $issues Deterministic issues.
	 * @return array<int, array<string, mixed>>|WP_Error
	 */
	public function generate_issues( $markup, $issues );
}
