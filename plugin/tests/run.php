<?php
/**
 * Standalone plugin test runner.
 *
 * @package BlockSense
 */

require_once __DIR__ . '/bootstrap.php';
require_once __DIR__ . '/test-auditor.php';
require_once __DIR__ . '/test-patcher.php';
require_once __DIR__ . '/test-settings.php';
require_once __DIR__ . '/test-rest.php';
require_once __DIR__ . '/test-live-limit.php';

$tests = array(
	'auditor'    => 'blocksense_test_auditor',
	'patcher'    => 'blocksense_test_patcher',
	'settings'   => 'blocksense_test_settings',
	'rest'       => 'blocksense_test_rest',
	'live-limit' => 'blocksense_test_live_limit',
);

$failed = 0;
foreach ( $tests as $name => $callback ) {
	try {
		$callback();
		echo "PASS {$name}\n";
	} catch ( Throwable $error ) {
		++$failed;
		echo "FAIL {$name}: " . $error->getMessage() . "\n";
	}
}

if ( $failed > 0 ) {
	fwrite( STDERR, "{$failed} test(s) failed.\n" );
	exit( 1 );
}

echo "All plugin tests passed.\n";
