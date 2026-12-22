<?php
/**
 * Live AI REST rate limit tests.
 *
 * @package BlockSense
 */

function blocksense_live_limit_controller() {
	$settings = new BlockSense_Settings();
	update_option( BlockSense_Settings::OPTION_KEY, $settings->encrypt( 'sk-ant-mock-key-1234567890' ) );
	return new BlockSense_REST_Controller(
		new BlockSense_Auditor(),
		new BlockSense_Patcher(),
		new BlockSense_Anthropic_Provider( $settings )
	);
}

function blocksense_live_limit_request() {
	$request = new WP_REST_Request();
	$request->set_header( 'X-WP-Nonce', 'valid-nonce' );
	$request->set_param( 'markup', blocksense_sample_markup() );
	$request->set_param( 'mode', 'live-ai' );
	return $request;
}

function blocksense_test_live_limit() {
	$GLOBALS['blocksense_http_mock'] = static function () {
		return array(
			'response' => array( 'code' => 200 ),
			'body'     => wp_json_encode(
				array(
					'content' => array(
						array(
							'type' => 'text',
							'text' => '{"issues":[]}',
						),
					),
				)
			),
		);
	};

	$controller = blocksense_live_limit_controller();
	$request    = blocksense_live_limit_request();

	$GLOBALS['blocksense_test_transients'] = array();
	$GLOBALS['blocksense_test_user_id']    = 7;
	$GLOBALS['blocksense_http_calls']      = 0;
	set_transient( 'blocksense_live_user_7_' . gmdate( 'YmdH' ), 10, HOUR_IN_SECONDS );

	$blocked = $controller->audit( $request );
	blocksense_assert( is_wp_error( $blocked ), 'Per-user live-ai limit should return an error.' );
	blocksense_assert( 429 === (int) $blocked->data['status'], 'Per-user live-ai limit should use HTTP 429.' );
	blocksense_assert( ! empty( $blocked->data['retryAfterSeconds'] ), 'Per-user live-ai limit should include retryAfterSeconds.' );
	blocksense_assert( 0 === $GLOBALS['blocksense_http_calls'], 'Per-user limit should block before calling the provider.' );

	$GLOBALS['blocksense_test_transients'] = array();
	$GLOBALS['blocksense_http_calls']      = 0;
	set_transient( 'blocksense_live_site_' . gmdate( 'Ymd' ), 100, DAY_IN_SECONDS );

	$site_blocked = $controller->audit( $request );
	blocksense_assert( is_wp_error( $site_blocked ), 'Site-wide live-ai limit should return an error.' );
	blocksense_assert( 429 === (int) $site_blocked->data['status'], 'Site-wide live-ai limit should use HTTP 429.' );
	blocksense_assert( ! empty( $site_blocked->data['retryAfterSeconds'] ), 'Site-wide live-ai limit should include retryAfterSeconds.' );
	blocksense_assert( 0 === $GLOBALS['blocksense_http_calls'], 'Site-wide limit should block before calling the provider.' );
}
