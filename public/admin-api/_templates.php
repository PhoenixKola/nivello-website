<?php
declare(strict_types=1);

if (!defined('NIVELLO_ADMIN')) {
    http_response_code(404);
    exit;
}

/*
 * Reusable libraries kept in their own private document (templates.json, no changes to the CRM store):
 *  - projectTemplates: ordered milestone + task definitions that are COPIED into a project when applied.
 *  - services: Preventivo service catalog; values are COPIED into an editable proposal line.
 * Nothing here is referenced by id from saved projects/proposals, so editing or deleting a template or a
 * service can never change existing records, sent revisions or archived DOCX/PDF files.
 */

const TEMPLATE_LIMIT = 60;
const TEMPLATE_MAX_MILESTONES = 30;
const TEMPLATE_MAX_TASKS = 200;
const SERVICE_LIMIT = 300;
const SERVICE_SEARCH_CAP = 30;
const TEMPLATE_OFFSET_MIN = -365;
const TEMPLATE_OFFSET_MAX = 1095;

/** Starter examples: editable, seeded once per key, no prices, no promised dates. */
const TEMPLATE_BUILTINS = [
    'website' => [
        'name' => 'Website',
        'description' => 'Starter outline for a marketing or brochure website. Edit freely.',
        'milestones' => [
            ['key' => 'm1', 'title' => 'Discovery & content', 'description' => ''],
            ['key' => 'm2', 'title' => 'Design', 'description' => ''],
            ['key' => 'm3', 'title' => 'Build', 'description' => ''],
            ['key' => 'm4', 'title' => 'Review & launch', 'description' => ''],
        ],
        'tasks' => [
            ['title' => 'Kick-off call and brief', 'milestoneKey' => 'm1', 'priority' => 'normal'],
            ['title' => 'Collect content, logo and brand assets', 'milestoneKey' => 'm1', 'priority' => 'normal'],
            ['title' => 'Sitemap and page outline', 'milestoneKey' => 'm1', 'priority' => 'normal'],
            ['title' => 'Homepage design for approval', 'milestoneKey' => 'm2', 'priority' => 'high'],
            ['title' => 'Inner page designs', 'milestoneKey' => 'm2', 'priority' => 'normal'],
            ['title' => 'Build pages', 'milestoneKey' => 'm3', 'priority' => 'normal'],
            ['title' => 'Contact form and analytics', 'milestoneKey' => 'm3', 'priority' => 'normal'],
            ['title' => 'Client review and revisions', 'milestoneKey' => 'm4', 'priority' => 'normal'],
            ['title' => 'Launch and hand-over', 'milestoneKey' => 'm4', 'priority' => 'high'],
        ],
    ],
    'web-app' => [
        'name' => 'Web application',
        'description' => 'Starter outline for a custom web application. Edit freely.',
        'milestones' => [
            ['key' => 'm1', 'title' => 'Scope & architecture', 'description' => ''],
            ['key' => 'm2', 'title' => 'Design', 'description' => ''],
            ['key' => 'm3', 'title' => 'Development', 'description' => ''],
            ['key' => 'm4', 'title' => 'Testing', 'description' => ''],
            ['key' => 'm5', 'title' => 'Release', 'description' => ''],
        ],
        'tasks' => [
            ['title' => 'Requirements and user roles', 'milestoneKey' => 'm1', 'priority' => 'high'],
            ['title' => 'Data model and architecture', 'milestoneKey' => 'm1', 'priority' => 'normal'],
            ['title' => 'Key screens and flows', 'milestoneKey' => 'm2', 'priority' => 'normal'],
            ['title' => 'Authentication and accounts', 'milestoneKey' => 'm3', 'priority' => 'normal'],
            ['title' => 'Core features', 'milestoneKey' => 'm3', 'priority' => 'normal'],
            ['title' => 'Admin and reporting', 'milestoneKey' => 'm3', 'priority' => 'normal'],
            ['title' => 'Test plan and QA pass', 'milestoneKey' => 'm4', 'priority' => 'high'],
            ['title' => 'Deployment and monitoring', 'milestoneKey' => 'm5', 'priority' => 'normal'],
            ['title' => 'Hand-over and documentation', 'milestoneKey' => 'm5', 'priority' => 'normal'],
        ],
    ],
    'ecommerce' => [
        'name' => 'E-commerce',
        'description' => 'Starter outline for an online shop. Edit freely.',
        'milestones' => [
            ['key' => 'm1', 'title' => 'Catalogue & requirements', 'description' => ''],
            ['key' => 'm2', 'title' => 'Design', 'description' => ''],
            ['key' => 'm3', 'title' => 'Shop build', 'description' => ''],
            ['key' => 'm4', 'title' => 'Payments & shipping', 'description' => ''],
            ['key' => 'm5', 'title' => 'Launch', 'description' => ''],
        ],
        'tasks' => [
            ['title' => 'Product catalogue structure', 'milestoneKey' => 'm1', 'priority' => 'normal'],
            ['title' => 'Product data import', 'milestoneKey' => 'm1', 'priority' => 'normal'],
            ['title' => 'Shop design for approval', 'milestoneKey' => 'm2', 'priority' => 'high'],
            ['title' => 'Product, cart and checkout pages', 'milestoneKey' => 'm3', 'priority' => 'normal'],
            ['title' => 'Payment provider setup', 'milestoneKey' => 'm4', 'priority' => 'high'],
            ['title' => 'Shipping and tax settings', 'milestoneKey' => 'm4', 'priority' => 'normal'],
            ['title' => 'Test orders end to end', 'milestoneKey' => 'm5', 'priority' => 'high'],
            ['title' => 'Go live and hand-over', 'milestoneKey' => 'm5', 'priority' => 'normal'],
        ],
    ],
];

