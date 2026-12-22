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
	 * Derive the encryption key from the site salt.
	 *
	 * @return string
	 */
	private function encryption_key() {
		return hash_hkdf( 'sha256', wp_salt( 'auth' ), 32, 'blocksense-anthropic-key' );
	}

	/**
	 * Encrypt a secret with AES-256-GCM.
	 *
	 * @param string $plain Plain text.
	 * @return string
	 */
	public function encrypt( $plain ) {
		$key    = $this->encryption_key();
		$iv     = random_bytes( 12 );
		$tag    = '';
		$cipher = openssl_encrypt( $plain, 'aes-256-gcm', $key, OPENSSL_RAW_DATA, $iv, $tag, '', 16 );
		if ( false === $cipher || 16 !== strlen( $tag ) ) {
			return '';
		}
		return 'v2:' . base64_encode( $iv . $tag . $cipher );
	}

	/**
	 * Decrypt a stored secret. Returns an empty string if authentication fails.
	 *
	 * @param string $encoded Encoded payload.
	 * @return string
	 */
	public function decrypt( $encoded ) {
		if ( ! is_string( $encoded ) || 0 !== strpos( $encoded, 'v2:' ) ) {
			return '';
		}

		$raw = base64_decode( substr( $encoded, 3 ), true );
		if ( false === $raw || strlen( $raw ) < 28 ) {
			return '';
		}

		$key    = $this->encryption_key();
		$iv     = substr( $raw, 0, 12 );
		$tag    = substr( $raw, 12, 16 );
		$cipher = substr( $raw, 28 );
		$plain  = openssl_decrypt( $cipher, 'aes-256-gcm', $key, OPENSSL_RAW_DATA, $iv, $tag );
		return false === $plain ? '' : $plain;
	}
}
