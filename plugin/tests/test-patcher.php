<?php
/**
 * Patcher tests.
 *
 * @package BlockSense
 */

function blocksense_test_patcher() {
	$markup  = blocksense_sample_markup();
	$auditor = new BlockSense_Auditor();
	$audit   = $auditor->audit( $markup, 'demo' );
	$skip    = null;
	foreach ( $audit['issues'] as $issue ) {
		if ( 'heading-skip' === $issue['rule'] ) {
			$skip = $issue;
			break;
		}
	}
	blocksense_assert( null !== $skip, 'Sample markup should include a heading skip.' );

	$patcher = new BlockSense_Patcher();
	$result  = $patcher->apply( $markup, $audit['issues'], array( $skip['id'] ) );
	blocksense_assert( 1 === $result['appliedCount'], 'Patcher should apply the selected issue.' );
	blocksense_assert( false !== strpos( $result['patchedDocument'], '<h2' ), 'Heading skip patch should lower the heading level.' );
	blocksense_assert( false !== strpos( $result['patchedDocument'], '<!-- wp:heading' ), 'Patched markup should keep Gutenberg comments.' );

	$dirty = $markup . '<script>alert(1)</script>';
	$clean = $patcher->sanitize_markup( $dirty );
	blocksense_assert( false === strpos( $clean, '<script>' ), 'Sanitizer should strip script tags.' );
	blocksense_assert( false !== strpos( $clean, '<!-- wp:heading' ), 'Sanitizer should preserve block comments.' );
}
