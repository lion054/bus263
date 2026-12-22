<?php

namespace Modules\Mobility\Libraries;

use Modules\Business\Libraries\LiveSeats;

/**
 * Travel reminders by email and WhatsApp, sent by `php spark notify:reminders` every hour:
 *  - bus tickets: the day before (24h to 6h before departure) and again 3 hours before boarding;
 *  - trains and car hire: the day before;
 *  - passes and transfers: the day before they start.
 * Only paid, not cancelled bookings. Each reminder goes once per booking (notification_log). A booking made
 * within 6 hours of a reminder window skips that reminder: the confirmation they just got says the same.
 */
class Reminders
{
    private $db;
    public array $log = [];

    private const DAY = ['from' => 24 * 60, 'to' => 6 * 60];   // minutes before departure
    private const SOON = ['from' => 3 * 60, 'to' => 30];

    public function __construct()
    {
        $this->db = \Config\Database::connect();
    }

    public function run(bool $send = true, ?int $now = null): array
    {
        $now = $now ?? time();
        $this->log = [];
        $this->busTickets($now, $send);
        $this->bookings($now, $send);
        return $this->log;
    }

    // ------------------------------------------------------------------ bus tickets

    private function busTickets(int $now, bool $send): void
    {
        $rows = $this->db->query(
            "SELECT t.booking_id, MIN(t.id) id, t.trip_id, t.pick_location_id, t.drop_location_id, t.pick_stand_id, t.passanger_id, DATE(t.journeydata) day,
                    GROUP_CONCAT(t.seatnumber SEPARATOR ',') seats, SUM(CAST(t.totalseat AS UNSIGNED)) n, MAX(t.passenger_name) pname, MAX(t.passenger_phone) pphone, MIN(t.created_at) booked
             FROM tickets t
             WHERE t.payment_status = 'paid' AND (t.cancel_status IS NULL OR t.cancel_status IN ('', '0')) AND t.deleted_at IS NULL AND (t.refund IS NULL OR t.refund IN ('', '0'))
               AND t.journeydata BETWEEN ? AND ?
             GROUP BY t.booking_id, t.trip_id, t.pick_location_id, t.drop_location_id, t.pick_stand_id, t.passanger_id, DATE(t.journeydata)",
            [date('Y-m-d', $now - 86400), date('Y-m-d 23:59:59', $now + 2 * 86400)]
        )->getResult();
        foreach ($rows as $r) {
            $dep = $this->busDeparture($r);
            if ($dep === null) continue;
            $mins = (int) floor(($dep['ts'] - $now) / 60);
            $kind = $this->window($mins, strtotime((string) $r->booked), $dep['ts']);
            if (!$kind || $this->sent($r->booking_id, $kind)) continue;

            $u = $this->db->query('SELECT u.login_email, u.login_mobile, d.first_name FROM users u LEFT JOIN user_details d ON d.user_id = u.id WHERE u.id = ?', [$r->passanger_id])->getRow();
            $first = explode(' ', trim((string) ($r->pname ?: ($u->first_name ?? ''))))[0] ?: 'there';
            $phone = (string) ($r->pphone ?: ($u->login_mobile ?? ''));
            $email = (string) ($u->login_email ?? '');
            $from = $this->place((int) $r->pick_location_id);
            $to = $this->place((int) $r->drop_location_id);
            $seats = implode(', ', array_unique(array_filter(array_map('trim', explode(',', (string) $r->seats)))));
            $when = date('D j M', $dep['ts']) . ' at ' . date('H:i', $dep['ts']);
            $site = AppSettings::siteUrl();
            $link = $site . '/ticket-tracking?booking_id=' . rawurlencode($r->booking_id);
            $board = $dep['stand'] ?: $from;
            $what = "$from → $to, {$dep['company']}";

            $this->log[] = sprintf('%s bus %s %s, %s (%s)%s', $kind === 'day' ? 'DAY ' : 'SOON', $r->booking_id, $what, $when, $mins . ' min away', $send ? '' : ' [dry run]');
            if (!$send) continue;
            $lines = [['Ticket', $r->booking_id], ['Trip', $what], ['Departs', $when], ['Board at', $board]];
            if ($seats !== '') $lines[] = ['Seat' . (str_contains($seats, ',') ? 's' : ''), $seats];
            if ($kind === 'day') {
                Notify::email($email, "Tomorrow: your bus to $to", "See you tomorrow, $first",
                    "Your bus from $from to $to leaves $when. Be at the boarding point 30 minutes early with your ID, and have your e-ticket ready on your phone.",
                    $lines, ['View my e-ticket', $link], 'reminder_day', $r->booking_id, ['eyebrow' => 'Travel reminder', 'note' => 'Plans changed? Reply to this email or WhatsApp us before departure.']);
                Notify::whatsapp($phone, 'trip_reminder', [$first, "bus $what", $when, $board, $link], $r->booking_id);
            } else {
                Notify::email($email, "Boarding soon: your bus leaves at " . date('H:i', $dep['ts']), "Your bus leaves soon, $first",
                    "Your {$dep['company']} bus to $to leaves at " . date('H:i', $dep['ts']) . " from $board. Please be there 30 minutes before, with your ID and e-ticket.",
                    $lines, ['Show my e-ticket', $link], 'reminder_soon', $r->booking_id, ['eyebrow' => 'Boarding soon']);
                Notify::whatsapp($phone, 'trip_boarding', [$first, $dep['company'], $to, date('H:i', $dep['ts']), $board, $link], $r->booking_id);
            }
        }
    }

