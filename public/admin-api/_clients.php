<?php
declare(strict_types=1);

if (!defined('NIVELLO_ADMIN')) {
    http_response_code(404);
    exit;
}

require_once __DIR__ . '/_ops.php';
require_once __DIR__ . '/_invoices.php';

/*
 * Canonical client profiles.
 * Clients live in the main CRM store (state['clients']) so a link and the record it points at change in one atomic write.
 * Records point at a client with an optional `clientId`; legacy records without one keep working and are linked
 * explicitly (never by guesswork). Proposal revisions and invoice billing snapshots are never rewritten by a client edit.
 */

const CLIENT_LIMIT = 5000;
/** Entity => store collection / id prefix / label. */
const CLIENT_LINK_ENTITIES = [
    'lead' => ['leads', 'lead', 'Lead'],
    'inbox' => ['inbox', 'inq', 'Inquiry'],
    'project' => ['projects', 'prj', 'Project'],
    'proposal' => ['proposals', 'prop', 'Proposal'],
    'invoice' => ['invoices', 'inv', 'Invoice'],
];

function blank_client(): array
{
    $now = now_iso();
    return [
        'id' => new_id('cli'),
        'name' => '',
        'legalName' => '',
        'contactName' => '',
        'email' => '',
        'phone' => '',
        'sector' => '',
        'address' => '',
        'city' => '',
        'country' => '',
        'website' => '',
        'clientCode' => '',
        'notes' => '',
        'createdAt' => $now,
        'updatedAt' => $now,
        'createdByUserId' => current_admin()['id'] ?? null,
    ];
}

function normalize_client(array $client): array
{
    return array_replace(blank_client(), $client);
}

/** Validated editable fields (only the keys present). */
function apply_client_fields(array &$client, array $in): void
{
    $text = ['name' => [160, true], 'legalName' => [200, false], 'contactName' => [120, false], 'sector' => [160, false], 'address' => [300, false], 'city' => [100, false], 'country' => [100, false], 'notes' => [4000, false]];
    foreach ($text as $field => [$max, $required]) {
        if (array_key_exists($field, $in)) {
            $client[$field] = v_string($in[$field], ucfirst($field), $max, $required);
        }
    }
    if (array_key_exists('email', $in)) {
        $client['email'] = v_email($in['email'], 'Email');
    }
    if (array_key_exists('phone', $in)) {
        $client['phone'] = v_phone($in['phone'], 'Phone');
    }
    if (array_key_exists('website', $in)) {
        $client['website'] = v_url($in['website'], 'Website');
    }
    if (array_key_exists('clientCode', $in)) {
        $client['clientCode'] = strtoupper(substr(preg_replace('/[^A-Z0-9]/i', '', v_string($in['clientCode'], 'Client code', 6)) ?? '', 0, 6));
    }
    if ($client['name'] === '') {
        throw new ApiError('VALIDATION_ERROR', 'Client name is required.', 422);
    }
    $client['updatedAt'] = now_iso();
}

function client_summary_row(array $client): array
{
    return [
        'id' => $client['id'],
        'name' => $client['name'],
        'contactName' => $client['contactName'],
        'email' => $client['email'],
        'phone' => $client['phone'],
        'sector' => $client['sector'],
        'clientCode' => $client['clientCode'],
        'updatedAt' => $client['updatedAt'],
    ];
}

/** Which clientId (if any) a record carries. */
function record_client_id(array $record): ?string
{
    $id = $record['clientId'] ?? null;
    return is_string($id) && $id !== '' ? $id : null;
}

