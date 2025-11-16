<?php

namespace UniteDesignTools;

/**
 * REST controller for design tools.
 */
class UDT_Settings_Controller {
    /**
     * Namespace for plugin routes.
     *
     * @var string
     */
    private $namespace = 'unite-design-tools/v1';

    /**
     * Register hooks.
     */
    public static function register(): void {
        $self = new self();
        add_action( 'rest_api_init', [ $self, 'register_routes' ] );
    }

    /**
     * Register REST routes.
     */
    public function register_routes(): void {
        register_rest_route(
            $this->namespace,
            '/export',
            [
                'methods'             => \WP_REST_Server::READABLE,
                'callback'            => [ $this, 'handle_export' ],
                'permission_callback' => [ $this, 'check_permissions' ],
            ]
        );

        register_rest_route(
            $this->namespace,
            '/validate',
            [
                'methods'             => \WP_REST_Server::CREATABLE,
                'callback'            => [ $this, 'handle_validate' ],
                'permission_callback' => [ $this, 'check_permissions' ],
                'args'                => [
                    'settings' => [
                        'type'     => 'object',
                        'required' => true,
                    ],
                ],
            ]
        );

        register_rest_route(
            $this->namespace,
            '/apply',
            [
                'methods'             => \WP_REST_Server::CREATABLE,
                'callback'            => [ $this, 'handle_apply' ],
                'permission_callback' => [ $this, 'check_permissions' ],
                'args'                => [
                    'settings' => [
                        'type'     => 'object',
                        'required' => true,
                    ],
                ],
            ]
        );
    }

    /**
     * Verify nonce and capability.
     */
    public function check_permissions( \WP_REST_Request $request ): bool|\WP_Error {
        if ( ! current_user_can( 'manage_options' ) ) {
            return new \WP_Error( 'udt_forbidden', __( 'You are not allowed to manage design tools.', 'unite-design-tools' ), [ 'status' => 403 ] );
        }

        $nonce = $request->get_header( 'X-WP-Nonce' );
        if ( ! $nonce || ! wp_verify_nonce( $nonce, 'wp_rest' ) ) {
            return new \WP_Error( 'udt_bad_nonce', __( 'Invalid or missing nonce.', 'unite-design-tools' ), [ 'status' => 403 ] );
        }

        return true;
    }

    /**
     * Use the theme exporter.
     */
    public function handle_export(): \WP_REST_Response|\WP_Error {
        $settings = $this->get_theme_settings();
        if ( is_wp_error( $settings ) ) {
            return $settings;
        }

        return rest_ensure_response(
            [
                'settings' => $settings,
            ]
        );
    }

    /**
     * Validate incoming settings and show diff only.
     */
    public function handle_validate( \WP_REST_Request $request ): \WP_REST_Response|\WP_Error {
        $incoming = $this->sanitize_settings_param( $request->get_param( 'settings' ) );
        if ( is_wp_error( $incoming ) ) {
            return $incoming;
        }

        $current = $this->get_theme_settings();
        if ( is_wp_error( $current ) ) {
            return $current;
        }

        $diff = UDT_Settings_Diff::diff( $current, $incoming );

        return rest_ensure_response(
            [
                'status' => 'validated',
                'diff'   => $diff,
            ]
        );
    }

    /**
     * Apply incoming settings through theme importer.
     */
    public function handle_apply( \WP_REST_Request $request ): \WP_REST_Response|\WP_Error {
        $incoming = $this->sanitize_settings_param( $request->get_param( 'settings' ) );
        if ( is_wp_error( $incoming ) ) {
            return $incoming;
        }

        $current = $this->get_theme_settings();
        if ( is_wp_error( $current ) ) {
            return $current;
        }

        $import_result = $this->import_theme_settings( $incoming );
        if ( is_wp_error( $import_result ) ) {
            return $import_result;
        }

        $diff = UDT_Settings_Diff::diff( $current, $incoming );

        return rest_ensure_response(
            [
                'status' => 'applied',
                'diff'   => $diff,
            ]
        );
    }

    /**
     * Get theme settings array through exporter.
     */
    private function get_theme_settings(): array|\WP_Error {
        $this->maybe_load_theme_settings_class();
        if ( ! class_exists( 'Unite_Theme_Settings' ) ) {
            return new \WP_Error( 'udt_missing_theme', __( 'Unite Theme settings class not available.', 'unite-design-tools' ), [ 'status' => 500 ] );
        }

        $settings = new \Unite_Theme_Settings();
        $json     = $settings->export_settings();
        $data     = json_decode( $json, true );

        if ( null === $data || ! isset( $data['settings'] ) || ! is_array( $data['settings'] ) ) {
            return new \WP_Error( 'udt_export_failed', __( 'Failed to read theme settings.', 'unite-design-tools' ), [ 'status' => 500 ] );
        }

        return $data['settings'];
    }

    /**
     * Import settings using the theme importer.
     */
    private function import_theme_settings( array $settings ): bool|\WP_Error {
        $this->maybe_load_theme_settings_class();
        if ( ! class_exists( 'Unite_Theme_Settings' ) ) {
            return new \WP_Error( 'udt_missing_theme', __( 'Unite Theme settings class not available.', 'unite-design-tools' ), [ 'status' => 500 ] );
        }

        $settings_json = wp_json_encode(
            [
                'version'  => '1.0.0',
                'settings' => $settings,
            ]
        );

        $instance = new \Unite_Theme_Settings();
        $result   = $instance->import_settings( $settings_json );

        if ( is_wp_error( $result ) ) {
            return $result;
        }

        return true;
    }

    /**
     * Sanitize incoming settings array.
     */
    private function sanitize_settings_param( $param ): array|\WP_Error {
        if ( ! is_array( $param ) ) {
            return new \WP_Error( 'udt_invalid_settings', __( 'Settings payload must be an object.', 'unite-design-tools' ), [ 'status' => 400 ] );
        }

        $sanitized = $this->deep_sanitize( $param );

        return $sanitized;
    }

    /**
     * Shallow sanitize recursively to strip tags and unsafe types.
     *
     * @param mixed $value Raw value.
     * @return mixed
     */
    private function deep_sanitize( $value ) {
        if ( is_array( $value ) ) {
            $clean = [];
            foreach ( $value as $key => $child ) {
                $clean_key        = sanitize_key( (string) $key );
                $clean[ $clean_key ] = $this->deep_sanitize( $child );
            }
            return $clean;
        }

        if ( is_scalar( $value ) || null === $value ) {
            return is_string( $value ) ? wp_kses_post( $value ) : $value;
        }

        return '';
    }

    /**
     * Ensure theme settings class is loaded.
     */
    private function maybe_load_theme_settings_class(): void {
        if ( class_exists( 'Unite_Theme_Settings' ) ) {
            return;
        }

        $theme_settings_path = get_template_directory() . '/inc/admin/class-unite-theme-settings.php';
        if ( file_exists( $theme_settings_path ) ) {
            require_once $theme_settings_path;
        }
    }
}