function templates_doc(): Store
{
    return Store::document('templates', fn () => ['version' => 1, 'projectTemplates' => [], 'services' => [], 'seeded' => []]);
}

/** Adds each starter example once; examples the user deleted never come back. */
function templates_seed(array &$state): bool
{
    $changed = false;
    foreach (TEMPLATE_BUILTINS as $key => $def) {
        if (in_array($key, $state['seeded'], true)) {
            continue;
        }
        $now = now_iso();
        $state['projectTemplates'][] = [
            'id' => new_id('ptpl'),
            'name' => $def['name'],
            'description' => $def['description'],
            'enabled' => true,
            'builtinKey' => $key,
            'milestones' => array_map(fn ($m) => $m + ['dueOffsetDays' => null], $def['milestones']),
            'tasks' => array_map(fn ($t) => $t + ['description' => '', 'dueOffsetDays' => null], $def['tasks']),
            'createdAt' => $now,
            'updatedAt' => $now,
        ];
        $state['seeded'][] = $key;
        $changed = true;
    }
    return $changed;
}

/** Reads the document, seeding the starter examples on first use. */
function templates_read(): array
{
    $doc = templates_doc();
    $state = $doc->read();
    if (array_diff(array_keys(TEMPLATE_BUILTINS), $state['seeded'])) {
        return $doc->mutate(function (array &$state, bool &$dirty) {
            $dirty = templates_seed($state);
            return $state;
        });
    }
    return $state;
}

function template_find(array $state, string $id): array
{
    foreach ($state['projectTemplates'] as $template) {
        if ($template['id'] === $id) {
            return $template;
        }
    }
    throw new ApiError('NOT_FOUND', 'Template not found.', 404);
}

function v_offset(mixed $value, string $label): ?int
{
    if ($value === null || $value === '') {
        return null;
    }
    if (!is_int($value) && !(is_string($value) && preg_match('/^-?\d{1,4}$/', $value))) {
        throw new ApiError('VALIDATION_ERROR', "$label must be a whole number of days.", 422);
    }
    $n = (int) $value;
    if ($n < TEMPLATE_OFFSET_MIN || $n > TEMPLATE_OFFSET_MAX) {
        throw new ApiError('VALIDATION_ERROR', "$label must be between " . TEMPLATE_OFFSET_MIN . ' and ' . TEMPLATE_OFFSET_MAX . ' days.', 422);
    }
    return $n;
}

/** Validates user input into the stored template shape (ordered lists, local milestone keys). */
function template_clean(array $in): array
{
    $milestonesIn = $in['milestones'] ?? [];
    $tasksIn = $in['tasks'] ?? [];
    if (!is_array($milestonesIn) || !array_is_list($milestonesIn) || count($milestonesIn) > TEMPLATE_MAX_MILESTONES) {
        throw new ApiError('VALIDATION_ERROR', 'Use at most ' . TEMPLATE_MAX_MILESTONES . ' milestones.', 422);
    }
    if (!is_array($tasksIn) || !array_is_list($tasksIn) || count($tasksIn) > TEMPLATE_MAX_TASKS) {
        throw new ApiError('VALIDATION_ERROR', 'Use at most ' . TEMPLATE_MAX_TASKS . ' tasks.', 422);
    }
    $milestones = [];
    $keys = [];
    foreach ($milestonesIn as $i => $m) {
        if (!is_array($m)) {
            throw new ApiError('VALIDATION_ERROR', 'Invalid milestone.', 422);
        }
        $key = isset($m['key']) && is_string($m['key']) && preg_match('/^[A-Za-z0-9_-]{1,24}$/', $m['key']) && !isset($keys[$m['key']]) ? $m['key'] : 'm' . ($i + 1) . substr(bin2hex(random_bytes(2)), 0, 3);
        $keys[$key] = true;
        $milestones[] = [
            'key' => $key,
            'title' => v_string($m['title'] ?? '', 'Milestone title', 160, true),
            'description' => v_string($m['description'] ?? '', 'Milestone description', 2000),
            'dueOffsetDays' => v_offset($m['dueOffsetDays'] ?? null, 'Milestone due offset'),
        ];
    }
    $tasks = [];
    foreach ($tasksIn as $t) {
        if (!is_array($t)) {
            throw new ApiError('VALIDATION_ERROR', 'Invalid task.', 422);
        }
        $milestoneKey = $t['milestoneKey'] ?? null;
        if ($milestoneKey !== null && $milestoneKey !== '') {
            if (!is_string($milestoneKey) || !isset($keys[$milestoneKey])) {
                throw new ApiError('VALIDATION_ERROR', 'A task refers to a milestone that is not in this template.', 422);
            }
        } else {
            $milestoneKey = null;
        }
        $tasks[] = [
            'title' => v_string($t['title'] ?? '', 'Task title', 200, true),
            'description' => v_string($t['description'] ?? '', 'Task instructions', 4000),
            'priority' => v_enum($t['priority'] ?? 'normal', 'Task priority', PROJECT_TASK_PRIORITIES),
            'dueOffsetDays' => v_offset($t['dueOffsetDays'] ?? null, 'Task due offset'),
            'milestoneKey' => $milestoneKey,
        ];
    }
    return ['milestones' => $milestones, 'tasks' => $tasks];
}

