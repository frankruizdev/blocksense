<?php
/**
 * Settings encryption and masking tests.
 *
 * @package BlockSense
 */

function blocksense_test_settings() {
	$settings = new BlockSense_Settings();
	$plain    = 'sk-ant-test-secret-key-1234';
	$encoded  = $settings->encrypt( $plain );

	blocksense_assert( $encoded !== $plain, 'Stored key should be encrypted.' );
	blocksense_assert( false === strpos( $encoded, $plain ), 'Encrypted payload should not contain the raw key.' );
	blocksense_assert( $plain === $settings->decrypt( $encoded ), 'Decrypt should restore the original key.' );

	update_option( BlockSense_Settings::OPTION_KEY, $encoded );
	$masked = $settings->masked_key();
	blocksense_assert( false !== strpos( $masked, '••••••••' ), 'Settings should mask the stored key.' );
	blocksense_assert( false === strpos( $masked, $plain ), 'Masked value should not include the raw key.' );
	blocksense_assert( '1234' === substr( $masked, -4 ), 'Masked value may show only the last four characters.' );

	$kept = $settings->sanitize_key_input( $masked );
	blocksense_assert( $encoded === $kept, 'Submitting the masked value should keep the stored ciphertext.' );

	$blank = $settings->sanitize_key_input( '' );
	blocksense_assert( $encoded === $blank, 'Submitting a blank field should keep the stored ciphertext.' );
	blocksense_assert( 0 === strpos( $encoded, 'v2:' ), 'Encrypted payload should use the v2 version prefix.' );

	$raw = base64_decode( substr( $encoded, 3 ), true );
	blocksense_assert( false !== $raw && strlen( $raw ) > 28, 'Encrypted payload should include iv, tag, and ciphertext.' );

	$tamper_iv = $raw;
	$tamper_iv[0] = chr( ord( $tamper_iv[0] ) ^ 0x01 );
	blocksense_assert( '' === $settings->decrypt( 'v2:' . base64_encode( $tamper_iv ) ), 'Tampered IV should fail authentication.' );

	$tamper_tag = $raw;
	$tamper_tag[12] = chr( ord( $tamper_tag[12] ) ^ 0x01 );
	blocksense_assert( '' === $settings->decrypt( 'v2:' . base64_encode( $tamper_tag ) ), 'Tampered tag should fail authentication.' );

	$tamper_cipher = $raw;
	$last          = strlen( $tamper_cipher ) - 1;
	$tamper_cipher[ $last ] = chr( ord( $tamper_cipher[ $last ] ) ^ 0x01 );
	blocksense_assert( '' === $settings->decrypt( 'v2:' . base64_encode( $tamper_cipher ) ), 'Tampered ciphertext should fail authentication.' );
}
