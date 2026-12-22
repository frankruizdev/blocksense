<?php
/**
 * BlockSense REST controller.
 *
 * @package BlockSense
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Registers audit and patch routes under blocksense/v1.
 */
class BlockSense_REST_Controller {

	/**
	 * Auditor.
	 *
	 * @var BlockSense_Auditor
	 */
	private $auditor;

	/**
	 * Patcher.
	 *
	 * @var BlockSense_Patcher
	 */
	private $patcher;

	/**
	 * Optional AI provider.
	 *
	 * @var BlockSense_Provider_Interface
	 */
	private $provider;

	/**
	 * Live AI rate limiter.
	 *
	 * @var BlockSense_Live_Limit
	 */
	private $live_limit;

	/**
	 * Constructor.
	 *
	 * @param BlockSense_Auditor             $auditor    Auditor.
	 * @param BlockSense_Patcher             $patcher    Patcher.
	 * @param BlockSense_Provider_Interface  $provider   Provider.
	 * @param BlockSense_Live_Limit|null     $live_limit Optional live limiter.
	 */
	public function __construct( $auditor, $patcher, $provider, $live_limit = null ) {
		$this->auditor    = $auditor;
		$this->patcher    = $patcher;
		$this->provider   = $provider;
		$this->live_limit = $live_limit ? $live_limit : new BlockSense_Live_Limit();
	}

	/**
	 * Register REST routes.
	 */
	public function register_routes() {
		register_rest_route(
			'blocksense/v1',
			'/audit',
			array(
				'methods'             => 'POST',
				'callback'            => array( $this, 'audit' ),
				'permission_callback' => array( $this, 'permissions_check' ),
			)
		);
		register_rest_route(
			'blocksense/v1',
			'/patch',
			array(
				'methods'             => 'POST',
				'callback'            => array( $this, 'patch' ),
				'permission_callback' => array( $this, 'permissions_check' ),
			)
		);
	}

	/**
	 * Require edit_posts and a valid REST nonce.
	 *
	 * @param WP_REST_Request $request Request.
	 * @return bool|WP_Error
	 */
	public function permissions_check( $request ) {
		if ( ! current_user_can( 'edit_posts' ) ) {
			return new WP_Error( 'blocksense_forbidden', 'Sorry, you are not allowed to audit posts.', array( 'status' => 403 ) );
		}

		$nonce = $request->get_header( 'X-WP-Nonce' );
		if ( ! $nonce ) {
			$nonce = $request->get_param( '_wpnonce' );
		}
		if ( ! $nonce || ! wp_verify_nonce( $nonce, 'wp_rest' ) ) {
			return new WP_Error( 'blocksense_invalid_nonce', 'Invalid REST nonce.', array( 'status' => 403 ) );
		}

		return true;
	}

	/**
	 * Handle POST /audit.
	 *
	 * @param WP_REST_Request $request Request.
	 * @return WP_REST_Response|WP_Error
	 */
	public function audit( $request ) {
		$markup = $this->read_markup( $request );
		if ( is_wp_error( $markup ) ) {
			return $markup;
		}

		$mode   = $request->get_param( 'mode' );
		$mode   = in_array( $mode, array( 'demo', 'live-ai' ), true ) ? $mode : 'demo';
		$result = $this->auditor->audit( $markup, 'demo' === $mode ? 'demo' : 'live-ai' );

		if ( 'live-ai' === $mode && $this->provider->is_available() ) {
			$reserved = $this->live_limit->reserve();
			if ( is_wp_error( $reserved ) ) {
				return $reserved;
			}
			$generated = $this->provider->generate_issues( $markup, $result['issues'] );
			if ( is_wp_error( $generated ) ) {
				return $generated;
			}
			$result['issues']  = array_merge( $result['issues'], $generated );
			$result['summary'] = $this->recount( $result['summary'], $result['issues'], 'live-ai' );
			$ids               = array();
			foreach ( $result['issues'] as $issue ) {
				if ( ! empty( $issue['autoFixable'] ) ) {
					$ids[] = $issue['id'];
				}
			}
			$patched                     = $this->patcher->apply( $markup, $result['issues'], $ids );
			$result['patchedDocument']   = $this->patcher->sanitize_markup( $patched['patchedDocument'] );
		} else {
			$result['patchedDocument'] = $this->patcher->sanitize_markup( $result['patchedDocument'] );
		}

		$result['issues'] = $this->sanitize_issues( $result['issues'] );
		return rest_ensure_response( $result );
	}

	/**
	 * Handle POST /patch.
	 *
	 * @param WP_REST_Request $request Request.
	 * @return WP_REST_Response|WP_Error
	 */
	public function patch( $request ) {
		$markup = $this->read_markup( $request );
		if ( is_wp_error( $markup ) ) {
			return $markup;
		}

		$issue_ids = $request->get_param( 'issueIds' );
		if ( ! is_array( $issue_ids ) ) {
			return new WP_Error( 'blocksense_invalid_issues', 'issueIds must be an array.', array( 'status' => 400 ) );
		}
		$issue_ids = array_map( 'sanitize_text_field', $issue_ids );

		$audit  = $this->auditor->audit( $markup, 'demo' );
		$result = $this->patcher->apply( $markup, $audit['issues'], $issue_ids );
		$result['patchedDocument'] = $this->patcher->sanitize_markup( $result['patchedDocument'] );

		return rest_ensure_response( $result );
	}

	/**
	 * Read and sanitize markup from the request.
	 *
	 * @param WP_REST_Request $request Request.
	 * @return string|WP_Error
	 */
	private function read_markup( $request ) {
		$markup = $request->get_param( 'markup' );
		if ( ! is_string( $markup ) || '' === $markup ) {
			return new WP_Error( 'blocksense_invalid_markup', 'markup is required.', array( 'status' => 400 ) );
		}
		if ( strlen( $markup ) > 25 * 1024 ) {
			return new WP_Error( 'blocksense_markup_too_large', 'Markup exceeds the 25KB limit.', array( 'status' => 413 ) );
		}
		return $this->patcher->sanitize_markup( $markup );
	}

	/**
	 * Sanitize issue strings before returning them.
	 *
	 * @param array<int, array<string, mixed>> $issues Issues.
	 * @return array<int, array<string, mixed>>
	 */
	private function sanitize_issues( $issues ) {
		foreach ( $issues as &$issue ) {
			$issue['title']          = sanitize_text_field( $issue['title'] );
			$issue['explanation']    = sanitize_text_field( $issue['explanation'] );
			$issue['originalMarkup'] = $this->patcher->sanitize_markup( $issue['originalMarkup'] );
			$issue['patchedMarkup']  = $this->patcher->sanitize_markup( $issue['patchedMarkup'] );
		}
		return $issues;
	}

	/**
	 * Recount summary fields after merging AI issues.
	 *
	 * @param array<string, mixed>             $summary Summary.
	 * @param array<int, array<string, mixed>> $issues  Issues.
	 * @param string                           $mode    Mode.
	 * @return array<string, mixed>
	 */
	private function recount( $summary, $issues, $mode ) {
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
		$summary['score']        = max( 0, min( 100, $score ) );
		$summary['errorCount']   = $errors;
		$summary['warningCount'] = $warning;
		$summary['infoCount']    = $info;
		$summary['mode']         = $mode;
		return $summary;
	}
}
