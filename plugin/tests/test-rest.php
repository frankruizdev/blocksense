<?php
/**
 * REST permission, sanitization, and mocked provider tests.
 *
 * @package BlockSense
 */

function blocksense_test_rest() {
	$settings   = new BlockSense_Settings();
	$auditor    = new BlockSense_Auditor();
	$patcher    = new BlockSense_Patcher();
	$provider   = new BlockSense_Anthropic_Provider( $settings );
	$controller = new BlockSense_REST_Controller( $auditor, $patcher, $provider );

	$request = new WP_REST_Request();
	$request->set_header( 'X-WP-Nonce', 'valid-nonce' );

	$GLOBALS['blocksense_test_caps']['edit_posts'] = false;
	$denied = $controller->permissions_check( $request );
	blocksense_assert( is_wp_error( $denied ), 'Users without edit_posts should be rejected.' );
	$GLOBALS['blocksense_test_caps']['edit_posts'] = true;

	$GLOBALS['blocksense_test_nonce_ok'] = false;
	$bad_nonce = $controller->permissions_check( $request );
	blocksense_assert( is_wp_error( $bad_nonce ), 'Invalid nonces should be rejected.' );
	$GLOBALS['blocksense_test_nonce_ok'] = true;

	$allowed = $controller->permissions_check( $request );
	blocksense_assert( true === $allowed, 'Editors with a valid nonce should pass.' );

	$request->set_param( 'markup', blocksense_sample_markup() . '<script>alert(1)</script>' );
	$request->set_param( 'mode', 'demo' );
	$response = $controller->audit( $request );
	$data     = $response instanceof WP_REST_Response ? $response->get_data() : $response;
	blocksense_assert( isset( $data['issues'] ), 'Audit should return issues.' );
	blocksense_assert( false === strpos( $data['patchedDocument'], '<script>' ), 'Audit should sanitize returned markup.' );

	$skip_id = '';
	foreach ( $data['issues'] as $issue ) {
		if ( 'heading-skip' === $issue['rule'] ) {
			$skip_id = $issue['id'];
		}
	}
	$request->set_param( 'issueIds', array( $skip_id ) );
	$patched = $controller->patch( $request );
	$patch   = $patched instanceof WP_REST_Response ? $patched->get_data() : $patched;
	blocksense_assert( 1 === $patch['appliedCount'], 'Patch route should apply the selected issue.' );

	update_option( BlockSense_Settings::OPTION_KEY, $settings->encrypt( 'sk-ant-mock-key' ) );
	$GLOBALS['blocksense_http_mock'] = static function () {
		$markup = blocksense_sample_markup();
		$parser = new BlockSense_Parser();
		$blocks = $parser->flatten( $parser->parse( $markup ) );
		$para   = $blocks[3];
		return array(
			'response' => array( 'code' => 200 ),
			'body'     => wp_json_encode(
				array(
					'content' => array(
						array(
							'type' => 'text',
							'text' => wp_json_encode(
								array(
									'issues' => array(
										array(
											'id'             => 'intro',
											'blockIndex'     => $para['index'],
											'blockName'      => $para['name'],
											'severity'       => 'info',
											'category'       => 'seo',
											'rule'           => 'ai-clarify-intro',
											'title'          => 'Clarify the paragraph',
											'explanation'    => 'Name the destination of the notes link.',
											'originalMarkup' => $para['originalMarkup'],
											'patchedMarkup'  => $para['originalMarkup'],
											'autoFixable'    => true,
										),
									),
								)
							),
						),
					),
				)
			),
		);
	};

	$request->set_param( 'markup', blocksense_sample_markup() );
	$request->set_param( 'mode', 'live-ai' );
	$live     = $controller->audit( $request );
	$liveData = $live instanceof WP_REST_Response ? $live->get_data() : $live;
	blocksense_assert( ! is_wp_error( $live ), 'Mocked live audit should succeed.' );
	$sources = array_map(
		static function ( $issue ) {
			return $issue['source'];
		},
		$liveData['issues']
	);
	blocksense_assert( in_array( 'claude-haiku', $sources, true ), 'Live audit should include mocked Haiku issues.' );
	blocksense_assert( 1 === $GLOBALS['blocksense_http_calls'], 'Live audit should use the mocked HTTP client once.' );
}
