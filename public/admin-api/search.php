<?php
declare(strict_types=1);

define('NIVELLO_ADMIN', true);
require __DIR__ . '/_bootstrap.php';
require __DIR__ . '/_clients.php';

/*
 * Global search (command palette). Authenticated like every admin endpoint; searches only the fields listed here.
 * Never reads or returns credential vault items (they live in a separate encrypted store), access codes, OTP data,
 * billing profile/bank details, message bodies or generated documents. Result volume and time are capped.
 */

const SEARCH_MIN_LENGTH = 2;
const SEARCH_MAX_LENGTH = 60;
const SEARCH_MAX_TOKENS = 4;
const SEARCH_BUDGET_SECONDS = 1.0;

/** Relevance of a haystack for the query tokens: 0 = no match. Plain substring checks, no regular expressions. */
function search_score(array $tokens, string $title, string $haystack): int
{
    $title = mb_strtolower($title);
    $haystack = mb_strtolower($title . ' ' . $haystack);
    $score = 0;
    foreach ($tokens as $i => $token) {
        if (!str_contains($haystack, $token)) {
            return 0;
        }
        if ($i === 0) {
            $score = $title === $token ? 100 : (str_starts_with($title, $token) ? 80 : (str_contains($title, ' ' . $token) ? 60 : (str_contains($title, $token) ? 45 : 20)));
        }
    }
    return $score;
}

/** @param list<array{score:int,item:array}> $hits */
function search_take(array $hits, int $cap): array
{
    usort($hits, fn ($a, $b) => $b['score'] <=> $a['score'] ?: strcmp($a['item']['title'], $b['item']['title']));
    return array_map(fn ($h) => $h['item'], array_slice($hits, 0, $cap));
}

