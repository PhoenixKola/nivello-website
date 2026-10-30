<?php
declare(strict_types=1);

if (!defined('NIVELLO_ADMIN')) {
    http_response_code(404);
    exit;
}

/*
 * Invoice ↔ payment reconciliation. Nothing here is stored: balances are always derived from the two
 * source records, so a payment can never be counted twice.
 *
 *  - A project payment (money actually received) may point at ONE invoice through `linkedInvoiceId`,
 *    or stay unallocated (null). One invoice may have many linked payments (partial payments).
 *  - Invoice received = sum of linked payments in the invoice's own currency. Remaining = total − received.
 *  - An invoice marked "paid" without payment records (legacy data, or marked paid without recording the
 *    payment) is shown as settled "without payment record". That settled amount is never added to the
 *    project's received totals, so it can never double count.
 *  - Different currencies are never converted: a payment can only settle an invoice in the same currency.
 */

const RECONCILABLE_STATUSES = ['ready', 'issued', 'paid'];

function reconcile_today(): string
{
    return gmdate('Y-m-d');
}

/** Payments (from the invoice's project) allocated to this invoice. */
function invoice_linked_payments(array $state, array $invoice): array
{
    $out = [];
    foreach ($state['projects'] ?? [] as $project) {
        foreach ($project['payments'] ?? [] as $payment) {
            if (($payment['linkedInvoiceId'] ?? null) === ($invoice['id'] ?? '')) {
                $out[] = $payment + ['projectId' => $project['id']];
            }
        }
    }
    usort($out, fn ($a, $b) => [$a['date'] ?? '', $a['createdAt'] ?? ''] <=> [$b['date'] ?? '', $b['createdAt'] ?? '']);
    return $out;
}

/** Amount received against an invoice, in cents, counting only payments in the invoice's currency. */
function invoice_received(array $payments, string $currency, ?string $exceptPaymentId = null): int
{
    $sum = 0;
    foreach ($payments as $payment) {
        if (($payment['id'] ?? null) !== $exceptPaymentId && ($payment['currency'] ?? $currency) === $currency) {
            $sum += (int) $payment['amount'];
        }
    }
    return $sum;
}

/**
 * Balance of one invoice. paymentStatus: unpaid | partial | paid, or null for drafts and cancelled
 * invoices (which have no receivable).
 */
function invoice_balance(array $state, array $invoice, ?string $today = null): array
{
    $today ??= reconcile_today();
    $status = $invoice['status'] ?? 'draft';
    $currency = (string) ($invoice['currency'] ?? 'EUR');
    $total = (int) ($invoice['totals']['total'] ?? 0);
    $payments = invoice_linked_payments($state, $invoice);
    $received = invoice_received($payments, $currency);
    $foreign = count(array_filter($payments, fn ($p) => ($p['currency'] ?? $currency) !== $currency));
    $active = in_array($status, RECONCILABLE_STATUSES, true);
    $settled = $status === 'paid' || ($active && $total > 0 && $received >= $total);
    $unrecorded = $status === 'paid' ? max(0, $total - $received) : 0;
    $remaining = $active ? ($settled ? 0 : max(0, $total - $received)) : 0;
    $paymentStatus = null;
    if ($active) {
        $paymentStatus = $settled ? 'paid' : ($received > 0 ? 'partial' : 'unpaid');
    }
    $dueDate = $invoice['dueDate'] ?? null;
    return [
        'currency' => $currency,
        'total' => $total,
        'received' => $received,
        'remaining' => $remaining,
        'paymentStatus' => $paymentStatus,
        'overdue' => $active && !$settled && $dueDate !== null && $dueDate < $today,
        'paidWithoutRecord' => $unrecorded,
        'overpaid' => $received > $total && $total > 0,
        'paymentCount' => count($payments),
        'foreignPaymentCount' => $foreign,
    ];
}

/** Refuses allocating more than the invoice total unless the user confirmed it explicitly. */
function guard_invoice_allocation(array $state, array $invoice, int $amount, ?string $exceptPaymentId, bool $confirmed): void
{
    $payments = invoice_linked_payments($state, $invoice);
    $currency = (string) ($invoice['currency'] ?? 'EUR');
    $after = invoice_received($payments, $currency, $exceptPaymentId) + $amount;
    $total = (int) ($invoice['totals']['total'] ?? 0);
    if ($total > 0 && $after > $total && !$confirmed) {
        throw new ApiError('INVOICE_OVERPAYMENT', 'These payments would exceed the invoice total of ' . money_label($total, $currency) . ' (received would be ' . money_label($after, $currency) . '). Confirm to allocate anyway.', 409, ['total' => $total, 'receivedAfter' => $after]);
    }
}

/** Checks that a payment may be allocated to an invoice; throws a 422 with a plain reason otherwise. */
function assert_allocatable(array $project, array $invoice, string $paymentCurrency): void
{
    if (($invoice['projectId'] ?? null) !== $project['id']) {
        throw new ApiError('VALIDATION_ERROR', 'The linked invoice does not belong to this project.', 422);
    }
    if (!in_array($invoice['status'] ?? 'draft', RECONCILABLE_STATUSES, true)) {
        throw new ApiError('VALIDATION_ERROR', 'Payments can only be allocated to finalized invoices (not drafts or cancelled ones).', 422);
    }
    if (($invoice['currency'] ?? 'EUR') !== $paymentCurrency) {
        throw new ApiError('CURRENCY_MISMATCH', 'This payment is in ' . $paymentCurrency . ' but the invoice is in ' . ($invoice['currency'] ?? 'EUR') . '. Nivello never converts currencies, so it cannot be allocated.', 422);
    }
}