function template_summary(array $t): array
{
    return [
        'id' => $t['id'],
        'name' => $t['name'],
        'description' => $t['description'],
        'enabled' => (bool) $t['enabled'],
        'builtin' => ($t['builtinKey'] ?? null) !== null,
        'milestoneCount' => count($t['milestones']),
        'taskCount' => count($t['tasks']),
        'updatedAt' => $t['updatedAt'],
    ];
}

function template_view(array $t): array
{
    return template_summary($t) + ['milestones' => array_values($t['milestones']), 'tasks' => array_values($t['tasks'])];
}

function template_date(?string $base, ?int $offset): ?string
{
    if ($offset === null || $base === null) {
        return null;
    }
    $date = DateTimeImmutable::createFromFormat('!Y-m-d', $base, new DateTimeZone('UTC'));
    return $date ? $date->modify(($offset >= 0 ? '+' : '') . $offset . ' days')->format('Y-m-d') : null;
}

/**
 * Turns a template into fresh milestone/task inputs. IDs are generated by the project creation paths;
 * tasks keep their milestone through the returned `milestoneIndex`. Nothing here aliases template data.
 */
function template_build_work(array $template, ?string $baseDate): array
{
    $milestones = [];
    $indexByKey = [];
    foreach (array_values($template['milestones']) as $i => $m) {
        $indexByKey[$m['key']] = $i;
        $milestones[] = [
            'title' => $m['title'],
            'description' => $m['description'],
            'dueDate' => template_date($baseDate, $m['dueOffsetDays'] ?? null),
        ];
    }
    $tasks = [];
    foreach (array_values($template['tasks']) as $t) {
        $tasks[] = [
            'title' => $t['title'],
            'description' => $t['description'],
            'priority' => $t['priority'],
            'dueDate' => template_date($baseDate, $t['dueOffsetDays'] ?? null),
            'milestoneIndex' => ($t['milestoneKey'] ?? null) !== null ? ($indexByKey[$t['milestoneKey']] ?? null) : null,
        ];
    }
    return ['milestones' => $milestones, 'tasks' => $tasks];
}

// ── Service catalog ─────────────────────────────────────────────────────────

function service_clean(array $in): array
{
    $price = array_key_exists('unitPrice', $in) && $in['unitPrice'] !== null && $in['unitPrice'] !== '' ? v_money($in['unitPrice'], 'Default price') : null;
    $currency = $price !== null ? v_enum($in['currency'] ?? 'EUR', 'Currency', CURRENCIES) : null;
    $quantity = $in['quantity'] ?? 1;
    if ($quantity === null || $quantity === '') {
        $quantity = 1;
    }
    if (!is_numeric($quantity) || (float) $quantity <= 0 || (float) $quantity > 100000) {
        throw new ApiError('VALIDATION_ERROR', 'Default quantity must be a positive number.', 422);
    }
    return [
        'title' => v_string($in['title'] ?? '', 'Service title', 300, true),
        'description' => v_string($in['description'] ?? '', 'Service description', 1600),
        'unit' => v_enum($in['unit'] ?? 'fixed', 'Unit', PROPOSAL_UNITS),
        'quantity' => round((float) $quantity, 2),
        'unitPrice' => $price,
        'currency' => $currency,
        'category' => v_string($in['category'] ?? '', 'Category', 60),
    ];
}

function service_view(array $s): array
{
    return [
        'id' => $s['id'],
        'title' => $s['title'],
        'description' => $s['description'],
        'unit' => $s['unit'],
        'quantity' => $s['quantity'],
        'unitPrice' => $s['unitPrice'],
        'currency' => $s['currency'],
        'category' => $s['category'],
        'enabled' => (bool) $s['enabled'],
        'updatedAt' => $s['updatedAt'],
    ];
}
