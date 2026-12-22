<?php
/**
 * Auditor tests.
 *
 * @package BlockSense
 */

function blocksense_test_auditor() {
	$parser = new BlockSense_Parser();
	$roots  = $parser->parse( blocksense_sample_markup() );
	$flat   = $parser->flatten( $roots );
	blocksense_assert( 'core/heading' === $flat[0]['name'], 'Parser should normalize core heading names.' );
	blocksense_assert( count( $flat ) >= 5, 'Parser should find the sample blocks.' );

	$auditor = new BlockSense_Auditor( $parser );
	$result  = $auditor->audit( blocksense_sample_markup(), 'demo' );
	$rules   = array_map(
		static function ( $issue ) {
			return $issue['rule'];
		},
		$result['issues']
	);

	blocksense_assert( in_array( 'heading-skip', $rules, true ), 'Auditor should flag heading skips.' );
	blocksense_assert( in_array( 'image-empty-alt', $rules, true ), 'Auditor should flag empty image alt text.' );
	blocksense_assert( in_array( 'link-empty-href', $rules, true ), 'Auditor should flag empty links.' );
	blocksense_assert( in_array( 'empty-block', $rules, true ), 'Auditor should flag empty blocks.' );
	blocksense_assert( isset( $result['summary']['score'] ), 'Auditor should return a score.' );
	blocksense_assert( false !== strpos( $result['patchedDocument'], '<!-- wp:' ), 'Patched document should keep block comments.' );
}
