<?php

namespace Modules\Mobility\Libraries;

use Modules\Paymethod\Controllers\Api\Paymentgateway;

/**
 * The life of a car, train or pass booking:
 *
 *   pending   created with a firm price; stock (car, seat) is held for hold_minutes while the customer pays
 *   new       needs a price from us first (flights, a driver with no published rate)
 *   quoted    admin set the price and sent a pay link (email + WhatsApp)
 *   confirmed paid online (Finivex): the payment confirms it, no phone call needed
 *   completed the trip or pass is done
 *   cancelled not paid in time, or cancelled by admin/partner (paid ones become refund_due)
 *
 * payment_status: unpaid | paid | refund_due | refunded
 */
class Bookings
{
    /** Rows that hold stock: paid, or waiting for payment and still inside their hold. */
    public const HOLDING_SQL = "(status IN ('confirmed','completed') OR (status IN ('pending','quoted') AND hold_until > NOW()))";

    private $db;

    public function __construct()
    {
        $this->db = \Config\Database::connect();
    }

    /** Unpaid holds that ran out are released (called before every stock check). */
    public function expireHolds(): void
    {
        $this->db->query("UPDATE mobility_requests SET status = 'cancelled', cancel_reason = 'Not paid in time', updated_at = NOW()
            WHERE status = 'pending' AND payment_status = 'unpaid' AND hold_until IS NOT NULL AND hold_until < NOW()");
        // Paid bookings whose last day has passed are done; the partner's share becomes payable.
        $this->db->query("UPDATE mobility_requests SET status = 'completed', updated_at = NOW()
            WHERE status = 'confirmed' AND payment_status = 'paid' AND deleted_at IS NULL
              AND LEFT(COALESCE(JSON_UNQUOTE(JSON_EXTRACT(details, '$.end')), JSON_UNQUOTE(JSON_EXTRACT(details, '$.to')),
                  JSON_UNQUOTE(JSON_EXTRACT(details, '$.date')), JSON_UNQUOTE(JSON_EXTRACT(details, '$.start'))), 10) < CURDATE()");
    }

    public function find(string $ref): ?object
    {
        return $this->db->table('mobility_requests')->where('ref', strtoupper($ref))->where('deleted_at', null)->get()->getRow();
    }

    /** How many units of a car are taken for any moment between $from and $to. */
    public function carUnitsTaken(int $carId, int $from, int $to, ?string $exceptRef = null): int
    {
        $sql = "SELECT COUNT(*) n FROM mobility_requests WHERE kind = 'car' AND deleted_at IS NULL AND " . self::HOLDING_SQL . "
              AND CAST(JSON_UNQUOTE(JSON_EXTRACT(details, '$.car_id')) AS UNSIGNED) = ?
              AND JSON_UNQUOTE(JSON_EXTRACT(details, '$.from')) < ? AND JSON_UNQUOTE(JSON_EXTRACT(details, '$.to')) > ?";
        $args = [$carId, date('Y-m-d H:i', $to), date('Y-m-d H:i', $from)];
        if ($exceptRef) { $sql .= ' AND ref <> ?'; $args[] = $exceptRef; }
        return (int) $this->db->query($sql, $args)->getRow()->n;
    }

    /** What the customer pays now. */
    public static function due(object $r): float
    {
        return round((float) ($r->quote !== null ? $r->quote : $r->estimate), 2);
    }

    public static function payable(object $r): bool
    {
        if ($r->payment_status !== 'unpaid' || self::due($r) <= 0) return false;
        if ($r->status === 'quoted') return true;
        return $r->status === 'pending' && $r->hold_until && strtotime($r->hold_until) > time();
    }

    /**
     * Finivex checkout link for a booking. Returns [url|null, error|null].
     */
    public function checkout(object $r, ?string $callback): array
    {
        if (!self::payable($r)) {
            if ($r->payment_status !== 'unpaid') return [null, 'This booking is already paid'];
            if ($r->status === 'new') return [null, 'We are still preparing your price. We will send you a payment link by WhatsApp and email.'];
            return [null, 'This booking can no longer be paid. Please book again.'];
        }
        $pg = new Paymentgateway();
        $res = $pg->onlinePayment([
            'total_amount' => self::due($r),
            'tran_id'      => $r->ref,
            'callback_url' => $callback,
            'name'         => 'Bus263 booking ' . $r->ref,
            'description'  => mb_substr($r->summary, 0, 250),
            'cus_name'     => $r->customer_name,
            'cus_email'    => $r->email,
            'cus_phone'    => $r->phone,
        ]);
        return ($res['status'] ?? '') === 'success' ? [$res['data']['url'], null] : [null, $res['message'] ?? 'Could not start the payment'];
    }

    /** Partner that fulfils a booking: the commute/city pass operator or the car's owner. */
    public function providerFor(object $r): ?int
    {
        $d = json_decode((string) $r->details, true) ?: [];
        if ($r->kind === 'pass' && !empty($d['routes'])) {
            // route pass: the routes' operator, when one runs them all
            $ops = array_unique(array_map(fn ($x) => (int) $x->operator_id, $this->db->table('mobility_city_routes')->select('operator_id')->whereIn('id', array_map('intval', (array) $d['routes']))->get()->getResult()));
            return count($ops) === 1 && $ops[0] ? $ops[0] : null;
        }
        if ($r->kind === 'pass' && !empty($d['pass_id'])) {
            $p = $this->db->table('mobility_passes')->select('operator_id')->where('id', (int) $d['pass_id'])->get()->getRow();
            return $p && $p->operator_id ? (int) $p->operator_id : null;
        }
        if ($r->kind === 'car' && !empty($d['car_id'])) {
            $c = $this->db->table('mobility_cars')->select('operator_id')->where('id', (int) $d['car_id'])->get()->getRow();
            return $c && $c->operator_id ? (int) $c->operator_id : null;
        }
        return null;
    }

    /**
     * Payment received (Finivex return or webhook). Safe to call twice. Returns [ok, message].
     */
    /** $customer false: the customer gets this booking on another receipt (Bus + Car e-ticket), so only the partner and admin are told. */
    public function markPaid(string $ref, float $amount, array $meta = [], bool $customer = true): array
    {
        $r = $this->find($ref);
        if (!$r) return [false, 'Unknown booking'];
        if (in_array($r->payment_status, ['paid', 'refund_due', 'refunded'], true)) return [true, 'Already paid'];
        $due = self::due($r);
        if ($amount + 0.01 < $due) {
            log_message('error', "Underpayment for $ref: paid $amount, due $due");
            return [false, 'Amount paid does not match the booking'];
        }

        $provider = $this->providerFor($r);
        $det = json_decode((string) $r->details, true) ?: [];
        // Bus keeps the booking fee added at checkout; the partner gets the rest (older bookings: % commission)
        $commission = $provider ? round(isset($det['markup']) ? min($due, (float) $det['markup']) : $due * AppSettings::commissionPct() / 100, 2) : $due;
        $share = $provider ? round($due - $commission, 2) : null;
        // Paid after the hold ran out (slow mobile money): keep the money and the booking; admin checks stock.
        $late = $r->status === 'cancelled';

        $this->db->table('mobility_requests')->where('id', $r->id)->update([
            'status' => 'confirmed', 'payment_status' => 'paid', 'paid_amount' => $amount, 'paid_at' => date('Y-m-d H:i:s'),
            'payment_ref' => $meta['reference'] ?? null, 'provider_id' => $provider, 'commission' => $commission, 'provider_share' => $share,
            'cancel_reason' => null, 'admin_note' => $late ? trim(($r->admin_note ?? '') . "\nPaid after the hold expired: check availability.") : $r->admin_note,
            'updated_at' => date('Y-m-d H:i:s'),
        ]);
        if (function_exists('accoutTranjection')) {
            try { accoutTranjection('income', ucfirst($r->kind) . ' booking (' . $r->ref . ')', $amount, 0); } catch (\Throwable $e) {}
        }

        $r = $this->find($ref);
        $this->notifyPaid($r, $late, $customer);
        return [true, 'Payment successful'];
    }

    public function trackUrl(object $r): string
    {
        return AppSettings::siteUrl() . '/track-request?ref=' . rawurlencode($r->ref);
    }

    private function lines(object $r): array
    {
        $d = json_decode((string) $r->details, true) ?: [];
        $l = [['Reference', $r->ref], ['Booking', $r->summary]];
        if (!empty($d['pickup']) && $r->kind === 'pass') $l[] = ['Pick-up', $d['pickup']];
        if ($r->kind === 'car' && !empty($d['deposit'])) $l[] = ['Refundable deposit', '$' . number_format((float) $d['deposit'], 2) . ', paid to the car company at pick-up (not to Bus263)'];
        return $l;
    }

    private function partner(?int $id): ?object
    {
        return $id ? $this->db->table('pass_operators')->where('id', $id)->get()->getRow() : null;
    }

    public function notifyPaid(object $r, bool $late = false, bool $customer = true): void
    {
        $paid = '$' . number_format((float) $r->paid_amount, 2);
        $first = explode(' ', trim($r->customer_name))[0];
        $track = $this->trackUrl($r);
        $p = $this->partner($r->provider_id ? (int) $r->provider_id : null);

        $lines = array_merge($this->lines($r), [['Paid', $paid]]);
        if ($p) $lines[] = ['Your driver / company', $p->name . ' · ' . $p->phone];
        if ($customer) {
            Notify::email((string) $r->email, "Booking {$r->ref} is confirmed", 'Your booking is confirmed',
                "Hi $first, thank you. We have received your payment and your booking is confirmed.", $lines, ['View your booking', $track], 'booking_confirmed', $r->ref);
            Notify::whatsapp($r->phone, 'booking_confirmed', [$first, $r->ref, $r->summary, $paid, $track], $r->ref);
        }

        if ($p) {
            $share = '$' . number_format((float) $r->provider_share, 2);
            $dash = AppSettings::siteUrl() . '/operators';
            Notify::whatsapp($p->phone, 'partner_new_sale', [$r->ref, $r->summary, $r->customer_name, $r->phone, $share, $dash], $r->ref);
            Notify::email((string) $p->email, "New paid booking {$r->ref}", 'You have a new booking', 'A customer has booked and paid. Please contact them to arrange the pick-up.',
                array_merge($this->lines($r), [['Customer', $r->customer_name], ['Phone', $r->phone], ['Paid', $paid], ['Your share', $share]]), ['Open your dashboard', $dash], 'partner_new_sale', $r->ref);
        }
        Notify::admin(($late ? 'LATE payment: ' : 'Paid: ') . $r->ref, "{$r->ref} paid $paid: {$r->summary}" . ($late ? ' (paid after the hold expired, check availability)' : ''),
            $lines, $r->ref, rtrim(base_url(), '/') . '/modules/backend/mobility/requests/' . $r->id);
    }

    /** Admin priced a request: send the pay link by email and WhatsApp. */
    public function sendQuote(object $r): void
    {
        $first = explode(' ', trim($r->customer_name))[0];
        $amount = '$' . number_format(self::due($r), 2);
        $track = $this->trackUrl($r);
        Notify::email((string) $r->email, "Your price for {$r->ref}", 'Your booking is ready to pay',
            "Hi $first, here is your price. Pay online to confirm the booking.", array_merge($this->lines($r), [['Price', $amount]]), ['Pay ' . $amount, $track], 'payment_request', $r->ref);
        Notify::whatsapp($r->phone, 'payment_request', [$first, $r->ref, $r->summary, $amount, $track], $r->ref);
    }

    /** Cancel a booking. Paid ones are marked refund_due so admin refunds them. */
    public function cancel(object $r, string $reason, string $by = 'admin'): void
    {
        $paid = $r->payment_status === 'paid';
        $this->db->table('mobility_requests')->where('id', $r->id)->update([
            'status' => 'cancelled', 'cancel_reason' => mb_substr($reason, 0, 255),
            'payment_status' => $paid ? 'refund_due' : $r->payment_status, 'updated_at' => date('Y-m-d H:i:s'),
        ]);
        $first = explode(' ', trim($r->customer_name))[0];
        $next = $paid ? 'Your payment of $' . number_format((float) $r->paid_amount, 2) . ' will be refunded in full, usually within 3 working days.' : 'You have not been charged.';
        Notify::email((string) $r->email, "Booking {$r->ref} cancelled", 'Your booking was cancelled', "Hi $first, booking {$r->ref} has been cancelled. Reason: $reason. $next", $this->lines($r), null, 'booking_cancelled', $r->ref);
        Notify::whatsapp($r->phone, 'booking_cancelled', [$first, $r->ref, $reason, $next], $r->ref);
        if ($paid) {
            Notify::admin("Refund due: {$r->ref}", "{$r->ref} was cancelled by $by after payment. Refund $" . number_format((float) $r->paid_amount, 2) . " to {$r->customer_name} ({$r->phone}). Reason: $reason", [], $r->ref,
                rtrim(base_url(), '/') . '/modules/backend/mobility/requests/' . $r->id);
        }
    }

    /** Money a partner has: on the way (trip not done yet), earned (done), paid out, and owed now. */
    public function partnerMoney(int $operatorId): array
    {
        $q = fn (string $sql) => (float) $this->db->query($sql, [$operatorId])->getRow()->s;
        $base = "FROM mobility_requests WHERE provider_id = ? AND payment_status = 'paid' AND deleted_at IS NULL";
        $sales = $q("SELECT COALESCE(SUM(COALESCE(provider_share, paid_amount)),0) s $base");
        $upcoming = $q("SELECT COALESCE(SUM(provider_share),0) s $base AND status = 'confirmed'");
        $earned = $q("SELECT COALESCE(SUM(provider_share),0) s $base AND status = 'completed'");
        $paid = $q('SELECT COALESCE(SUM(amount),0) s FROM partner_payouts WHERE operator_id = ?');
        return ['sales' => round($sales, 2), 'upcoming' => round($upcoming, 2), 'earned' => round($earned, 2), 'paid_out' => round($paid, 2), 'owed' => round($earned - $paid, 2), 'payout_fees' => null];
    }
}
