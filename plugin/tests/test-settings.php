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
}
