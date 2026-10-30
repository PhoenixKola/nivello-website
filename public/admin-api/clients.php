<?php
declare(strict_types=1);

define('NIVELLO_ADMIN', true);
require __DIR__ . '/_bootstrap.php';
require __DIR__ . '/_clients.php';
require __DIR__ . '/_finance.php';

function client_index(array $state, string $id): int
{
    return ops_index($state, 'clients', $id, 'Client');
}

function client_detail(array $state, string $id): array
{
    $client = normalize_client($state['clients'][client_index($state, $id)]);
    $related = client_related($state, $id);
    return [
        'client' => $client,
        'related' => $related,
        'finance' => client_finance($state, $id),
        'timeline' => client_timeline($state, $id, $related),
        'suggestions' => client_suggestions($state, $client),
    ];
}

function v_link_entity(mixed $value): string
{
    if (!is_string($value) || !isset(CLIENT_LINK_ENTITIES[$value])) {
        throw new ApiError('VALIDATION_ERROR', 'Unknown record type.', 422);
    }
    return $value;
}

/** Sets or clears the clientId of one record. Only the link changes: snapshots and fiscal content are untouched. */
function set_record_client(array &$state, string $entity, string $id, ?string $clientId): array
{
    [$collection, $prefix, $label] = CLIENT_LINK_ENTITIES[$entity];
    $id = v_id($id, $prefix, $label . ' id');
    $i = ops_index($state, $collection, $id, $label);
    $previous = record_client_id($state[$collection][$i]);
    if ($previous === $clientId) {
        return ['changed' => false, 'label' => client_record_label($entity, $state[$collection][$i])];
    }
    if ($clientId === null) {
        unset($state[$collection][$i]['clientId']);
    } else {
        $state[$collection][$i]['clientId'] = $clientId;
    }
    $label = client_record_label($entity, $state[$collection][$i]);
    foreach (array_filter([$clientId, $previous]) as $cid) {
        add_ops_activity($state, 'client', $cid, $cid === $clientId ? 'linked' : 'unlinked', ($cid === $clientId ? 'Linked ' : 'Unlinked ') . CLIENT_LINK_ENTITIES[$entity][2] . ': ' . $label, ['entity' => $entity, 'recordId' => $id]);
    }
    return ['changed' => true, 'label' => $label];
}

