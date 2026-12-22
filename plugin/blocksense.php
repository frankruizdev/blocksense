<?php
/**
 * Plugin Name:       BlockSense
 * Plugin URI:        https://github.com/frankruizdev/blocksense
 * Description:       Gutenberg block auditor and AI patch assistant with deterministic Stage 1 rules and optional Claude Haiku patches.
 * Version:           1.0.0
 * Requires at least: 6.5
 * Requires PHP:      8.1
 * Author:            Frank Ruiz
 * Author URI:        https://digitalkali.com/
 * License:           GPL-2.0-or-later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       blocksense
 *
 * @package BlockSense
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( 'BLOCKSENSE_VERSION', '1.0.0' );
define( 'BLOCKSENSE_PLUGIN_FILE', __FILE__ );
define( 'BLOCKSENSE_PLUGIN_DIR', plugin_dir_path( __FILE__ ) );

require_once BLOCKSENSE_PLUGIN_DIR . 'includes/class-blocksense-parser.php';
require_once BLOCKSENSE_PLUGIN_DIR . 'includes/class-blocksense-audit-rules.php';
require_once BLOCKSENSE_PLUGIN_DIR . 'includes/class-blocksense-patcher.php';
require_once BLOCKSENSE_PLUGIN_DIR . 'includes/class-blocksense-auditor.php';
require_once BLOCKSENSE_PLUGIN_DIR . 'includes/interface-blocksense-provider.php';
require_once BLOCKSENSE_PLUGIN_DIR . 'includes/class-blocksense-settings.php';
require_once BLOCKSENSE_PLUGIN_DIR . 'includes/class-blocksense-anthropic-provider.php';
require_once BLOCKSENSE_PLUGIN_DIR . 'includes/class-blocksense-live-limit.php';
require_once BLOCKSENSE_PLUGIN_DIR . 'includes/class-blocksense-rest-controller.php';

/**
 * Activation: store a default empty encrypted key option.
 */
function blocksense_activate() {
	if ( false === get_option( BlockSense_Settings::OPTION_KEY, false ) ) {
		add_option( BlockSense_Settings::OPTION_KEY, '' );
	}
}
register_activation_hook( __FILE__, 'blocksense_activate' );

/**
 * Deactivation: keep the stored option so a later reactivation does not lose the key.
 */
function blocksense_deactivate() {
	// Intentionally left blank. Settings remain until the plugin is uninstalled.
}
register_deactivation_hook( __FILE__, 'blocksense_deactivate' );

/**
 * Boot plugin services.
 */
function blocksense_boot() {
	$settings = new BlockSense_Settings();
	$settings->register();

	$auditor    = new BlockSense_Auditor();
	$patcher    = new BlockSense_Patcher();
	$provider   = new BlockSense_Anthropic_Provider( $settings );
	$controller = new BlockSense_REST_Controller( $auditor, $patcher, $provider );

	add_action( 'rest_api_init', array( $controller, 'register_routes' ) );
	add_action( 'enqueue_block_editor_assets', 'blocksense_enqueue_editor_assets' );
}
add_action( 'plugins_loaded', 'blocksense_boot' );

/**
 * Enqueue the Gutenberg sidebar build when it is present.
 */
function blocksense_enqueue_editor_assets() {
	$script = BLOCKSENSE_PLUGIN_DIR . 'build/index.js';
	if ( ! file_exists( $script ) ) {
		return;
	}

	$asset_file = BLOCKSENSE_PLUGIN_DIR . 'build/index.asset.php';
	$asset      = file_exists( $asset_file ) ? include $asset_file : array(
		'dependencies' => array( 'wp-plugins', 'wp-edit-post', 'wp-element', 'wp-components', 'wp-data', 'wp-blocks' ),
		'version'      => BLOCKSENSE_VERSION,
	);

	wp_enqueue_script(
		'blocksense-sidebar',
		plugins_url( 'build/index.js', BLOCKSENSE_PLUGIN_FILE ),
		$asset['dependencies'],
		$asset['version'],
		true
	);

	$style = BLOCKSENSE_PLUGIN_DIR . 'build/index.css';
	if ( file_exists( $style ) ) {
		wp_enqueue_style(
			'blocksense-sidebar',
			plugins_url( 'build/index.css', BLOCKSENSE_PLUGIN_FILE ),
			array(),
			$asset['version']
		);
	}

	wp_localize_script(
		'blocksense-sidebar',
		'blockSenseSettings',
		array(
			'restUrl' => esc_url_raw( rest_url( 'blocksense/v1' ) ),
			'nonce'   => wp_create_nonce( 'wp_rest' ),
		)
	);
}
