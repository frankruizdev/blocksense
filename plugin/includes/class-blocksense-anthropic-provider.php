<?php
/**
 * Anthropic Claude Haiku provider.
 *
 * @package BlockSense
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Calls Claude Haiku through wp_remote_post. Never logs the API key.
 */
class BlockSense_Anthropic_Provider implements BlockSense_Provider_Interface {

	/**
	 * Settings helper.
	 *
	 * @var BlockSense_Settings
	 */
	private $settings;

	/**
	 * Constructor.
	 *
	 * @param BlockSense_Settings $settings Settings.
	 */
	public function __construct( $settings ) {
		$this->settings = $settings;
	}

	/**
	 * Whether a key is configured.
	 *
	 * @return bool
	 */
	public function is_available() {
		return '' !== $this->settings->get_api_key();
	}

	/**
	 * Generate issues from Claude Haiku.
	 *
	 * @param string                           $markup Block markup.
	 * @param array<int, array<string, mixed>> $issues Deterministic issues.
	 * @return array<int, array<string, mixed>>|WP_Error
	 */
	public function generate_issues( $markup, $issues ) {
		$key = $this->settings->get_api_key();
		if ( '' === $key ) {
			return new WP_Error( 'blocksense_no_key', 'Live AI is unavailable because no Anthropic API key is configured.' );
		}

		$prompt = $this->build_prompt( $markup, $issues );
		$body   = wp_json_encode(
			array(
				'model'      => 'claude-3-5-haiku-latest',
				'max_tokens' => 900,
				'messages'   => array(
					array(
						'role'    => 'user',
						'content' => $prompt,
					),
				),
			)
		);

		$response = wp_remote_post(
			'https://api.anthropic.com/v1/messages',
			array(
				'timeout' => 20,
				'headers' => array(
					'content-type'      => 'application/json',
					'x-api-key'         => $key,
					'anthropic-version' => '2023-06-01',
				),
				'body'    => $body,
			)
		);

		if ( is_wp_error( $response ) ) {
			return new WP_Error( 'blocksense_ai_failed', 'Live AI audit failed.' );
		}

		$code = (int) wp_remote_retrieve_response_code( $response );
		if ( $code < 200 || $code >= 300 ) {
			return new WP_Error( 'blocksense_ai_failed', 'Live AI audit failed.' );
		}

		$payload = json_decode( wp_remote_retrieve_body( $response ), true );
		$text    = $this->extract_text( $payload );
		$parsed  = $this->parse_issues( $text, $markup );
		if ( null === $parsed ) {
			return new WP_Error( 'blocksense_ai_invalid', 'The AI response did not pass block-patch schema validation, so nothing was changed. Stage 1 deterministic findings remain active.' );
		}

		return $parsed;
	}

	/**
	 * Build a constrained prompt.
	 *
	 * @param string                           $markup Markup.
	 * @param array<int, array<string, mixed>> $issues Issues.
	 * @return string
	 */
	private function build_prompt( $markup, $issues ) {
		$compact = array();
		foreach ( array_slice( $issues, 0, 12 ) as $issue ) {
			$compact[] = array(
				'id'         => $issue['id'],
				'blockIndex' => $issue['blockIndex'],
				'blockName'  => $issue['blockName'],
				'rule'       => $issue['rule'],
				'title'      => $issue['title'],
			);
		}

		return "You are a WordPress Gutenberg editor assistant.\nReturn ONLY JSON: {\"issues\":[...]} with at most 4 items.\nEach item must include id, blockIndex, blockName, severity, category, rule, title, explanation, originalMarkup, patchedMarkup, autoFixable.\npatchedMarkup must keep valid <!-- wp:... --> delimiters.\nExisting findings: " . wp_json_encode( $compact ) . "\nDocument markup:\n" . $markup;
	}

	/**
	 * Extract text from an Anthropic payload.
	 *
	 * @param mixed $payload Response payload.
	 * @return string
	 */
	private function extract_text( $payload ) {
		if ( ! is_array( $payload ) || empty( $payload['content'] ) || ! is_array( $payload['content'] ) ) {
			return '';
		}
		$text = '';
		foreach ( $payload['content'] as $part ) {
			if ( is_array( $part ) && isset( $part['type'], $part['text'] ) && 'text' === $part['type'] ) {
				$text .= $part['text'];
			}
		}
		return trim( $text );
	}

	/**
	 * Validate Haiku JSON against the shared issue shape.
	 *
	 * @param string $raw    Raw model text.
	 * @param string $markup Document markup.
	 * @return array<int, array<string, mixed>>|null
	 */
	public function parse_issues( $raw, $markup ) {
		$trimmed = trim( preg_replace( '/^```json\s*/i', '', $raw ) );
		$trimmed = trim( preg_replace( '/```$/', '', $trimmed ) );
		$decoded = json_decode( $trimmed, true );
		$list    = null;
		if ( isset( $decoded['issues'] ) && is_array( $decoded['issues'] ) ) {
			$list = $decoded['issues'];
		} elseif ( is_array( $decoded ) && isset( $decoded[0] ) ) {
			$list = $decoded;
		}
		if ( ! is_array( $list ) ) {
			return null;
		}

		$parser = new BlockSense_Parser();
		$blocks = $parser->flatten( $parser->parse( $markup ) );
		$by_index = array();
		foreach ( $blocks as $block ) {
			$by_index[ $block['index'] ] = $block;
		}

		$issues = array();
		foreach ( array_slice( $list, 0, 4 ) as $item ) {
			if ( ! is_array( $item ) ) {
				return null;
			}
			$required = array( 'id', 'blockIndex', 'blockName', 'severity', 'category', 'rule', 'title', 'explanation', 'originalMarkup', 'patchedMarkup', 'autoFixable' );
			foreach ( $required as $field ) {
				if ( ! array_key_exists( $field, $item ) ) {
					return null;
				}
			}
			$index = (int) $item['blockIndex'];
			if ( ! isset( $by_index[ $index ] ) || $by_index[ $index ]['name'] !== $item['blockName'] ) {
				return null;
			}
			if ( '' !== $item['patchedMarkup'] && false === strpos( $item['patchedMarkup'], '<!-- wp:' ) ) {
				return null;
			}
			$issues[] = array(
				'id'             => 0 === strpos( $item['id'], 'haiku-' ) ? $item['id'] : 'haiku-' . $item['id'],
				'blockIndex'     => $index,
				'blockName'      => $item['blockName'],
				'severity'       => $item['severity'],
				'category'       => $item['category'],
				'rule'           => $item['rule'],
				'title'          => $item['title'],
				'explanation'    => $item['explanation'],
				'originalMarkup' => $by_index[ $index ]['originalMarkup'],
				'patchedMarkup'  => $item['patchedMarkup'],
				'autoFixable'    => (bool) $item['autoFixable'],
				'source'         => 'claude-haiku',
			);
		}

		return $issues;
	}
}
