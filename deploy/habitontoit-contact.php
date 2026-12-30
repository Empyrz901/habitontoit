<?php
/**
 * Plugin Name: Habitontoit – Page de contact
 * Description: Présente la page contact allégée avec le formulaire Kadence existant.
 * Version: 1.0
 * Requires at least: 6.2
 */

defined('ABSPATH') || exit;

// Si Kadence ou le modèle est indisponible, laisser WordPress servir sa page normale.
add_action('template_redirect', static function () {
    if (!is_page('contact') || is_preview() || is_feed() || is_embed() ||
        post_password_required() || !in_array($_SERVER['REQUEST_METHOD'], ['GET', 'HEAD'], true)) {
        return;
    }

    $path = dirname(untrailingslashit(ABSPATH)) . '/.habitontoit/contact.html';
    if (!is_readable($path) || !class_exists('WP_HTML_Tag_Processor')) {
        return;
    }
    $template = file_get_contents($path);
    if (!$template || strpos($template, '<!-- kadence -->') === false) {
        return;
    }

    // Utiliser les identifiants et le jeton produits par le bloc actif, sans les figer dans Git.
    if (!did_action('wp_enqueue_scripts')) {
        wp_enqueue_scripts();
    }
    $html = do_blocks(get_post_field('post_content', get_queried_object_id(), 'raw'));
    $fields = new WP_HTML_Tag_Processor($html);
    if (!$fields->next_tag(['tag_name' => 'FORM', 'class_name' => 'kb-form'])) {
        return;
    }
    $hidden = [];
    $names = [];
    while ($fields->next_tag(['tag_closers' => 'visit'])) {
        $tag = $fields->get_tag();
        if ($tag === 'FORM' && $fields->is_tag_closer()) {
            break;
        }
        if ($fields->is_tag_closer() || !in_array($tag, ['INPUT', 'TEXTAREA'], true)) {
            continue;
        }
        $names[] = $fields->get_attribute('name');
        if ($fields->get_attribute('type') === 'hidden') {
            $hidden[$fields->get_attribute('name')] = $fields->get_attribute('value');
        }
    }
    $settings = wp_scripts()->get_data('kadence-blocks-form', 'data');
    if (array_diff(['kb_field_0', 'kb_field_1', 'kb_field_2', '_kb_verify_email'], $names)
        || count($names) !== 7 || empty($hidden['_kb_form_id']) || (int) ($hidden['_kb_form_post_id'] ?? 0) !== get_queried_object_id()
        || ($hidden['action'] ?? '') !== 'kb_process_ajax_submit'
        || !preg_match('/var kadence_blocks_form_params\s*=\s*({[^\n]+});/', (string) $settings, $match)) {
        return;
    }
    $config = json_decode($match[1], true);
    if (empty($config['nonce'])) {
        return;
    }

    $inputs = '';
    foreach (['_kb_form_id', '_kb_form_post_id', 'action'] as $name) {
        $inputs .= sprintf('<input type="hidden" name="%s" value="%s">', $name, esc_attr($hidden[$name]));
    }
    $inputs .= '<input type="hidden" name="_kb_form_verify" value="' . esc_attr($config['nonce']) . '">';
    nocache_headers();
    echo str_replace(
        ['<!-- kadence -->', 'content="noindex,follow"', 'action="https://www.habitontoit.fr/contact/"'],
        [$inputs, 'content="max-image-preview:large"', 'action="' . esc_url(admin_url('admin-ajax.php')) . '"'],
        $template
    );
    exit;
}, 20);
