<?php

namespace UniteDesignTools;

/**
 * Admin page and assets.
 */
class UDT_Admin_Page {
    public static function register(): void {
        add_action( 'admin_menu', [ __CLASS__, 'register_menu' ] );
        add_action( 'admin_enqueue_scripts', [ __CLASS__, 'enqueue_assets' ] );
    }

    public static function register_menu(): void {
        add_menu_page(
            __( 'Unite Design Tools', 'unite-design-tools' ),
            __( 'Design Tools', 'unite-design-tools' ),
            'manage_options',
            'unite-design-tools',
            [ __CLASS__, 'render' ],
            'dashicons-admin-customizer',
            65
        );
    }

    public static function enqueue_assets( string $hook ): void {
        if ( 'toplevel_page_unite-design-tools' !== $hook ) {
            return;
        }

        // Needed for media uploader (logo picker).
        wp_enqueue_media();

        wp_enqueue_style(
            'unite-design-tools',
            UDT_URL . 'assets/admin.css',
            [],
            UDT_VERSION
        );

        wp_enqueue_script(
            'unite-design-tools-palettes',
            UDT_URL . 'assets/palette-presets.js',
            [],
            UDT_VERSION,
            true
        );

        wp_enqueue_script(
            'unite-design-tools',
            UDT_URL . 'assets/admin.js',
            [ 'wp-element', 'wp-components', 'wp-api-fetch', 'wp-i18n' ],
            UDT_VERSION,
            true
        );

        wp_localize_script(
            'unite-design-tools',
            'udtSettings',
            [
                'nonce'          => wp_create_nonce( 'wp_rest' ),
                'restUrl'        => esc_url_raw( rest_url( 'unite-design-tools/v1' ) ),
                'themeRestUrl'   => esc_url_raw( rest_url( 'unite-theme/v1' ) ),
                'strings'        => [
                    'importFailed' => __( 'Import failed. Please fix the errors and try again.', 'unite-design-tools' ),
                ],
            ]
        );
    }

    public static function render(): void {
        if ( ! current_user_can( 'manage_options' ) ) {
            wp_die( esc_html__( 'You do not have permission to access this page.', 'unite-design-tools' ) );
        }

        echo '<div class="wrap"><h1>' . esc_html__( 'Unite Design Tools', 'unite-design-tools' ) . '</h1><div id="udt-app"></div></div>';
    }
}
