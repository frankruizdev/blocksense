<?php
/**
 * Standalone WordPress stubs for plugin tests.
 *
 * @package BlockSense
 */

define( 'ABSPATH', __DIR__ . '/' );

$GLOBALS['blocksense_test_options'] = array();
$GLOBALS['blocksense_test_caps']    = array(
	'edit_posts'     => true,
	'manage_options' => true,
);
$GLOBALS['blocksense_test_nonce_ok'] = true;
$GLOBALS['blocksense_http_mock']     = null;
$GLOBALS['blocksense_http_calls']    = 0;
$GLOBALS['blocksense_test_transients'] = array();
$GLOBALS['blocksense_test_user_id']    = 1;

if ( ! defined( 'HOUR_IN_SECONDS' ) ) {
	define( 'HOUR_IN_SECONDS', 3600 );
}
if ( ! defined( 'DAY_IN_SECONDS' ) ) {
	define( 'DAY_IN_SECONDS', 86400 );
}

class WP_Error {
	public $code;
	public $message;
	public $data;

	public function __construct( $code = '', $message = '', $data = null ) {
		$this->code    = $code;
		$this->message = $message;
		$this->data    = $data;
	}

	public function get_error_code() {
		return $this->code;
	}
}

class WP_REST_Request {
	private $params  = array();
	private $headers = array();

	public function set_param( $key, $value ) {
		$this->params[ $key ] = $value;
	}

	public function get_param( $key ) {
		return isset( $this->params[ $key ] ) ? $this->params[ $key ] : null;
	}

	public function set_header( $key, $value ) {
		$this->headers[ strtolower( $key ) ] = $value;
	}

	public function get_header( $key ) {
		$key = strtolower( $key );
		return isset( $this->headers[ $key ] ) ? $this->headers[ $key ] : null;
	}
}

class WP_REST_Response {
	public $data;
	public $status;

	public function __construct( $data = null, $status = 200 ) {
		$this->data   = $data;
		$this->status = $status;
	}

	public function get_data() {
		return $this->data;
	}
}

function wp_strip_all_tags( $text ) {
	return trim( strip_tags( (string) $text ) );
}

function esc_attr( $text ) {
	return htmlspecialchars( (string) $text, ENT_QUOTES );
}

function esc_html( $text ) {
	return htmlspecialchars( (string) $text, ENT_QUOTES );
}

function esc_html__( $text ) {
	return $text;
}

function esc_url_raw( $url ) {
	return $url;
}

function sanitize_text_field( $text ) {
	return trim( strip_tags( (string) $text ) );
}

function wp_kses_post( $text ) {
	return strip_tags( (string) $text, '<p><h1><h2><h3><h4><h5><h6><a><img><ul><ol><li><figure><div><span><blockquote>' );
}

function current_user_can( $cap ) {
	return ! empty( $GLOBALS['blocksense_test_caps'][ $cap ] );
}

function wp_verify_nonce( $nonce, $action ) {
	unset( $action );
	return $GLOBALS['blocksense_test_nonce_ok'] && 'valid-nonce' === $nonce;
}

function get_option( $key, $default = false ) {
	return array_key_exists( $key, $GLOBALS['blocksense_test_options'] ) ? $GLOBALS['blocksense_test_options'][ $key ] : $default;
}

function update_option( $key, $value ) {
	$GLOBALS['blocksense_test_options'][ $key ] = $value;
	return true;
}

function add_option( $key, $value ) {
	if ( ! array_key_exists( $key, $GLOBALS['blocksense_test_options'] ) ) {
		$GLOBALS['blocksense_test_options'][ $key ] = $value;
	}
	return true;
}

function get_transient( $key ) {
	return array_key_exists( $key, $GLOBALS['blocksense_test_transients'] ) ? $GLOBALS['blocksense_test_transients'][ $key ] : false;
}

function set_transient( $key, $value, $ttl ) {
	unset( $ttl );
	$GLOBALS['blocksense_test_transients'][ $key ] = $value;
	return true;
}