api_run([
    'GET list' => function () {
        $state = Store::instance()->read();
        $q = mb_strtolower(mb_substr(trim((string) ($_GET['q'] ?? '')), 0, 80));
        $size = max(1, min(50, (int) ($_GET['pageSize'] ?? 25)));
        $page = max(1, (int) ($_GET['page'] ?? 1));
        $counts = client_link_counts($state);
        $rows = [];
        foreach ($state['clients'] as $client) {
            if ($q !== '' && !str_contains(mb_strtolower($client['name'] . ' ' . ($client['legalName'] ?? '') . ' ' . $client['contactName'] . ' ' . $client['email'] . ' ' . $client['phone'] . ' ' . $client['clientCode']), $q)) {
                continue;
            }
            $rows[] = client_summary_row($client) + ['city' => $client['city'] ?? '', 'links' => $counts[$client['id']] ?? new stdClass()];
        }
        usort($rows, fn ($a, $b) => strcasecmp($a['name'], $b['name']));
        $total = count($rows);
        return ['items' => array_slice($rows, ($page - 1) * $size, $size), 'total' => $total, 'page' => $page, 'pages' => max(1, (int) ceil($total / $size))];
    },
    'GET get' => function () {
        $id = v_id($_GET['id'] ?? '', 'cli', 'Client id');
        return client_detail(Store::instance()->read(), $id);
    },
    // The client a record is linked to (for pickers and breadcrumbs); null when unlinked or the client is gone.
    'GET for-record' => function () {
        $entity = v_link_entity($_GET['entity'] ?? '');
        [$collection, $prefix, $label] = CLIENT_LINK_ENTITIES[$entity];
        $state = Store::instance()->read();
        $record = ops_find($state, $collection, v_id($_GET['id'] ?? '', $prefix, $label . ' id'));
        if (!$record) {
            throw new ApiError('NOT_FOUND', "$label not found.", 404);
        }
        $client = ops_find($state, 'clients', record_client_id($record));
        return ['client' => $client ? client_summary_row($client) : null];
    },
    'POST create' => function () {
        $body = json_body();
        $fields = $body['client'] ?? null;
        if (!is_array($fields)) {
            throw new ApiError('VALIDATION_ERROR', 'Client details are required.', 422);
        }
        $force = v_bool($body['force'] ?? false);
        return Store::instance()->mutate(function (array &$state) use ($fields, $force) {
            if (count($state['clients']) >= CLIENT_LIMIT) {
                throw new ApiError('VALIDATION_ERROR', 'Client limit reached.', 422);
            }
            $client = blank_client();
            apply_client_fields($client, $fields);
            $similar = similar_clients($state, $client);
            if ($similar && !$force) {
                throw new ApiError('SIMILAR_CLIENT', 'A similar client already exists. Open it, or create this one anyway.', 409, ['similar' => $similar]);
            }
            $state['clients'][] = $client;
            add_ops_activity($state, 'client', $client['id'], 'created', 'Client created');
            return client_detail($state, $client['id']);
        });
    },
    // Creates a client prefilled from an existing record and links that record to it.
    'POST create-from' => function () {
        $body = json_body();
        $entity = v_link_entity($body['entity'] ?? '');
        $force = v_bool($body['force'] ?? false);
        return Store::instance()->mutate(function (array &$state) use ($body, $entity, $force) {
            [$collection, $prefix, $label] = CLIENT_LINK_ENTITIES[$entity];
            $id = v_id($body['id'] ?? '', $prefix, $label . ' id');
            $record = $state[$collection][ops_index($state, $collection, $id, $label)];
            if (record_client_id($record) !== null && ops_find($state, 'clients', record_client_id($record))) {
                throw new ApiError('ALREADY_LINKED', "This $label is already linked to a client.", 409);
            }
            if (count($state['clients']) >= CLIENT_LIMIT) {
                throw new ApiError('VALIDATION_ERROR', 'Client limit reached.', 422);
            }
            $client = blank_client();
            $fields = client_fields_from_record($entity, $record);
            if (($fields['name'] ?? '') === '') {
                throw new ApiError('VALIDATION_ERROR', "This $label has no name to build a client from.", 422);
            }
            apply_client_fields($client, $fields);
            $similar = similar_clients($state, $client);
            if ($similar && !$force) {
                throw new ApiError('SIMILAR_CLIENT', 'A similar client already exists. Link to it, or create a new client anyway.', 409, ['similar' => $similar]);
            }
            $state['clients'][] = $client;
            add_ops_activity($state, 'client', $client['id'], 'created', 'Client created from ' . $label);
            set_record_client($state, $entity, $id, $client['id']);
            return client_detail($state, $client['id']);
        });
    },
    'POST update' => function () {
        $body = json_body();
        $id = v_id($body['id'] ?? '', 'cli', 'Client id');
        $fields = $body['client'] ?? null;
        if (!is_array($fields) || !$fields) {
            throw new ApiError('VALIDATION_ERROR', 'No changes provided.', 422);
        }
        return Store::instance()->mutate(function (array &$state) use ($id, $fields) {
            $i = client_index($state, $id);
            $client = normalize_client($state['clients'][$i]);
            apply_client_fields($client, $fields);
            $state['clients'][$i] = $client;
            add_ops_activity($state, 'client', $id, 'updated', 'Client details updated');
            return client_detail($state, $id);
        });
    },
    // Deleting a client only removes the link from its records; the records themselves are kept.
    'POST delete' => function () {
        $id = v_id(json_body()['id'] ?? '', 'cli', 'Client id');
        return Store::instance()->mutate(function (array &$state) use ($id) {
            $i = client_index($state, $id);
            $unlinked = 0;
            foreach (CLIENT_LINK_ENTITIES as [$collection]) {
                foreach ($state[$collection] as &$record) {
                    if (record_client_id($record) === $id) {
                        unset($record['clientId']);
                        $unlinked++;
                    }
                }
                unset($record);
            }
            array_splice($state['clients'], $i, 1);
            return ['deleted' => true, 'unlinked' => $unlinked];
        });
    },
    'POST link' => function () {
        $body = json_body();
        $entity = v_link_entity($body['entity'] ?? '');
        $clientId = ($body['clientId'] ?? null) === null || $body['clientId'] === '' ? null : v_id($body['clientId'], 'cli', 'Client id');
        return Store::instance()->mutate(function (array &$state) use ($body, $entity, $clientId) {
            if ($clientId !== null) {
                client_index($state, $clientId);
            }
            $result = set_record_client($state, $entity, (string) ($body['id'] ?? ''), $clientId);
            return ['changed' => $result['changed'], 'client' => $clientId !== null ? client_summary_row($state['clients'][client_index($state, $clientId)]) : null];
        });
    },
    // Links several reviewed suggestions at once.
    'POST link-many' => function () {
        $body = json_body();
        $clientId = v_id($body['clientId'] ?? '', 'cli', 'Client id');
        $items = $body['items'] ?? null;
        if (!is_array($items) || !array_is_list($items) || !$items || count($items) > 100) {
            throw new ApiError('VALIDATION_ERROR', 'Select between 1 and 100 records to link.', 422);
        }
        return Store::instance()->mutate(function (array &$state) use ($clientId, $items) {
            client_index($state, $clientId);
            $linked = 0;
            foreach ($items as $item) {
                if (!is_array($item)) {
                    throw new ApiError('VALIDATION_ERROR', 'Invalid record.', 422);
                }
                $entity = v_link_entity($item['entity'] ?? '');
                [$collection] = CLIENT_LINK_ENTITIES[$entity];
                $existing = ops_find($state, $collection, (string) ($item['id'] ?? ''));
                // Never move a record that already belongs to another client in bulk.
                if ($existing && record_client_id($existing) !== null && record_client_id($existing) !== $clientId) {
                    continue;
                }
                $linked += set_record_client($state, $entity, (string) ($item['id'] ?? ''), $clientId)['changed'] ? 1 : 0;
            }
            return ['linked' => $linked] + client_detail($state, $clientId);
        });
    },
    // A new project for a client, created from its details (and its first linked lead when there is one).
    'POST create-project' => function () {
        $body = json_body();
        $clientId = v_id($body['clientId'] ?? '', 'cli', 'Client id');
        return Store::instance()->mutate(function (array &$state) use ($body, $clientId) {
            $client = $state['clients'][client_index($state, $clientId)];
            if (count($state['projects']) >= PROJECT_LIMIT) {
                throw new ApiError('VALIDATION_ERROR', 'Project limit reached.', 422);
            }
            $project = blank_project();
            $lead = null;
            foreach ($state['leads'] as $candidate) {
                if (record_client_id($candidate) === $clientId) {
                    $lead = $candidate;
                    break;
                }
            }
            $name = v_string($body['name'] ?? '', 'Project name', 120) ?: 'New project for ' . $client['name'];
            apply_project_changes($state, $project, ['name' => $name, 'clientName' => $client['name']] + ($lead ? ['leadId' => $lead['id']] : []));
            $project['clientId'] = $clientId;
            $state['projects'][] = $project;
            add_ops_activity($state, 'project', $project['id'], 'created', 'Project created from client ' . $client['name']);
            add_ops_activity($state, 'client', $clientId, 'linked', 'Project created: ' . $project['name'], ['entity' => 'project', 'recordId' => $project['id']]);
            return ['projectId' => $project['id']];
        });
    },
    // A new draft Preventivo for a client, with the client block copied in (it stays editable and immutable once sent).
    'POST create-proposal' => function () {
        $body = json_body();
        $clientId = v_id($body['clientId'] ?? '', 'cli', 'Client id');
        return Store::instance()->mutate(function (array &$state) use ($body, $clientId) {
            $client = $state['clients'][client_index($state, $clientId)];
            if (count($state['proposals']) >= PROPOSAL_LIMIT) {
                throw new ApiError('VALIDATION_ERROR', 'Proposal limit reached.', 422);
            }
            $proposal = blank_proposal();
            $lang = in_array($body['language'] ?? null, ['en', 'it'], true) ? $body['language'] : 'en';
            $proposal['language'] = $lang;
            $proposal['confidentiality'] = PROPOSAL_CONFIDENTIALITY[$lang];
            $title = v_string($body['title'] ?? '', 'Title', 160) ?: 'Proposal for ' . $client['name'];
            apply_proposal_fields($state, $proposal, [
                'title' => $title,
                'clientCode' => $client['clientCode'] ?? '',
                'clientName' => $client['contactName'],
                'clientCompany' => $client['name'],
                'clientSector' => $client['sector'],
                'clientAddress' => trim($client['address'] . ($client['city'] !== '' ? ', ' . $client['city'] : '')),
                'clientPhone' => $client['phone'],
                'clientEmail' => $client['email'],
            ]);
            $proposal['clientId'] = $clientId;
            $proposal['number'] = next_proposal_number($state, $proposal['clientCode']);
            $state['proposals'][] = $proposal;
            add_ops_activity($state, 'proposal', $proposal['id'], 'created', "Proposal {$proposal['number']} created");
            add_ops_activity($state, 'client', $clientId, 'linked', 'Proposal created: ' . $proposal['number'], ['entity' => 'proposal', 'recordId' => $proposal['id']]);
            return ['proposalId' => $proposal['id']];
        });
    },
    // Counts of records that still have no client, so linking can be done gradually.
    'GET unlinked-summary' => function () {
        $state = Store::instance()->read();
        $counts = [];
        foreach (CLIENT_LINK_ENTITIES as $entity => [$collection]) {
            $counts[$entity] = count(array_filter($state[$collection], fn ($r) => record_client_id($r) === null));
        }
        return ['unlinked' => $counts];
    },
]);
