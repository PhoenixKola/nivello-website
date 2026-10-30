<?php
declare(strict_types=1);

if (!defined('NIVELLO_ADMIN')) {
    http_response_code(404);
    exit;
}

require_once __DIR__ . '/_ops.php';
require_once __DIR__ . '/_reconcile.php';

/* Project payments received from the client. Internal operational tracking, not accounting. */

const PAYMENT_METHODS = ['', 'bank_transfer', 'card', 'cash', 'paypal', 'other'];

/** Validated payment fields; the amount is cents and must be positive. */
function payment_input(array $state, array $project, array $in, array $current = []): array
{
    $now = now_iso();
    $amount = v_money($in['amount'] ?? null, 'Amount');
    if ($amount <= 0) {
        throw new ApiError('VALIDATION_ERROR', 'The amount must be greater than zero.', 422);
    }
    // The allocation is kept unless the request names one; a changed allocation must be valid.
    $invoiceId = array_key_exists('linkedInvoiceId', $in) ? ($in['linkedInvoiceId'] ?? null) : ($current['linkedInvoiceId'] ?? null);
    if ($invoiceId !== null && $invoiceId !== '') {
        $invoiceId = v_id($invoiceId, 'inv', 'Invoice');
        $invoice = ops_find($state, 'invoices', $invoiceId);
        if (!$invoice) {
            throw new ApiError('VALIDATION_ERROR', 'The linked invoice does not exist.', 422);
        }
        if ($invoiceId !== ($current['linkedInvoiceId'] ?? null)) {
            assert_allocatable($project, $invoice, $project['currency']);
        }
    } else {
        $invoiceId = null;
    }
    return array_replace([
        'id' => new_id('pay'), 'createdAt' => $now, 'recordedByUserId' => current_admin()['id'] ?? null,
    ], $current, [
        'amount' => $amount,
        'currency' => $project['currency'],
        'date' => v_date($in['date'] ?? null, 'Payment date') ?? throw new ApiError('VALIDATION_ERROR', 'Payment date is required.', 422),
        'method' => v_enum($in['method'] ?? '', 'Payment method', PAYMENT_METHODS),
        'reference' => v_string($in['reference'] ?? '', 'Reference', 120),
        'note' => v_string($in['note'] ?? '', 'Note', 500),
        'linkedInvoiceId' => $invoiceId,
        'updatedAt' => $now,
    ]);
}

/** Refuses an overpayment unless explicitly confirmed, so it is never hidden silently. */
function guard_overpayment(array $state, array $project, int $paidAfter, bool $confirmed): void
{
    $finance = project_finance($state, $project);
    if ($finance['contracted'] !== null && $paidAfter > $finance['contracted'] && !$confirmed) {
        throw new ApiError('OVERPAYMENT', 'This payment would exceed the contracted value of ' . money_label($finance['contracted'], $project['currency']) . '. Confirm to record it anyway.', 409, ['contracted' => $finance['contracted'], 'paidAfter' => $paidAfter]);
    }
}

/** Refuses allocating beyond the invoice total unless confirmed; no-op for unallocated payments. */
function guard_payment_allocation(array $state, array $payment, ?string $exceptPaymentId, bool $confirmed): void
{
    $invoiceId = $payment['linkedInvoiceId'] ?? null;
    if ($invoiceId === null) {
        return;
    }
    $invoice = ops_find($state, 'invoices', $invoiceId);
    if ($invoice) {
        guard_invoice_allocation($state, $invoice, (int) $payment['amount'], $exceptPaymentId, $confirmed);
    }
}

function invoice_label(array $state, ?string $invoiceId): string
{
    $invoice = $invoiceId !== null ? ops_find($state, 'invoices', $invoiceId) : null;
    return $invoice ? 'Fattura ' . ($invoice['number'] ?? 'draft') : 'no invoice';
}