    /** Departure at the passenger's stop: its pick-up time and stand, else the schedule plus the stop's offset. */
    private function busDeparture(object $r): ?array
    {
        $trip = $this->db->query('SELECT t.id, COALESCE(c.name, t.company_name) company, s.start_time FROM trips t LEFT JOIN coach_companies c ON c.id = t.company_id LEFT JOIN schedules s ON s.id = t.schedule_id WHERE t.id = ?', [$r->trip_id])->getRow();
        if (!$trip) return null;
        $pd = $this->db->table('pickdrops')->where('trip_id', $r->trip_id)->where('location_id', $r->pick_location_id)->where('type', 1)->where('deleted_at', null)
            ->orderBy($r->pick_stand_id ? 'stand_id = ' . (int) $r->pick_stand_id : 'id', 'DESC', false)->get(1)->getRow();
        $m = $pd ? LiveSeats::minutes((string) $pd->time) : null;
        if ($m === null) {
            $start = LiveSeats::minutes((string) $trip->start_time);
            if ($start === null) return null;
            $off = $this->db->table('trip_stop_times')->where('trip_id', $r->trip_id)->where('location_id', $r->pick_location_id)->get()->getRow();
            $m = $start + (int) ($off->offset_min ?? 0);
        }
        // journeydata is the date the passenger boards at their stop
        $ts = strtotime($r->day . ' 00:00') + ($m % 1440) * 60;
        $stand = $pd && $pd->detail ? trim(preg_replace('/^[^·]*·\s*/u', '', (string) $pd->detail)) : '';
        return ['ts' => $ts, 'company' => (string) $trip->company, 'stand' => $stand !== '' ? $stand . ', ' . $this->place((int) $r->pick_location_id) : ''];
    }

    // ------------------------------------------------------------------ trains, cars, passes

