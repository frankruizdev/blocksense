<?php
/**
 * Plugin settings for the optional Anthropic API key.
 *
 * @package BlockSense
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Stores an encrypted API key and renders a masked settings field.
 */
class BlockSense_Settings {

	const OPTION_KEY = 'blocksense_anthropic_api_key';
	const PAGE_SLUG  = 'blocksense';

	/**
	 * Register settings hooks.
	 */
	public function register() {
		add_action( 'admin_menu', array( $this, 'add_page' ) );
		add_action( 'admin_init', array( $this, 'register_setting' ) );
	}

	/**
	 * Add the settings page.
	 */
	public function add_page() {
		add_options_page(
			'BlockSense',
			'BlockSense',
			'manage_options',
			self::PAGE_SLUG,
			array( $this, 'render_page' )
		);
	}

	/**
	 * Register the encrypted option.
	 */
	public function register_setting() {
		register_setting(
			'blocksense_settings',
			self::OPTION_KEY,
			array(
				'type'              => 'string',
				'sanitize_callback' => array( $this, 'sanitize_key_input' ),
				'default'           => '',
			)
		);
	}

	/**
	 * Sanitize and encrypt a submitted key. Keep the stored value when the field is blank or masked.
	 *
	 * @param string $value Submitted value.
	 * @return string
	 */
	public function sanitize_key_input( $value ) {
		$value = is_string( $value ) ? trim( $value ) : '';
		if ( '' === $value || false !== strpos( $value, '•' ) ) {
			return (string) get_option( self::OPTION_KEY, '' );
		}
		return $this->encrypt( sanitize_text_field( $value ) );
	}

	/**
	 * Render the settings page. Never prints the raw key.
	 */
	public function render_page() {
		if ( ! current_user_can( 'manage_options' ) ) {
			return;
		}
		$masked = $this->masked_key();
		?>
		<div class="wrap">
			<h1><?php echo esc_html__( 'BlockSense', 'blocksense' ); ?></h1>
			<form method="post" action="options.php">
				<?php settings_fields( 'blocksense_settings' ); ?>
				<table class="form-table" role="presentation">
					<tr>
						<th scope="row">
							<label for="blocksense-api-key"><?php echo esc_html__( 'Anthropic API key', 'blocksense' ); ?></label>
						</th>
						<td>
							<input
								type="password"
								id="blocksense-api-key"
								name="<?php echo esc_attr( self::OPTION_KEY ); ?>"
								value="<?php echo esc_attr( $masked ); ?>"
								class="regular-text"
								autocomplete="off"
							/>
							<p class="description">
								<?php echo esc_html__( 'Optional. Used only for live Claude Haiku audits. The stored key is encrypted and never shown in full.', 'blocksense' ); ?>
							</p>
						</td>
					</tr>
				</table>
				<?php submit_button(); ?>
			</form>
		</div>
		<?php
	}

	/**
	 * Return a masked key for display.
	 *
	 * @return string
	 */
	public function masked_key() {
		$key = $this->get_api_key();
		if ( '' === $key ) {
			return '';
		}
		$suffix = substr( $key, -4 );
		return '••••••••' . $suffix;
	}

	/**
	 * Resolve the API key from the constant or encrypted option.
	 *
	 * @return string
	 */
	public function get_api_key() {
		if ( defined( 'BLOCKSENSE_ANTHROPIC_API_KEY' ) && BLOCKSENSE_ANTHROPIC_API_KEY ) {
			return (string) BLOCKSENSE_ANTHROPIC_API_KEY;
		}
		$stored = (string) get_option( self::OPTION_KEY, '' );
		if ( '' === $stored ) {
			return '';
		}
		return $this->decrypt( $stored );
	}

	/**
	 * Encrypt a secret with the site salt.
	 *
	 * @param string $plain Plain text.
	 * @return string
	 */
	public function encrypt( $plain ) {
		$key    = hash( 'sha256', wp_salt( 'auth' ), true );
		$iv     = random_bytes( 16 );
		$cipher = openssl_encrypt( $plain, 'AES-256-CBC', $key, OPENSSL_RAW_DATA, $iv );
		if ( false === $cipher ) {
			return '';
		}
		return base64_encode( $iv . $cipher );
	}

	/**
	 * Decrypt a stored secret.
	 *
	 * @param string $encoded Encoded payload.
	 * @return string
	 */
	public function decrypt( $encoded ) {
		$raw = base64_decode( $encoded, true );
		if ( false === $raw || strlen( $raw ) < 17 ) {
			return '';
		}
		$key    = hash( 'sha256', wp_salt( 'auth' ), true );
		$iv     = substr( $raw, 0, 16 );
		$cipher = substr( $raw, 16 );
		$plain  = openssl_decrypt( $cipher, 'AES-256-CBC', $key, OPENSSL_RAW_DATA, $iv );
		return false === $plain ? '' : $plain;
	}
}
