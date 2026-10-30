<?php
declare(strict_types=1);

if (!defined('NIVELLO_ADMIN')) {
    http_response_code(404);
    exit;
}

require_once __DIR__ . '/_ops.php';

/*
 * In-app notifications. One private JSON document per user (notifications/<userId>.json), so a
 * user's notifications are only ever read or written through that user's own id.
 *
 * Nothing is copied from source records except a short title/body line; deep links point back at
 * the record. Two producers:
 *   - event hooks (task assigned/reassigned), called from the endpoint that makes the change;
 *   - lazy reminders (task due/overdue, lead follow-up due), computed from the existing records
 *     when that user fetches their list (throttled). There is no daemon: reminders only appear
 *     while an admin is signed in and the app polls.
 *
 * Every notification has a deterministic `key`; a key is only ever created once per user (the
 * `seen` map outlives list trimming), so repeated fetches or retries never produce duplicates.
 *   task-assigned:<taskId>:<userId>:<unix second of the change>
 *   task-due:<taskId>:<userId>:<dueDate>            (due today or tomorrow)
 *   task-overdue:<taskId>:<userId>:<dueDate>        (due within the last 14 days, still open)
 *   lead-followup:<leadId>:<userId>:<followUpAt>    (follow-up instant reached, still open)
 */

const NOTIF_LIMIT = 200;
const NOTIF_SEEN_LIMIT = 1500;
const NOTIF_LOOKBACK_DAYS = 14;
/** Most reminders created by one pass; the rest follow on later passes. */
const NOTIF_GENERATE_MAX_EVENTS = 40;
const NOTIF_GENERATE_MIN_SECONDS = 30;
/** Opening the bell asks for a fresh look, but never more often than this. */
const NOTIF_GENERATE_FORCED_MIN_SECONDS = 3;

function notif_store(string $userId): Store
{
    if (!preg_match('/^usr_[a-f0-9]{16}$/', $userId)) {
        throw new ApiError('STORAGE_ERROR', 'Invalid user.', 500);
    }
    return Store::document('notifications/' . $userId, fn () => ['version' => 1, 'items' => [], 'seen' => [], 'generatedAt' => 0]);
}

function notif_user_active(string $userId): bool
{
    $user = user_by_id($userId);
    return $user !== null && $user['status'] === 'active';
}

/** Adds the event to the document unless its key was already created. Returns true when added. */
function notif_add(array &$doc, array $event): bool
{
    $doc['items'] = is_array($doc['items'] ?? null) ? $doc['items'] : [];
    $seen = is_array($doc['seen'] ?? null) ? $doc['seen'] : [];
    if (isset($seen[$event['key']])) {
        return false;
    }
    $now = time();
    $seen[$event['key']] = $now;
    if (count($seen) > NOTIF_SEEN_LIMIT) {
        asort($seen);
        $seen = array_slice($seen, -NOTIF_SEEN_LIMIT, null, true);
    }
    $doc['seen'] = $seen;
    array_unshift($doc['items'], [
        'id' => new_id('ntf'),
        'key' => $event['key'],
        'type' => $event['type'],
        'title' => mb_substr((string) $event['title'], 0, 160),
        'body' => mb_substr((string) ($event['body'] ?? ''), 0, 240),
        'link' => $event['link'] + ['tab' => null],
        'at' => now_iso($now),
        'readAt' => null,
    ]);
    if (count($doc['items']) > NOTIF_LIMIT) {
        // Drop read items first, then the oldest.
        $kept = array_values(array_filter($doc['items'], fn ($i) => $i['readAt'] === null));
        $read = array_values(array_filter($doc['items'], fn ($i) => $i['readAt'] !== null));
        $doc['items'] = array_slice(array_merge($kept, $read), 0, NOTIF_LIMIT);
        usort($doc['items'], fn ($a, $b) => strcmp($b['at'], $a['at']));
    }
    return true;
}

/** Adds the notification unless its key was already created for this user. Returns true when added. */
function notif_push(string $userId, array $event): bool
{
    if (!notif_user_active($userId)) {
        return false;
    }
    return notif_store($userId)->mutate(function (array &$doc, bool &$dirty) use ($event) {
        if (!notif_add($doc, $event)) {
            $dirty = false;
            return false;
        }
        return true;
    });
}

/** Hook for a task assignment change. Never breaks the caller; self-assignment stays silent. */
function notif_task_assigned(array $state, string $projectId, array $task, ?string $before, ?string $after): void
{
    try {
        if ($after === null || $after === $before) {
            return;
        }
        $actor = current_admin();
        if ($actor && $actor['id'] === $after) {
            return;
        }
        $project = null;
        foreach ($state['projects'] as $candidate) {
            if ($candidate['id'] === $projectId) {
                $project = $candidate;
                break;
            }
        }
        $who = $actor['displayName'] ?? 'A teammate';
        notif_push($after, [
            'key' => 'task-assigned:' . $task['id'] . ':' . $after . ':' . time(),
            'type' => 'task_assigned',
            'title' => $who . ' assigned you a task',
            'body' => $task['title'] . ($project ? ' · ' . $project['name'] : ''),
            'link' => ['type' => 'project', 'id' => $projectId, 'tab' => 'tasks'],
        ]);
    } catch (Throwable $e) {
        error_log('[nivello-admin] notification hook failed: ' . $e->getMessage());
    }
}

