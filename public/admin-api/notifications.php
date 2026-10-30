<?php
declare(strict_types=1);

define('NIVELLO_ADMIN', true);
require __DIR__ . '/_bootstrap.php';
require __DIR__ . '/_agenda.php';
require __DIR__ . '/_notifications.php';

/** Every handler works on the signed-in user's own document only; no id selects another user. */
function notif_me(): array
{
    return current_admin() ?? throw new ApiError('UNAUTHENTICATED', 'Sign in to continue.', 401);
}

function notif_snapshot(string $userId, int $limit): array
{
    $doc = notif_store($userId)->read();
    $items = is_array($doc['items'] ?? null) ? $doc['items'] : [];
    $unread = count(array_filter($items, fn ($i) => $i['readAt'] === null));
    return [
        'items' => array_map('notif_public', array_slice($items, 0, $limit)),
        'unread' => $unread,
        'total' => count($items),
        'now' => now_iso(),
    ];
}

api_run([
    'GET list' => function () {
        $me = notif_me();
        $limit = max(1, min(100, (int) ($_GET['limit'] ?? 30)));
        try {
            notif_generate($me, tz_offset_param($_GET['tzOffset'] ?? 0), v_bool($_GET['force'] ?? false));
        } catch (Throwable $e) {
            // Reminders are best effort; the stored notifications still load.
            error_log('[nivello-admin] reminder generation failed: ' . $e->getMessage());
        }
        return notif_snapshot($me['id'], $limit);
    },

    'POST mark-read' => function () {
        $me = notif_me();
        $ids = json_body()['ids'] ?? null;
        if (!is_array($ids) || count($ids) > 200) {
            throw new ApiError('VALIDATION_ERROR', 'ids must be a list of at most 200 notification ids.', 422);
        }
        $wanted = array_flip(array_map(fn ($id) => v_id($id, 'ntf', 'Notification id'), $ids));
        notif_store($me['id'])->mutate(function (array &$doc, bool &$dirty) use ($wanted) {
            $dirty = false;
            foreach ($doc['items'] ?? [] as $i => $item) {
                if (isset($wanted[$item['id']]) && $item['readAt'] === null) {
                    $doc['items'][$i]['readAt'] = now_iso();
                    $dirty = true;
                }
            }
        });
        return notif_snapshot($me['id'], 30);
    },

    'POST mark-all-read' => function () {
        $me = notif_me();
        notif_store($me['id'])->mutate(function (array &$doc, bool &$dirty) {
            $dirty = false;
            $now = now_iso();
            foreach ($doc['items'] ?? [] as $i => $item) {
                if ($item['readAt'] === null) {
                    $doc['items'][$i]['readAt'] = $now;
                    $dirty = true;
                }
            }
        });
        return notif_snapshot($me['id'], 30);
    },
]);