/** Name, email and phone of a record, used for suggestions and for "create client from this record". */
function client_identity(string $entity, array $record): array
{
    return match ($entity) {
        'lead' => ['name' => $record['companyName'] ?? '', 'email' => $record['email'] ?? '', 'phone' => $record['phone'] ?? ''],
        'inbox' => ['name' => ($record['company'] ?? '') !== '' ? $record['company'] : ($record['name'] ?? ''), 'email' => $record['email'] ?? '', 'phone' => $record['phone'] ?? ''],
        'project' => ['name' => $record['clientName'] ?? '', 'email' => '', 'phone' => ''],
        'proposal' => ['name' => ($record['clientCompany'] ?? '') !== '' ? $record['clientCompany'] : ($record['clientName'] ?? ''), 'email' => $record['clientEmail'] ?? '', 'phone' => $record['clientPhone'] ?? ''],
        'invoice' => ['name' => $record['client']['name'] ?? '', 'email' => '', 'phone' => ''],
        default => ['name' => '', 'email' => '', 'phone' => ''],
    };
}

/** Fields for a new client built from an existing record. */
function client_fields_from_record(string $entity, array $record): array
{
    $fields = match ($entity) {
        'lead' => ['name' => $record['companyName'], 'contactName' => $record['contactPerson'], 'email' => $record['email'], 'phone' => $record['phone'], 'sector' => $record['category'], 'address' => $record['address'], 'city' => $record['city'], 'country' => $record['country'], 'website' => $record['website']],
        'inbox' => ['name' => ($record['company'] ?? '') !== '' ? $record['company'] : $record['name'], 'contactName' => $record['name'], 'email' => $record['email'], 'phone' => $record['phone'] ?? ''],
        'project' => ['name' => $record['clientName'] !== '' ? $record['clientName'] : $record['name']],
        'proposal' => ['name' => $record['clientCompany'] !== '' ? $record['clientCompany'] : ($record['clientName'] !== '' ? $record['clientName'] : $record['title']), 'contactName' => $record['clientName'], 'email' => $record['clientEmail'], 'phone' => $record['clientPhone'], 'sector' => $record['clientSector'], 'address' => $record['clientAddress'], 'clientCode' => $record['clientCode']],
        'invoice' => ['name' => $record['client']['name'] ?? '', 'address' => $record['client']['address'] ?? '', 'city' => $record['client']['city'] ?? ''],
        default => [],
    };
    // Values that fail validation (a malformed legacy email) are dropped rather than blocking the client.
    $clean = [];
    foreach ($fields as $key => $value) {
        $clean[$key] = is_string($value) ? mb_substr(trim($value), 0, $key === 'notes' ? 4000 : 300) : '';
    }
    foreach (['email', 'phone', 'website'] as $key) {
        if (($clean[$key] ?? '') !== '') {
            try {
                $clean[$key] = match ($key) {
                    'email' => v_email($clean[$key]),
                    'phone' => v_phone($clean[$key]),
                    default => v_url($clean[$key], 'Website'),
                };
            } catch (ApiError) {
                $clean[$key] = '';
            }
        }
    }
    return $clean;
}

/** Existing clients that look like the given identity (exact email, same phone digits or same normalized name). */
function similar_clients(array $state, array $identity, ?string $exceptId = null): array
{
    $name = norm_text((string) ($identity['name'] ?? ''));
    $email = mb_strtolower(trim((string) ($identity['email'] ?? '')));
    $phone = phone_key((string) ($identity['phone'] ?? ''));
    $found = [];
    foreach ($state['clients'] as $client) {
        if ($client['id'] === $exceptId) {
            continue;
        }
        $reason = null;
        if ($email !== '' && mb_strtolower($client['email'] ?? '') === $email) {
            $reason = 'Same email';
        } elseif (strlen($phone) >= 6 && phone_key((string) ($client['phone'] ?? '')) === $phone) {
            $reason = 'Same phone';
        } elseif ($name !== '' && (norm_text($client['name']) === $name || norm_text($client['legalName'] ?? '') === $name)) {
            $reason = 'Same name';
        }
        if ($reason) {
            $found[] = client_summary_row($client) + ['reason' => $reason];
        }
        if (count($found) >= 5) {
            break;
        }
    }
    return $found;
}