function get_current_user_id() {
	return (int) $GLOBALS['blocksense_test_user_id'];
}

function wp_salt( $scheme = 'auth' ) {
	unset( $scheme );
	return 'blocksense-test-salt';
}

function wp_json_encode( $data ) {
	return json_encode( $data );
}

function is_wp_error( $thing ) {
	return $thing instanceof WP_Error;
}

function rest_ensure_response( $data ) {
	return $data instanceof WP_REST_Response ? $data : new WP_REST_Response( $data );
}

function wp_remote_post( $url, $args ) {
	unset( $url );
	++$GLOBALS['blocksense_http_calls'];
	if ( isset( $args['headers']['x-api-key'] ) && false !== strpos( (string) $args['headers']['x-api-key'], 'sk-' ) ) {
		// Tests assert the key is sent to the mock, never written to output.
	}
	if ( is_callable( $GLOBALS['blocksense_http_mock'] ) ) {
		return call_user_func( $GLOBALS['blocksense_http_mock'], $args );
	}
	return new WP_Error( 'no_mock', 'HTTP is mocked in tests.' );
}

function wp_remote_retrieve_response_code( $response ) {
	return isset( $response['response']['code'] ) ? $response['response']['code'] : 0;
}

function wp_remote_retrieve_body( $response ) {
	return isset( $response['body'] ) ? $response['body'] : '';
}

function register_rest_route() {}
function add_action() {}
function add_options_page() {}
function register_setting() {}
function settings_fields() {}
function submit_button() {}
function plugin_dir_path( $file ) {
	return trailingslashit( dirname( $file ) );
}
function trailingslashit( $path ) {
	return rtrim( $path, '/\\' ) . '/';
}
function plugins_url( $path, $plugin ) {
	unset( $plugin );
	return 'https://example.com/wp-content/plugins/blocksense/' . ltrim( $path, '/' );
}
function rest_url( $path ) {
	return 'https://example.com/wp-json/' . ltrim( $path, '/' );
}
function wp_create_nonce() {
	return 'valid-nonce';
}
function wp_enqueue_script() {}
function wp_localize_script() {}
function register_activation_hook() {}
function register_deactivation_hook() {}

require_once dirname( __DIR__ ) . '/includes/class-blocksense-parser.php';
require_once dirname( __DIR__ ) . '/includes/class-blocksense-audit-rules.php';
require_once dirname( __DIR__ ) . '/includes/class-blocksense-patcher.php';
require_once dirname( __DIR__ ) . '/includes/class-blocksense-auditor.php';
require_once dirname( __DIR__ ) . '/includes/interface-blocksense-provider.php';
require_once dirname( __DIR__ ) . '/includes/class-blocksense-settings.php';
require_once dirname( __DIR__ ) . '/includes/class-blocksense-anthropic-provider.php';
require_once dirname( __DIR__ ) . '/includes/class-blocksense-live-limit.php';
require_once dirname( __DIR__ ) . '/includes/class-blocksense-rest-controller.php';

function blocksense_assert( $condition, $message ) {
	if ( ! $condition ) {
		throw new RuntimeException( $message );
	}
}

function blocksense_sample_markup() {
	return <<<HTML
<!-- wp:heading {"level":1} -->
<h1 class="wp-block-heading">Sample post</h1>
<!-- /wp:heading -->

<!-- wp:heading {"level":3} -->
<h3 class="wp-block-heading">Skipped section</h3>
<!-- /wp:heading -->

<!-- wp:image {"id":1} -->
<figure class="wp-block-image"><img src="https://example.com/photo.jpg" alt=""/></figure>
<!-- /wp:image -->

<!-- wp:paragraph -->
<p>Read the <a href="">notes</a>.</p>
<!-- /wp:paragraph -->

<!-- wp:paragraph -->
<p></p>
<!-- /wp:paragraph -->
HTML;
}
