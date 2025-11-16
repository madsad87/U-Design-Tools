<?php
/**
 * Plugin Name: Unite Design Tools
 * Description: Enhances Unite Theme settings export/import with validation, diffs, and safer UX.
 * Version: 0.1.0
 * Author: madsad87
 * License: GPL-2.0-or-later
 */

if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

define( 'UDT_VERSION', '0.1.0' );
define( 'UDT_PATH', plugin_dir_path( __FILE__ ) );
define( 'UDT_URL', plugin_dir_url( __FILE__ ) );

require_once UDT_PATH . 'includes/class-udt-admin-page.php';
require_once UDT_PATH . 'includes/class-udt-settings-controller.php';
require_once UDT_PATH . 'includes/class-udt-settings-diff.php';

add_action(
    'plugins_loaded',
    static function () {
        \UniteDesignTools\UDT_Settings_Controller::register();
        \UniteDesignTools\UDT_Admin_Page::register();
    }
);