/** Unlinked records that probably belong to this client. Suggestions only: the user reviews and links them. */
function client_suggestions(array $state, array $client, int $cap = 30): array
{
    $names = array_filter([norm_text($client['name']), norm_text($client['legalName'] ?? '')]);
    $email = mb_strtolower($client['email'] ?? '');
    $phone = phone_key((string) ($client['phone'] ?? ''));
    $out = [];
    foreach (CLIENT_LINK_ENTITIES as $entity => [$collection, , $label]) {
        foreach ($state[$collection] as $record) {
            if (record_client_id($record) !== null) {
                continue;
            }
            $identity = client_identity($entity, $record);
            $recordName = norm_text((string) $identity['name']);
            $reason = null;
            if ($email !== '' && mb_strtolower((string) $identity['email']) === $email) {
                $reason = 'Same email';
            } elseif (strlen($phone) >= 6 && phone_key((string) $identity['phone']) === $phone) {
                $reason = 'Same phone';
            } elseif ($recordName !== '' && in_array($recordName, $names, true)) {
                $reason = 'Same name';
            } elseif ($recordName !== '' && mb_strlen($recordName) >= 5) {
                foreach ($names as $name) {
                    if (mb_strlen($name) >= 5 && (str_contains($recordName, $name) || str_contains($name, $recordName))) {
                        $reason = 'Similar name';
                        break;
                    }
                }
            }
            if ($reason !== null) {
                $out[] = ['entity' => $entity, 'id' => $record['id'], 'label' => client_record_label($entity, $record), 'type' => $label, 'reason' => $reason];
                if (count($out) >= $cap) {
                    return $out;
                }
            }
        }
    }
    return $out;
}

function client_record_label(string $entity, array $record): string
{
    return match ($entity) {
        'lead' => (string) $record['companyName'],
        'inbox' => trim(($record['company'] ?? '') !== '' ? $record['company'] . ' · ' . $record['name'] : (string) $record['name']),
        'project' => (string) $record['name'],
        'proposal' => trim(($record['number'] ?? '') . ' ' . ($record['title'] ?? '')),
        'invoice' => ($record['number'] ?? null) ? 'Fattura ' . $record['number'] : 'Fattura (draft) · ' . ($record['client']['name'] ?? ''),
        default => '',
    };
}

/** Counts per entity of what is linked to each client, one pass over the collections. */
function client_link_counts(array $state): array
{
    $counts = [];
    foreach (CLIENT_LINK_ENTITIES as $entity => [$collection]) {
        foreach ($state[$collection] as $record) {
            $cid = record_client_id($record);
            if ($cid !== null) {
                $counts[$cid][$entity] = ($counts[$cid][$entity] ?? 0) + 1;
            }
        }
    }
    return $counts;
}

/** Everything linked to a client, each record in its summary shape. */
function client_related(array $state, string $clientId): array
{
    $today = gmdate('Y-m-d');
    $now = time();
    $mine = fn (array $record) => record_client_id($record) === $clientId;
    $leads = array_values(array_map(fn ($l) => ['id' => $l['id'], 'companyName' => $l['companyName'], 'status' => $l['status'], 'city' => $l['city'], 'nextAction' => $l['nextAction'], 'followUpAt' => $l['followUpAt'], 'updatedAt' => $l['updatedAt']], array_filter($state['leads'], $mine)));
    $inbox = array_values(array_map('inbox_summary', array_filter($state['inbox'], $mine)));
    $projects = [];
    foreach ($state['projects'] as $project) {
        if ($mine($project)) {
            $view = project_view($state, $project, $today);
            $projects[] = [
                'id' => $view['id'], 'name' => $view['name'], 'stage' => $view['stage'], 'priority' => $view['priority'], 'targetDate' => $view['targetDate'], 'due' => $view['due'],
                'value' => $view['value'], 'currency' => $view['currency'], 'taskPercent' => $view['progress']['taskPercent'], 'taskCount' => $view['progress']['taskCount'],
                'completedTasks' => $view['progress']['completedTasks'], 'finance' => $view['finance'], 'updatedAt' => $view['updatedAt'],
            ];
        }
    }
    $proposals = array_values(array_map('proposal_summary', array_filter($state['proposals'], $mine)));
    $invoices = array_values(array_map(fn ($i) => invoice_summary($i), array_filter($state['invoices'], $mine)));
    return compact('leads', 'inbox', 'projects', 'proposals', 'invoices');
}