/** Sets or clears which invoice a received payment settles. Atomic with the surrounding mutate(). */
function allocate_project_payment(array &$state, int $pi, string $paymentId, ?string $invoiceId, bool $confirmOverpayment): void
{
    $payments = $state['projects'][$pi]['payments'] ?? [];
    $index = -1;
    foreach ($payments as $i => $candidate) {
        if (($candidate['id'] ?? null) === $paymentId) {
            $index = $i;
        }
    }
    if ($index < 0) {
        throw new ApiError('NOT_FOUND', 'Payment not found.', 404);
    }
    $project = $state['projects'][$pi];
    $before = $payments[$index];
    $after = $before;
    $after['linkedInvoiceId'] = null;
    if ($invoiceId !== null && $invoiceId !== '') {
        $invoiceId = v_id($invoiceId, 'inv', 'Invoice');
        $invoice = ops_find($state, 'invoices', $invoiceId);
        if (!$invoice) {
            throw new ApiError('VALIDATION_ERROR', 'The invoice does not exist.', 422);
        }
        assert_allocatable($project, $invoice, $before['currency'] ?? $project['currency']);
        $after['linkedInvoiceId'] = $invoiceId;
        guard_payment_allocation($state, $after, $paymentId, $confirmOverpayment);
    }
    if (($before['linkedInvoiceId'] ?? null) === $after['linkedInvoiceId']) {
        return;
    }
    $after['updatedAt'] = now_iso();
    $state['projects'][$pi]['payments'][$index] = $after;
    $state['projects'][$pi]['updatedAt'] = now_iso();
    $amount = money_label((int) $before['amount'], $before['currency'] ?? $project['currency']);
    $message = $after['linkedInvoiceId'] !== null
        ? 'Payment ' . $amount . ' allocated to ' . invoice_label($state, $after['linkedInvoiceId']) . (($before['linkedInvoiceId'] ?? null) !== null ? ' (was ' . invoice_label($state, $before['linkedInvoiceId']) . ')' : '')
        : 'Payment ' . $amount . ' unallocated from ' . invoice_label($state, $before['linkedInvoiceId'] ?? null);
    $meta = ['paymentId' => $paymentId, 'amount' => $before['amount'], 'from' => $before['linkedInvoiceId'] ?? null, 'to' => $after['linkedInvoiceId']];
    add_ops_activity($state, 'project', $project['id'], 'payment_allocated', $message, $meta);
    foreach (array_unique(array_filter([$before['linkedInvoiceId'] ?? null, $after['linkedInvoiceId']])) as $affected) {
        add_ops_activity($state, 'invoice', $affected, 'payment_allocated', $message, $meta);
    }
}

function money_label(int $cents, string $currency): string
{
    $symbol = ['EUR' => '€', 'USD' => '$', 'GBP' => '£', 'CHF' => 'CHF '][$currency] ?? $currency . ' ';
    return $symbol . number_format($cents / 100, 2, ',', '.');
}

function payments_total(array $payments, ?string $exceptId = null): int
{
    return array_sum(array_map(fn ($p) => $p['id'] === $exceptId ? 0 : $p['amount'], $payments));
}

/**
 * Records a payment once per request id (double clicks and retries return the same result).
 * Shared by the Finance tab and "mark invoice paid".
 */
function record_project_payment(array &$state, int $pi, array $in, ?string $requestId, bool $confirmOverpayment): array
{
    $project = &$state['projects'][$pi];
    $project['payments'] ??= [];
    $project['paymentRequests'] ??= [];
    // A retry returns the payment it created; if that payment was since deleted, the request is new again.
    $known = $requestId !== null ? ($project['paymentRequests'][$requestId] ?? null) : null;
    if ($known !== null && array_filter($project['payments'], fn ($p) => ($p['id'] ?? null) === $known)) {
        return ['duplicate' => true, 'paymentId' => $project['paymentRequests'][$requestId]];
    }
    $payment = payment_input($state, $project, $in);
    guard_overpayment($state, $project, payments_total($project['payments']) + $payment['amount'], $confirmOverpayment);
    guard_payment_allocation($state, $payment, null, $confirmOverpayment);
    $project['payments'][] = $payment;
    if ($requestId !== null) {
        $project['paymentRequests'][$requestId] = $payment['id'];
        $project['paymentRequests'] = array_slice($project['paymentRequests'], -50, null, true);
    }
    $project['updatedAt'] = now_iso();
    add_ops_activity($state, 'project', $project['id'], 'payment_recorded', 'Payment recorded: ' . money_label($payment['amount'], $payment['currency']) . ($payment['linkedInvoiceId'] !== null ? ' for ' . invoice_label($state, $payment['linkedInvoiceId']) : ' (unallocated)'), ['paymentId' => $payment['id'], 'amount' => $payment['amount'], 'invoiceId' => $payment['linkedInvoiceId']]);
    if ($payment['linkedInvoiceId'] !== null) {
        add_ops_activity($state, 'invoice', $payment['linkedInvoiceId'], 'payment_recorded', 'Payment received: ' . money_label($payment['amount'], $payment['currency']), ['paymentId' => $payment['id'], 'amount' => $payment['amount']]);
    }
    return ['duplicate' => false, 'paymentId' => $payment['id']];
}

function v_request_id(mixed $value): ?string
{
    if ($value === null || $value === '') {
        return null;
    }
    if (!is_string($value) || !preg_match('/^[A-Za-z0-9-]{8,64}$/', $value)) {
        throw new ApiError('VALIDATION_ERROR', 'Invalid request id.', 422);
    }
    return $value;
}
