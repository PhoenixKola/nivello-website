<?php
declare(strict_types=1);

define('NIVELLO_ADMIN', true);
require __DIR__ . '/_bootstrap.php';
require __DIR__ . '/_ops.php';
require __DIR__ . '/_templates.php';

function templates_payload(array $state): array
{
    $categories = array_values(array_unique(array_filter(array_map(fn ($s) => $s['category'], $state['services']))));
    sort($categories, SORT_NATURAL | SORT_FLAG_CASE);
    return [
        'templates' => array_map('template_summary', $state['projectTemplates']),
        'services' => array_map('service_view', $state['services']),
        'categories' => $categories,
    ];
}

function templates_base_date(?string $explicit, ?array $project): string
{
    return $explicit ?? ($project['startDate'] ?? null) ?? gmdate('Y-m-d');
}

api_run([
    'GET list' => fn () => templates_payload(templates_read()),
    'GET get' => function () {
        $state = templates_read();
        return ['template' => template_view(template_find($state, v_id($_GET['id'] ?? '', 'ptpl', 'Template id')))];
    },
    'POST create' => function () {
        $body = json_body();
        $in = is_array($body['template'] ?? null) ? $body['template'] : [];
        $name = v_string($in['name'] ?? '', 'Template name', 80, true);
        $description = v_string($in['description'] ?? '', 'Description', 500);
        $work = template_clean($in);
        return templates_doc()->mutate(function (array &$state) use ($name, $description, $work) {
            templates_seed($state);
            if (count($state['projectTemplates']) >= TEMPLATE_LIMIT) {
                throw new ApiError('VALIDATION_ERROR', 'Template limit reached (' . TEMPLATE_LIMIT . ').', 422);
            }
            $now = now_iso();
            $template = ['id' => new_id('ptpl'), 'name' => $name, 'description' => $description, 'enabled' => true, 'builtinKey' => null] + $work + ['createdAt' => $now, 'updatedAt' => $now];
            $state['projectTemplates'][] = $template;
            return ['template' => template_view($template)] + templates_payload($state);
        });
    },
    'POST update' => function () {
        $body = json_body();
        $id = v_id($body['id'] ?? '', 'ptpl', 'Template id');
        $in = is_array($body['template'] ?? null) ? $body['template'] : [];
        $name = array_key_exists('name', $in) ? v_string($in['name'], 'Template name', 80, true) : null;
        $description = array_key_exists('description', $in) ? v_string($in['description'], 'Description', 500) : null;
        $enabled = array_key_exists('enabled', $in) ? v_bool($in['enabled']) : null;
        $work = array_key_exists('milestones', $in) || array_key_exists('tasks', $in) ? template_clean($in) : null;
        return templates_doc()->mutate(function (array &$state) use ($id, $name, $description, $enabled, $work) {
            templates_seed($state);
            foreach ($state['projectTemplates'] as $i => $template) {
                if ($template['id'] !== $id) {
                    continue;
                }
                if ($name !== null) $template['name'] = $name;
                if ($description !== null) $template['description'] = $description;
                if ($enabled !== null) $template['enabled'] = $enabled;
                if ($work !== null) {
                    $template['milestones'] = $work['milestones'];
                    $template['tasks'] = $work['tasks'];
                }
                $template['updatedAt'] = now_iso();
                $state['projectTemplates'][$i] = $template;
                return ['template' => template_view($template)] + templates_payload($state);
            }
            throw new ApiError('NOT_FOUND', 'Template not found.', 404);
        });
    },
    'POST duplicate' => function () {
        $id = v_id(json_body()['id'] ?? '', 'ptpl', 'Template id');
        return templates_doc()->mutate(function (array &$state) use ($id) {
            templates_seed($state);
            if (count($state['projectTemplates']) >= TEMPLATE_LIMIT) {
                throw new ApiError('VALIDATION_ERROR', 'Template limit reached (' . TEMPLATE_LIMIT . ').', 422);
            }
            // Deep copy through JSON so the copy shares nothing with the source.
            $copy = json_decode(json_encode(template_find($state, $id)), true);
            $now = now_iso();
            $copy['id'] = new_id('ptpl');
            $copy['name'] = mb_substr($copy['name'], 0, 70) . ' (copy)';
            $copy['builtinKey'] = null;
            $copy['createdAt'] = $copy['updatedAt'] = $now;
            $state['projectTemplates'][] = $copy;
            return ['template' => template_view($copy)] + templates_payload($state);
        });
    },
    'POST delete' => function () {
        $id = v_id(json_body()['id'] ?? '', 'ptpl', 'Template id');
        return templates_doc()->mutate(function (array &$state) use ($id) {
            templates_seed($state);
            template_find($state, $id);
            $state['projectTemplates'] = array_values(array_filter($state['projectTemplates'], fn ($t) => $t['id'] !== $id));
            return templates_payload($state);
        });
    },
    // What applying would add, plus whether this template already ran on the project. Read-only.
    'GET preview' => function () {
        $id = v_id($_GET['id'] ?? '', 'ptpl', 'Template id');
        $template = template_find(templates_read(), $id);
        $projectId = isset($_GET['projectId']) && $_GET['projectId'] !== '' ? v_id($_GET['projectId'], 'prj', 'Project id') : null;
        $explicit = v_date($_GET['baseDate'] ?? null, 'Base date');
        $project = null;
        $already = [];
        if ($projectId !== null) {
            $state = Store::instance()->read();
            $project = $state['projects'][ops_index($state, 'projects', $projectId, 'Project')];
            $already = array_values(array_filter($project['appliedTemplates'] ?? [], fn ($run) => ($run['templateId'] ?? null) === $id));
        }
        $base = templates_base_date($explicit, $project);
        $work = template_build_work($template, $base);
        return [
            'template' => template_summary($template),
            'baseDate' => $base,
            'milestones' => $work['milestones'],
            'tasks' => array_map(fn ($t) => $t + ['milestoneTitle' => $t['milestoneIndex'] !== null ? $work['milestones'][$t['milestoneIndex']]['title'] : null], $work['tasks']),
            'existing' => $project ? ['milestones' => count($project['milestones'] ?? []), 'tasks' => count($project['tasks'] ?? [])] : null,
            'alreadyApplied' => $already,
        ];
    },
    // Service catalog. `services` is the picker's search endpoint (enabled items only, capped).
    'GET services' => function () {
        $state = templates_read();
        $q = mb_strtolower(mb_substr(trim((string) ($_GET['q'] ?? '')), 0, 80));
        $category = mb_substr(trim((string) ($_GET['category'] ?? '')), 0, 60);
        $all = ($_GET['all'] ?? '') === '1';
        $out = [];
        foreach ($state['services'] as $service) {
            if (!$all && !$service['enabled']) continue;
            if ($category !== '' && $service['category'] !== $category) continue;
            if ($q !== '' && !str_contains(mb_strtolower($service['title'] . ' ' . $service['description'] . ' ' . $service['category']), $q)) continue;
            $out[] = service_view($service);
            if (count($out) >= SERVICE_SEARCH_CAP && !$all) break;
        }
        return ['services' => $out];
    },
    'POST service-create' => function () {
        $body = json_body();
        $clean = service_clean(is_array($body['service'] ?? null) ? $body['service'] : []);
        return templates_doc()->mutate(function (array &$state) use ($clean) {
            if (count($state['services']) >= SERVICE_LIMIT) {
                throw new ApiError('VALIDATION_ERROR', 'Service limit reached (' . SERVICE_LIMIT . ').', 422);
            }
            $now = now_iso();
            $service = ['id' => new_id('svc'), 'enabled' => true] + $clean + ['createdAt' => $now, 'updatedAt' => $now];
            $state['services'][] = $service;
            return ['service' => service_view($service)] + templates_payload($state);
        });
    },
    'POST service-update' => function () {
        $body = json_body();
        $id = v_id($body['id'] ?? '', 'svc', 'Service id');
        $in = is_array($body['service'] ?? null) ? $body['service'] : [];
        return templates_doc()->mutate(function (array &$state) use ($id, $in) {
            foreach ($state['services'] as $i => $service) {
                if ($service['id'] !== $id) {
                    continue;
                }
                $enabledOnly = array_keys($in) === ['enabled'];
                // Stored prices are cents; the validator takes decimals, so convert the fallback values.
                $base = $service;
                $base['unitPrice'] = $service['unitPrice'] !== null ? $service['unitPrice'] / 100 : null;
                $merged = $enabledOnly ? $service : array_replace($service, service_clean($in + $base));
                if (array_key_exists('enabled', $in)) {
                    $merged['enabled'] = v_bool($in['enabled']);
                }
                $merged['updatedAt'] = now_iso();
                $state['services'][$i] = $merged;
                return ['service' => service_view($merged)] + templates_payload($state);
            }
            throw new ApiError('NOT_FOUND', 'Service not found.', 404);
        });
    },
    'POST service-delete' => function () {
        $id = v_id(json_body()['id'] ?? '', 'svc', 'Service id');
        return templates_doc()->mutate(function (array &$state) use ($id) {
            if (!in_array($id, array_column($state['services'], 'id'), true)) {
                throw new ApiError('NOT_FOUND', 'Service not found.', 404);
            }
            $state['services'] = array_values(array_filter($state['services'], fn ($s) => $s['id'] !== $id));
            return templates_payload($state);
        });
    },
]);