/**
 * Money per currency, never converted. Contracted/paid come from the client's projects (project_finance),
 * invoiced from issued-or-later invoices linked to the client directly or through one of its projects (each counted once).
 */
function client_finance(array $state, string $clientId): array|stdClass
{
    $byCurrency = [];
    $add = function (string $currency, string $key, int $cents) use (&$byCurrency) {
        $byCurrency[$currency] ??= ['contracted' => 0, 'invoiced' => 0, 'paid' => 0, 'outstanding' => 0];
        $byCurrency[$currency][$key] += $cents;
    };
    $projectIds = [];
    foreach ($state['projects'] as $project) {
        if (record_client_id($project) !== $clientId) {
            continue;
        }
        $projectIds[$project['id']] = true;
        $finance = project_finance($state, $project);
        $currency = $project['currency'];
        $add($currency, 'paid', $finance['paid']);
        if ($finance['contracted'] !== null) {
            $add($currency, 'contracted', $finance['contracted']);
            $add($currency, 'outstanding', max(0, $finance['contracted'] - $finance['paid']));
        }
    }
    foreach ($state['invoices'] as $invoice) {
        if (!in_array($invoice['status'], INVOICED_STATUSES, true)) {
            continue;
        }
        if (record_client_id($invoice) === $clientId || isset($projectIds[$invoice['projectId'] ?? ''])) {
            $add($invoice['currency'], 'invoiced', $invoice['totals']['total']);
        }
    }
    return $byCurrency ?: new stdClass();
}

/** Newest activity across the client's records plus the client's own link events. */
function client_timeline(array $state, string $clientId, array $related, int $limit = 40): array
{
    $label = [];
    $leadIds = [];
    foreach ($related['leads'] as $l) {
        $leadIds[$l['id']] = true;
        $label['lead:' . $l['id']] = $l['companyName'];
    }
    foreach ($related['inbox'] as $i) {
        $label['inbox:' . $i['id']] = $i['name'];
    }
    foreach ($related['projects'] as $p) {
        $label['project:' . $p['id']] = $p['name'];
    }
    foreach ($related['proposals'] as $p) {
        $label['proposal:' . $p['id']] = trim($p['number'] . ' ' . $p['title']);
    }
    $items = [];
    for ($i = count($state['opsActivities']) - 1; $i >= 0 && count($items) < $limit * 3; $i--) {
        $a = $state['opsActivities'][$i];
        $key = $a['entity'] . ':' . $a['entityId'];
        if (($a['entity'] === 'client' && $a['entityId'] === $clientId) || isset($label[$key])) {
            $items[] = ['id' => $a['id'], 'entity' => $a['entity'], 'entityId' => $a['entityId'], 'label' => $label[$key] ?? null, 'message' => $a['message'], 'at' => $a['at'], 'actor' => $a['actorName'] ?? null];
        }
    }
    for ($i = count($state['activities']) - 1, $n = 0; $i >= 0 && $n < $limit * 3; $i--) {
        $a = $state['activities'][$i];
        if (isset($leadIds[$a['leadId']]) && in_array($a['type'], ['created', 'status_changed', 'follow_up_completed', 'contact_logged', 'inbox_linked'], true)) {
            $items[] = ['id' => $a['id'], 'entity' => 'lead', 'entityId' => $a['leadId'], 'label' => $label['lead:' . $a['leadId']] ?? null, 'message' => $a['message'], 'at' => $a['at'], 'actor' => $a['actorName'] ?? null];
            $n++;
        }
    }
    usort($items, fn ($a, $b) => strcmp($b['at'], $a['at']));
    return array_slice($items, 0, $limit);
}