api_run([
    'GET query' => function () {
        $started = microtime(true);
        $raw = mb_substr(trim((string) preg_replace('/\s+/u', ' ', (string) ($_GET['q'] ?? ''))), 0, SEARCH_MAX_LENGTH);
        $cap = max(1, min(8, (int) ($_GET['perSource'] ?? 5)));
        if (mb_strlen($raw) < SEARCH_MIN_LENGTH) {
            return ['groups' => [], 'truncated' => false, 'minLength' => SEARCH_MIN_LENGTH];
        }
        $tokens = array_slice(array_values(array_filter(explode(' ', mb_strtolower($raw)), fn ($t) => $t !== '')), 0, SEARCH_MAX_TOKENS);
        $state = Store::instance()->read();
        $truncated = false;
        $over = function () use ($started, &$truncated) {
            if (microtime(true) - $started > SEARCH_BUDGET_SECONDS) {
                $truncated = true;
                return true;
            }
            return false;
        };
        $groups = [];

        $hits = [];
        foreach ($state['clients'] as $c) {
            $score = search_score($tokens, $c['name'], ($c['legalName'] ?? '') . ' ' . $c['contactName'] . ' ' . $c['email'] . ' ' . $c['phone'] . ' ' . ($c['clientCode'] ?? ''));
            if ($score > 0) {
                $hits[] = ['score' => $score, 'item' => ['type' => 'client', 'id' => $c['id'], 'title' => $c['name'], 'subtitle' => implode(' · ', array_filter([$c['contactName'], $c['email']]))]];
            }
        }
        $groups['client'] = search_take($hits, $cap);

        $hits = [];
        foreach ($state['leads'] as $l) {
            if ($over()) {
                break;
            }
            $score = search_score($tokens, $l['companyName'], $l['contactPerson'] . ' ' . $l['email'] . ' ' . $l['phone'] . ' ' . $l['city'] . ' ' . $l['category']);
            if ($score > 0) {
                $hits[] = ['score' => $score, 'item' => ['type' => 'lead', 'id' => $l['id'], 'title' => $l['companyName'], 'subtitle' => implode(' · ', array_filter([$l['category'], $l['city']])), 'badge' => $l['status']]];
            }
        }
        $groups['lead'] = search_take($hits, $cap);

        $hits = [];
        $taskHits = [];
        $milestoneHits = [];
        foreach ($state['projects'] as $p) {
            if ($over()) {
                break;
            }
            $score = search_score($tokens, $p['name'], $p['clientName'] . ' ' . $p['nextAction'] . ' ' . implode(' ', $p['tags'] ?? []));
            if ($score > 0) {
                $hits[] = ['score' => $score, 'item' => ['type' => 'project', 'id' => $p['id'], 'title' => $p['name'], 'subtitle' => implode(' · ', array_filter([$p['clientName'], PROJECT_STAGE_LABELS[$p['stage']] ?? $p['stage']])), 'badge' => $p['stage']]];
            }
            foreach ($p['tasks'] ?? [] as $t) {
                $s = search_score($tokens, (string) $t['title'], $p['name']);
                if ($s > 0) {
                    $taskHits[] = ['score' => $s, 'item' => ['type' => 'task', 'id' => $t['id'], 'parentId' => $p['id'], 'title' => $t['title'], 'subtitle' => $p['name'], 'badge' => $t['status']]];
                }
            }
            foreach ($p['milestones'] ?? [] as $m) {
                $s = search_score($tokens, (string) $m['title'], $p['name']);
                if ($s > 0) {
                    $milestoneHits[] = ['score' => $s, 'item' => ['type' => 'milestone', 'id' => $m['id'], 'parentId' => $p['id'], 'title' => $m['title'], 'subtitle' => $p['name'], 'badge' => $m['status']]];
                }
            }
        }
        $groups['project'] = search_take($hits, $cap);

        $hits = [];
        foreach ($state['proposals'] as $p) {
            if ($over()) {
                break;
            }
            $score = search_score($tokens, trim($p['number'] . ' ' . $p['title']), $p['clientName'] . ' ' . $p['clientCompany'] . ' ' . $p['clientEmail']);
            if ($score > 0) {
                $hits[] = ['score' => $score, 'item' => ['type' => 'proposal', 'id' => $p['id'], 'title' => trim($p['number'] . ' ' . $p['title']), 'subtitle' => $p['clientCompany'] ?: $p['clientName'], 'badge' => $p['status']]];
            }
        }
        $groups['proposal'] = search_take($hits, $cap);

        $hits = [];
        foreach ($state['invoices'] as $i) {
            if ($over()) {
                break;
            }
            $number = (string) ($i['number'] ?? '');
            $title = $number !== '' ? 'Fattura ' . $number : 'Fattura (draft)';
            $client = (string) ($i['client']['name'] ?? '');
            $score = search_score($tokens, $title, $client);
            if ($score > 0) {
                $hits[] = ['score' => $score, 'item' => ['type' => 'invoice', 'id' => $i['id'], 'title' => $title, 'subtitle' => $client, 'badge' => $i['status']]];
            }
        }
        $groups['invoice'] = search_take($hits, $cap);

        $groups['task'] = search_take($taskHits, $cap);
        $groups['milestone'] = search_take($milestoneHits, min($cap, 3));

        $hits = [];
        foreach ($state['inbox'] as $q) {
            if ($over()) {
                break;
            }
            $score = search_score($tokens, $q['name'], ($q['company'] ?? '') . ' ' . $q['email'] . ' ' . ($q['projectType'] ?? ''));
            if ($score > 0) {
                $hits[] = ['score' => $score, 'item' => ['type' => 'inbox', 'id' => $q['id'], 'title' => $q['name'], 'subtitle' => implode(' · ', array_filter([$q['company'] ?? '', $q['projectType'] ?? ''])), 'badge' => $q['status']]];
            }
        }
        $groups['inbox'] = search_take($hits, $cap);

        $out = [];
        foreach ($groups as $type => $items) {
            if ($items) {
                $out[] = ['type' => $type, 'items' => $items];
            }
        }
        return ['groups' => $out, 'truncated' => $truncated, 'minLength' => SEARCH_MIN_LENGTH];
    },
]);
