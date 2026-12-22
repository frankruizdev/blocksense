<?php
/**
 * Transient-based live AI rate limits.
 *
 * @package BlockSense
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Caps live-ai REST calls per user and site-wide.
 */
class BlockSense_Live_Limit {

	const USER_HOURLY_LIMIT = 10;
	const SITE_DAILY_LIMIT  = 100;

	/**
	 * Check and increment live-ai counters before an upstream call.
	 *
	 * @return true|WP_Error
	 */
	public function reserve() {
		$user_id    = (int) get_current_user_id();
		$hour_key   = 'blocksense_live_user_' . $user_id . '_' . gmdate( 'YmdH' );
		$day_key    = 'blocksense_live_site_' . gmdate( 'Ymd' );
		$user_count = (int) get_transient( $hour_key );
		$site_count = (int) get_transient( $day_key );

		if ( $user_count >= self::USER_HOURLY_LIMIT ) {
			return new WP_Error(
				'blocksense_user_rate_limited',
				'Live AI limit reached for this hour.',
				array(
					'status'            => 429,
					'retryAfterSeconds' => $this->seconds_until_next_hour(),
				)
			);
		}

		if ( $site_count >= self::SITE_DAILY_LIMIT ) {
			return new WP_Error(
				'blocksense_site_rate_limited',
				'Live AI daily limit reached for this site.',
				array(
					'status'            => 429,
					'retryAfterSeconds' => $this->seconds_until_next_day(),
				)
			);
		}

		set_transient( $hour_key, $user_count + 1, HOUR_IN_SECONDS );
		set_transient( $day_key, $site_count + 1, DAY_IN_SECONDS );

		return true;
	}

	/**
	 * Seconds remaining until the next UTC hour.
	 *
	 * @return int
	 */
	private function seconds_until_next_hour() {
		return max( 1, 3600 - ( (int) gmdate( 'i' ) * 60 + (int) gmdate( 's' ) ) );
	}

	/**
	 * Seconds remaining until the next UTC day.
	 *
	 * @return int
	 */
	private function seconds_until_next_day() {
		$now      = time();
		$next_day = strtotime( 'tomorrow', $now );
		return max( 1, $next_day - $now );
	}
}
