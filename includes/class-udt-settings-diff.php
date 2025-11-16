<?php

namespace UniteDesignTools;

/**
 * Simple diff utility between current and incoming settings.
 */
class UDT_Settings_Diff {
    /**
     * Build a diff list of changed keys.
     *
     * @param array $current Current theme settings.
     * @param array $incoming Incoming settings.
     * @return array
     */
    public static function diff( array $current, array $incoming ): array {
        $changes = [];
        self::walk_diff( $current, $incoming, '', $changes );

        return $changes;
    }

    /**
     * Recursive walker to collect differences.
     *
     * @param array|scalar $current Current value.
     * @param array|scalar $incoming Incoming value.
     * @param string       $path Dot-notated path.
     * @param array        $changes Changes accumulator.
     */
    private static function walk_diff( $current, $incoming, string $path, array &$changes ): void {
        if ( is_array( $incoming ) ) {
            foreach ( $incoming as $key => $value ) {
                $child_path = '' === $path ? (string) $key : $path . '.' . $key;
                $cur_value  = is_array( $current ) && array_key_exists( $key, $current ) ? $current[ $key ] : null;
                self::walk_diff( $cur_value, $value, $child_path, $changes );
            }
            return;
        }

        if ( $incoming !== $current ) {
            $changes[] = [
                'path' => $path,
                'from' => $current,
                'to'   => $incoming,
            ];
        }
    }
}