    private function bookings(int $now, bool $send): void
    {
        $rows = $this->db->table('mobility_requests')->where('payment_status', 'paid')->whereNotIn('status', ['cancelled', 'expired', 'refunded'])
            ->where('deleted_at', null)->where('created_at >=', date('Y-m-d', $now - 120 * 86400))->get()->getResult();
        foreach ($rows as $r) {
            $d = json_decode((string) $r->details, true) ?: [];
            $start = null;
            $what = $r->summary;
            if ($r->kind === 'train' && !empty($d['date'])) $start = strtotime($d['date'] . ' ' . ($d['departs'] ?? '08:00'));
            elseif ($r->kind === 'car' && !empty($d['from'])) $start = strtotime($d['from']);
            elseif ($r->kind === 'pass' && !empty($d['start'])) $start = strtotime($d['start'] . ' 06:00');
            if (!$start) continue;
            $mins = (int) floor(($start - $now) / 60);
            if ($this->window($mins, strtotime((string) ($r->paid_at ?: $r->created_at)), $start) !== 'day' || $this->sent($r->ref, 'day')) continue;

            $first = explode(' ', trim((string) $r->customer_name))[0] ?: 'there';
            $link = AppSettings::siteUrl() . '/confirmation?ref=' . rawurlencode($r->ref);
            [$subject, $title, $intro, $when] = match ($r->kind) {
                'train' => ['Tomorrow: your train', "Your train is tomorrow, $first", 'Your train leaves ' . date('D j M \a\t H:i', $start) . '. Be at the station 30 minutes early with your ID and booking reference.', date('D j M H:i', $start)],
                'car' => ['Tomorrow: your car hire', "Your car is ready tomorrow, $first", 'Pick-up is ' . date('D j M \a\t H:i', $start) . ' at ' . ($d['pickup_name'] ?? 'the pick-up point') . '. Bring your driver\'s licence and ID' . (!empty($d['deposit']) ? ', and the refundable deposit for the car company' : '') . '.', date('D j M H:i', $start)],
                default => ['Your pass starts tomorrow', "Your pass starts tomorrow, $first", 'Your ' . ($d['line'] ?? 'pass') . ' pass starts ' . date('D j M', $start) . '. Show your booking reference to the driver when you board.', date('D j M', $start)],
            };
            $this->log[] = sprintf('DAY  %s %s %s (%s)%s', $r->kind, $r->ref, $what, $when, $send ? '' : ' [dry run]');
            if (!$send) continue;
            Notify::email((string) $r->email, $subject, $title, $intro, [['Booking', $r->ref], ['What', $what], ['When', $when]], ['View my booking', $link], 'reminder_day', $r->ref, ['eyebrow' => 'Travel reminder']);
            Notify::whatsapp((string) $r->phone, 'trip_reminder', [$first, $what, $when, $r->kind === 'car' ? ($d['pickup_name'] ?? '-') : ($r->kind === 'pass' ? ($d['city'] ?? '-') : 'the station'), $link], $r->ref);
        }
    }

    // ------------------------------------------------------------------ helpers

    /** Which reminder is due $mins before departure: 'day', 'soon' or null. */
    private function window(int $mins, int|false $booked, int $dep): ?string
    {
        $bookedBefore = fn (int $minsBefore) => $booked && $booked <= $dep - $minsBefore * 60 - 6 * 3600;
        if ($mins <= self::DAY['from'] && $mins > self::DAY['to'] && $bookedBefore(self::DAY['from'])) return 'day';
        if ($mins <= self::SOON['from'] && $mins > self::SOON['to'] && $booked && $booked <= $dep - self::SOON['from'] * 60 - 1800) return 'soon';
        return null;
    }

    private function sent(string $ref, string $kind): bool
    {
        $events = $kind === 'day' ? ['reminder_day', 'trip_reminder'] : ['reminder_soon', 'trip_boarding'];
        return $this->db->table('notification_log')->where('ref', $ref)->whereIn('event', $events)->countAllResults() > 0;
    }

    private function place(int $id): string
    {
        static $names = [];
        if (!isset($names[$id])) $names[$id] = explode(',', (string) ($this->db->table('locations')->select('name')->where('id', $id)->get()->getRow()->name ?? ''))[0];
        return $names[$id];
    }
}