/** The admin responsible for a lead's follow-up: whoever last scheduled it, else the account owner. */
function notif_followup_owners(array $state, array $dueLeads): array
{
    $owners = [];
    $pending = [];
    foreach ($dueLeads as $lead) {
        $pending[$lead['id']] = $lead['followUpAt'];
    }
    for ($i = count($state['activities']) - 1; $i >= 0 && $pending; $i--) {
        $a = $state['activities'][$i];
        if (($a['type'] ?? '') !== 'follow_up_scheduled' || !isset($pending[$a['leadId'] ?? ''])) {
            continue;
        }
        $at = is_array($a['meta'] ?? null) ? ($a['meta']['at'] ?? null) : null;
        if ($at === $pending[$a['leadId']]) {
            if (!empty($a['actorId'])) {
                $owners[$a['leadId']] = $a['actorId'];
            }
            unset($pending[$a['leadId']]);
        }
    }
    $fallback = null;
    foreach (users_all() as $user) {
        if ($user['status'] === 'active' && $user['usesServerAccessCode']) {
            $fallback = $user['id'];
            break;
        }
    }
    foreach ($dueLeads as $lead) {
        $owners[$lead['id']] ??= $fallback;
    }
    return $owners;
}

/** Time-based reminders for one user, derived from the records. Idempotent through the key scheme. */
function notif_generate(array $user, int $tzOffset, bool $force = false): void
{
    $store = notif_store($user['id']);
    $doc = $store->read();
    $now = time();
    if ($now - (int) ($doc['generatedAt'] ?? 0) < ($force ? NOTIF_GENERATE_FORCED_MIN_SECONDS : NOTIF_GENERATE_MIN_SECONDS)) {
        return;
    }
    $state = Store::instance()->read();
    $today = local_date($now, $tzOffset);
    $tomorrow = day_add($today, 1);
    $oldest = day_add($today, -NOTIF_LOOKBACK_DAYS);
    $events = [];

    foreach ($state['projects'] as $project) {
        if (!in_array($project['stage'], PROJECT_OPEN_STAGES, true)) {
            continue;
        }
        foreach ($project['tasks'] ?? [] as $task) {
            if (($task['assigneeUserId'] ?? null) !== $user['id'] || $task['status'] === 'done' || empty($task['dueDate'])) {
                continue;
            }
            $due = $task['dueDate'];
            $link = ['type' => 'project', 'id' => $project['id'], 'tab' => 'tasks'];
            if ($due < $today && $due >= $oldest) {
                $events[] = ['key' => 'task-overdue:' . $task['id'] . ':' . $user['id'] . ':' . $due, 'type' => 'task_overdue', 'title' => 'Task overdue', 'body' => $task['title'] . ' · ' . $project['name'] . ' · due ' . $due, 'link' => $link];
            } elseif ($due === $today || $due === $tomorrow) {
                $events[] = ['key' => 'task-due:' . $task['id'] . ':' . $user['id'] . ':' . $due, 'type' => 'task_due', 'title' => $due === $today ? 'Task due today' : 'Task due tomorrow', 'body' => $task['title'] . ' · ' . $project['name'], 'link' => $link];
            }
        }
    }

    $dueLeads = [];
    foreach ($state['leads'] as $lead) {
        $ts = iso_to_ts($lead['followUpAt'] ?? null);
        if ($ts !== null && $ts <= $now && $ts >= $now - NOTIF_LOOKBACK_DAYS * 86400 && follow_up_is_due($lead, $now)) {
            $dueLeads[] = $lead;
        }
    }
    if ($dueLeads) {
        $owners = notif_followup_owners($state, $dueLeads);
        foreach ($dueLeads as $lead) {
            if (($owners[$lead['id']] ?? null) === $user['id']) {
                $events[] = ['key' => 'lead-followup:' . $lead['id'] . ':' . $user['id'] . ':' . $lead['followUpAt'], 'type' => 'lead_followup', 'title' => 'Follow-up due', 'body' => $lead['companyName'], 'link' => ['type' => 'lead', 'id' => $lead['id']]];
            }
        }
    }

    // One locked write for the whole pass; a large import must not turn into hundreds of file writes or a wall of reminders.
    $store->mutate(function (array &$d) use ($now, $events) {
        $added = 0;
        foreach ($events as $event) {
            if ($added >= NOTIF_GENERATE_MAX_EVENTS) {
                break;
            }
            if (notif_add($d, $event)) {
                $added++;
            }
        }
        $d['generatedAt'] = $now;
    });
}

function notif_public(array $item): array
{
    return [
        'id' => $item['id'],
        'type' => $item['type'],
        'title' => $item['title'],
        'body' => $item['body'],
        'link' => $item['link'],
        'at' => $item['at'],
        'read' => $item['readAt'] !== null,
    ];
}
