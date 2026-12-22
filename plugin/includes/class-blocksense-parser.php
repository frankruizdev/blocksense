<?php
/**
 * Deterministic Gutenberg block parser.
 *
 * @package BlockSense
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Parses serialized Gutenberg block markup into a nested block tree.
 */
class BlockSense_Parser {

	/**
	 * Parse markup into root blocks.
	 *
	 * @param string $markup Block markup.
	 * @return array<int, array<string, mixed>>
	 */
	public function parse( $markup ) {
		$roots  = array();
		$stack  = array();
		$cursor = 0;
		$index  = 0;
		$length = strlen( $markup );

		while ( $cursor < $length ) {
			$comment_start = strpos( $markup, '<!--', $cursor );
			if ( false === $comment_start ) {
				break;
			}

			$comment = $this->read_comment( $markup, $comment_start );
			if ( null === $comment ) {
				$cursor = $comment_start + 4;
				continue;
			}

			if ( ! empty( $comment['closing'] ) ) {
				if ( ! empty( $stack ) ) {
					$current = &$stack[ count( $stack ) - 1 ];
					if ( $current['name'] === $comment['name'] ) {
						$current['innerHTML']      = substr( $markup, $current['end'], $comment['start'] - $current['end'] );
						$current['originalMarkup'] = substr( $markup, $current['start'], $comment['end'] - $current['start'] );
						$current['end']            = $comment['end'];
						$finished                  = $current;
						unset( $current );
						array_pop( $stack );
						$this->attach( $roots, $stack, $finished );
					} else {
						unset( $current );
					}
				}
				$cursor = $comment['end'];
				continue;
			}

			$block = array(
				'name'           => $comment['name'],
				'attrs'          => $comment['attrs'],
				'innerHTML'      => '',
				'innerBlocks'    => array(),
				'originalMarkup' => substr( $markup, $comment['start'], $comment['end'] - $comment['start'] ),
				'start'          => $comment['start'],
				'end'            => $comment['end'],
				'depth'          => count( $stack ),
				'index'          => $index,
				'selfClosing'    => $comment['selfClosing'],
			);
			++$index;

			if ( $comment['selfClosing'] ) {
				$this->attach( $roots, $stack, $block );
			} else {
				$stack[] = $block;
			}
			$cursor = $comment['end'];
		}

		while ( ! empty( $stack ) ) {
			$open                   = array_pop( $stack );
			$open['innerHTML']      = substr( $markup, $open['end'] );
			$open['originalMarkup'] = substr( $markup, $open['start'] );
			$this->attach( $roots, $stack, $open );
		}

		return $roots;
	}

	/**
	 * Flatten a nested block tree in document order.
	 *
	 * @param array<int, array<string, mixed>> $blocks Root blocks.
	 * @return array<int, array<string, mixed>>
	 */
	public function flatten( $blocks ) {
		$flat = array();
		foreach ( $blocks as $block ) {
			$flat[] = $block;
			if ( ! empty( $block['innerBlocks'] ) ) {
				$flat = array_merge( $flat, $this->flatten( $block['innerBlocks'] ) );
			}
		}
		return $flat;
	}

	/**
	 * Attach a completed block to the current parent or root list.
	 *
	 * @param array<int, array<string, mixed>> $roots Root blocks.
	 * @param array<int, array<string, mixed>> $stack Open block stack.
	 * @param array<string, mixed>             $block Completed block.
	 */
	private function attach( &$roots, &$stack, $block ) {
		if ( empty( $stack ) ) {
			$roots[] = $block;
			return;
		}
		$stack[ count( $stack ) - 1 ]['innerBlocks'][] = $block;
	}

	/**
	 * Read a Gutenberg comment at the given offset.
	 *
	 * @param string $markup Full markup.
	 * @param int    $start  Comment start offset.
	 * @return array<string, mixed>|null
	 */
	private function read_comment( $markup, $start ) {
		$i      = $this->skip_whitespace( $markup, $start + 4 );
		$length = strlen( $markup );
		$close  = false;

		if ( $i < $length && '/' === $markup[ $i ] ) {
			$close = true;
			$i     = $this->skip_whitespace( $markup, $i + 1 );
		}

		if ( 'wp:' !== substr( $markup, $i, 3 ) ) {
			return null;
		}
		$i += 3;

		if ( ! preg_match( '/\G([a-z0-9-]+(?:\/[a-z0-9-]+)?)/', $markup, $match, 0, $i ) ) {
			return null;
		}
		$raw_name = $match[1];
		$name     = false === strpos( $raw_name, '/' ) ? 'core/' . $raw_name : $raw_name;
		$i       += strlen( $raw_name );
		$i        = $this->skip_whitespace( $markup, $i );

		if ( $close ) {
			if ( '-->' !== substr( $markup, $i, 3 ) ) {
				return null;
			}
			return array(
				'closing' => true,
				'name'    => $name,
				'start'   => $start,
				'end'     => $i + 3,
			);
		}

		$attrs = array();
		if ( $i < $length && '{' === $markup[ $i ] ) {
			$json = $this->read_json_object( $markup, $i );
			if ( null === $json ) {
				return null;
			}
			$attrs = $json['value'];
			$i     = $this->skip_whitespace( $markup, $json['end'] );
		}

		$self_closing = false;
		if ( $i < $length && '/' === $markup[ $i ] ) {
			$self_closing = true;
			$i            = $this->skip_whitespace( $markup, $i + 1 );
		}

		if ( '-->' !== substr( $markup, $i, 3 ) ) {
			return null;
		}

		return array(
			'name'        => $name,
			'attrs'       => $attrs,
			'selfClosing' => $self_closing,
			'start'       => $start,
			'end'         => $i + 3,
		);
	}

	/**
	 * Read a JSON object with brace matching.
	 *
	 * @param string $markup Full markup.
	 * @param int    $start  Object start offset.
	 * @return array{value: array<string, mixed>, end: int}|null
	 */
	private function read_json_object( $markup, $start ) {
		$depth     = 0;
		$in_string = false;
		$escaped   = false;
		$length    = strlen( $markup );

		for ( $i = $start; $i < $length; $i++ ) {
			$char = $markup[ $i ];
			if ( $in_string ) {
				if ( $escaped ) {
					$escaped = false;
				} elseif ( '\\' === $char ) {
					$escaped = true;
				} elseif ( '"' === $char ) {
					$in_string = false;
				}
				continue;
			}
			if ( '"' === $char ) {
				$in_string = true;
				continue;
			}
			if ( '{' === $char ) {
				++$depth;
			} elseif ( '}' === $char ) {
				--$depth;
				if ( 0 === $depth ) {
					$raw     = substr( $markup, $start, $i - $start + 1 );
					$decoded = json_decode( $raw, true );
					return array(
						'value' => is_array( $decoded ) ? $decoded : array(),
						'end'   => $i + 1,
					);
				}
			}
		}

		return null;
	}

	/**
	 * Skip whitespace characters.
	 *
	 * @param string $markup Full markup.
	 * @param int    $index  Current offset.
	 * @return int
	 */
	private function skip_whitespace( $markup, $index ) {
		$length = strlen( $markup );
		while ( $index < $length && ctype_space( $markup[ $index ] ) ) {
			++$index;
		}
		return $index;
	}
}