/** Reconciliation overview of a project: balances per invoice, unallocated money and warnings. */
function project_reconciliation(array $state, array $project): array
{
    $today = reconcile_today();
    $invoices = [];
    $byId = [];
    foreach ($state['invoices'] ?? [] as $invoice) {
        if (($invoice['projectId'] ?? null) !== $project['id']) {
            continue;
        }
        $byId[$invoice['id']] = $invoice;
        if (!in_array($invoice['status'] ?? 'draft', RECONCILABLE_STATUSES, true)) {
            continue;
        }
        $invoices[] = ['id' => $invoice['id'], 'number' => $invoice['number'] ?? null, 'status' => $invoice['status'], 'dueDate' => $invoice['dueDate'] ?? null] + invoice_balance($state, $invoice, $today);
    }
    $unallocated = 0;
    $allocated = 0;
    $warnings = [];
    $seen = [];
    foreach ($project['payments'] ?? [] as $payment) {
        $currency = $payment['currency'] ?? $project['currency'];
        $link = $payment['linkedInvoiceId'] ?? null;
        if ($currency === $project['currency']) {
            if ($link === null) {
                $unallocated += $payment['amount'];
            } else {
                $allocated += $payment['amount'];
            }
        }
        $signature = implode('|', [$payment['amount'], $payment['date'] ?? '', $payment['method'] ?? '', $link ?? '']);
        $seen[$signature][] = $payment['id'];
        if ($link !== null) {
            $invoice = $byId[$link] ?? null;
            if ($invoice === null || !in_array($invoice['status'] ?? 'draft', RECONCILABLE_STATUSES, true)) {
                $warnings[] = ['code' => 'PAYMENT_LINK_INVALID', 'paymentId' => $payment['id'], 'message' => 'A payment points at an invoice that is missing, a draft or cancelled. Unlink or re-allocate it.'];
            } elseif (($invoice['currency'] ?? 'EUR') !== $currency) {
                $warnings[] = ['code' => 'PAYMENT_CURRENCY_MISMATCH', 'paymentId' => $payment['id'], 'message' => 'A payment in ' . $currency . ' is linked to an invoice in ' . $invoice['currency'] . '; it is not counted against that invoice.'];
            }
        }
    }
    foreach ($seen as $ids) {
        if (count($ids) > 1) {
            $warnings[] = ['code' => 'POSSIBLE_DUPLICATE_PAYMENT', 'paymentIds' => $ids, 'message' => count($ids) . ' payments share the same amount, date, method and invoice. Check this is not a double entry.'];
        }
    }
    foreach ($invoices as $row) {
        if ($row['overpaid']) {
            $warnings[] = ['code' => 'INVOICE_OVERPAID', 'invoiceId' => $row['id'], 'message' => 'Fattura ' . ($row['number'] ?? '') . ' has more allocated payments than its total.'];
        }
        if ($row['paidWithoutRecord'] > 0) {
            $warnings[] = ['code' => 'PAID_WITHOUT_RECORD', 'invoiceId' => $row['id'], 'message' => 'Fattura ' . ($row['number'] ?? '') . ' is marked paid but ' . money_label($row['paidWithoutRecord'], $row['currency']) . ' has no payment record. It is not counted in the project payments.'];
        }
    }
    $perCurrency = [];
    foreach ($invoices as $row) {
        $c = &$perCurrency[$row['currency']];
        $c ??= ['invoiced' => 0, 'received' => 0, 'remaining' => 0, 'overdue' => 0];
        $c['invoiced'] += $row['total'];
        $c['received'] += min($row['received'], $row['total']);
        $c['remaining'] += $row['remaining'];
        $c['overdue'] += $row['overdue'] ? $row['remaining'] : 0;
        unset($c);
    }
    return [
        'invoices' => $invoices,
        'allocatedPaid' => $allocated,
        'unallocatedPaid' => $unallocated,
        'currencies' => $perCurrency,
        'warnings' => $warnings,
    ];
}

/** Receivables across all invoices, per currency: what is unpaid, partially paid and overdue. */
function receivables_summary(array $state): array
{
    $today = reconcile_today();
    $out = [];
    foreach ($state['invoices'] ?? [] as $invoice) {
        $b = invoice_balance($state, $invoice, $today);
        if ($b['paymentStatus'] === null || $b['paymentStatus'] === 'paid') {
            continue;
        }
        $c = &$out[$b['currency']];
        $c ??= ['count' => 0, 'remaining' => 0, 'overdueCount' => 0, 'overdueRemaining' => 0, 'partialCount' => 0];
        $c['count']++;
        $c['remaining'] += $b['remaining'];
        $c['partialCount'] += $b['paymentStatus'] === 'partial' ? 1 : 0;
        if ($b['overdue']) {
            $c['overdueCount']++;
            $c['overdueRemaining'] += $b['remaining'];
        }
        unset($c);
    }
    return $out;
}
