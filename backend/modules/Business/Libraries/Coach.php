<?php

namespace Modules\Business\Libraries;

use Modules\Mobility\Libraries\AppSettings;
use Modules\Mobility\Libraries\Notify;

/**
 * Bus263 for Business: everything a coach company does on Bus263.
 *
 * A "route" is the set of trips that share the same ordered stops. Each departure time is
 * one trip row with its schedule, every leg (subtrips), pick-up/drop-off points (pickdrops)
 * and stop times, which is exactly what the customer search and seat maps already read,
 * so whatever an operator builds is bookable online at once.
 *
 * Money: coach_ledger, one signed row per event. Online ticket = +share (gross − commission),
 * available the day after travel. Monthly fee = −fee. Payout = −amount. Top-up = +amount.
 */
class Coach
{
    public const ROLES = [
        'owner'     => ['label' => 'Owner', 'can' => ['*']],
        'manager'   => ['label' => 'Manager', 'can' => ['dashboard', 'routes', 'fleet', 'departures', 'sell', 'board', 'money.view', 'staff.view', 'my_cashup', 'cashups']],
        'clerk'     => ['label' => 'Booking clerk', 'can' => ['dashboard', 'departures', 'sell', 'board', 'my_cashup']],
        'agent'     => ['label' => 'Agent', 'can' => ['sell', 'my_cashup']],
        'conductor' => ['label' => 'Conductor', 'can' => ['departures', 'board']],
    ];
    public const PAY_CODES = ['cash' => 'Cash', 'ecocash' => 'EcoCash', 'innbucks' => 'InnBucks', 'onemoney' => 'OneMoney', 'card' => 'Card', 'other' => 'Other'];
    public const MIN_FARE = 2.0;

    public $db;

    public function __construct()
    {
        $this->db = \Config\Database::connect();
    }

    public static function can(object $user, string $what): bool
    {
        $can = self::ROLES[$user->role]['can'] ?? [];
        return in_array('*', $can, true) || in_array($what, $can, true) || (str_contains($what, '.') && in_array(explode('.', $what)[0], $can, true));
    }

    /* ------------------------------------------------------------------ plans */

    public function plans(): array
    {
        return $this->db->table('saas_plans')->where('status', 1)->orderBy('sort')->get()->getResult();
    }

    public function plan(string $code): object
    {
        return $this->db->table('saas_plans')->where('code', $code)->get()->getRow()
            ?? $this->db->table('saas_plans')->orderBy('sort')->get()->getRow();
    }

    public static function planOut(object $p): array
    {
        return [
            'code' => $p->code, 'name' => $p->name, 'tagline' => $p->tagline, 'monthly_fee' => (float) $p->monthly_fee,
            'commission_pct' => (float) $p->commission_pct, 'staff_limit' => (int) $p->staff_limit,
            'payout_days' => array_values(array_filter(explode(',', (string) $p->payout_days))), 'branding' => (bool) $p->branding, 'priority' => (bool) $p->priority,
        ];
    }

    public function company(int $id): ?object
    {
        return $this->db->table('coach_companies')->where('id', $id)->where('deleted_at', null)->get()->getRow();
    }

    public static function slug(string $name): string
    {
        return trim(preg_replace('/[^a-z0-9]+/', '-', strtolower($name)), '-') ?: 'operator';
    }

    public function uniqueSlug(string $name, ?int $except = null): string
    {
        $base = self::slug($name);
        $slug = $base;
        for ($i = 2; ; $i++) {
            $b = $this->db->table('coach_companies')->where('slug', $slug);
            if ($except) $b->where('id <>', $except);
            if (!$b->countAllResults()) return $slug;
            $slug = "$base-$i";
        }
    }

    /** Hide or show everything a company sells (suspension, approval). */
    public function setLive(int $companyId, bool $live): void
    {
        $ids = array_column($this->db->table('trips')->select('id')->where('company_id', $companyId)->where('deleted_at', null)->get()->getResultArray(), 'id');
        if (!$ids) return;
        // keep departures the operator paused themselves paused (admin_note-free flag: status 2 = paused by operator)
        $this->db->table('trips')->whereIn('id', $ids)->where('status <>', '2')->update(['status' => $live ? '1' : '0']);
        $this->db->query('UPDATE subtrips s JOIN trips t ON t.id = s.trip_id SET s.status = IF(t.status = 1, 1, 0) WHERE t.company_id = ?', [$companyId]);
    }

    /* ------------------------------------------------------------- locations */

    public function locationNames(): array
    {
        $out = [];
        foreach ($this->db->table('locations')->select('id, name')->where('deleted_at', null)->get()->getResult() as $l) $out[(int) $l->id] = $l->name;
        return $out;
    }

    private static function town(?string $name): string
    {
        return trim(explode(',', (string) $name)[0]);
    }

    /* ---------------------------------------------------------------- routes */

    private static function clock(string $hhmm): string
    {
        return date('h:i A', strtotime($hhmm));
    }

    private static function hhmm(?string $time): string
    {
        $t = strtotime((string) $time);
        return $t ? date('H:i', $t) : '';
    }

    /** Routes of a company: trips grouped by their ordered stops. */
    public function routes(int $companyId): array
    {
        $names = $this->locationNames();
        $trips = $this->db->query("SELECT t.*, sc.start_time, v.reg_no, f.type AS fleet_type, f.total_seat
            FROM trips t LEFT JOIN schedules sc ON sc.id = t.schedule_id LEFT JOIN vehicles v ON v.id = t.vehicle_id LEFT JOIN fleets f ON f.id = t.fleet_id
            WHERE t.company_id = ? AND t.deleted_at IS NULL ORDER BY t.stoppage, sc.start_time", [$companyId])->getResult();
        $routes = [];
        foreach ($trips as $t) {
            $key = (string) $t->stoppage;
            if (!isset($routes[$key])) {
                $stops = array_values(array_map('intval', array_filter(explode(',', $key))));
                $times = [];
                foreach ($this->db->table('trip_stop_times')->where('trip_id', $t->id)->orderBy('seq')->get()->getResult() as $st) $times[(int) $st->location_id] = (int) $st->offset_min;
                $points = [];
                foreach ($this->db->table('pickdrops')->where('trip_id', $t->id)->get()->getResult() as $pd) {
                    $points[(int) $pd->location_id] = trim(preg_replace('/^[^·]*·\s*/u', '', (string) $pd->detail));
                }
                $fares = [];
                foreach ($this->db->table('subtrips')->where('trip_id', $t->id)->where('deleted_at', null)->get()->getResult() as $s) {
                    $fares[$s->pick_location_id . '-' . $s->drop_location_id] = (float) $s->adult_fair;
                }
                // missing stop times (old data): spread evenly over the journey
                $total = (int) round(((float) $t->journey_hour) * 60);
                $n = count($stops);
                $routes[$key] = [
                    'key' => md5($key), 'stops' => array_map(fn ($id, $i) => [
                        'location_id' => $id, 'name' => self::town($names[$id] ?? '?'),
                        'offset_min' => $times[$id] ?? ($n > 1 ? (int) round($total * $i / ($n - 1)) : 0), 'point' => $points[$id] ?? '',
                    ], $stops, array_keys($stops)),
                    'fares' => $fares, 'departures' => [], 'name' => self::town($names[$stops[0]] ?? '?') . ' → ' . self::town($names[end($stops)] ?? '?'),
                    'fare' => (float) $t->adult_fair, 'luggage_kg' => (float) $t->free_luggage_kg,
                ];
            }
            $routes[$key]['departures'][] = [
                'trip_id' => (int) $t->id, 'time' => self::hhmm($t->start_time), 'vehicle_id' => $t->vehicle_id ? (int) $t->vehicle_id : null,
                'vehicle' => $t->reg_no, 'bus' => $t->fleet_type, 'seats' => (int) $t->total_seat,
                'days' => array_values(array_diff([1, 2, 3, 4, 5, 6, 7], array_map('intval', array_filter(explode(',', (string) $t->weekend))))),
                'status' => (string) $t->status === '2' ? 'paused' : ((string) $t->status === '1' ? 'live' : 'hidden'),
            ];
        }
        foreach ($routes as &$r) usort($r['departures'], fn ($a, $b) => strcmp($a['time'], $b['time']));
        return array_values($routes);
    }

    /** Fare for a leg when the operator has not typed one: share of the full fare by travel time. */
    public static function legFare(float $full, int $from, int $to, int $total): float
    {
        if ($total <= 0) return $full;
        $f = $full * max(0, $to - $from) / $total;
        return max(self::MIN_FARE, round($f * 2) / 2);
    }

    /**
     * Create or update a route and its departures.
     * $in = {old_key?, stops:[{location_id, offset_min, point}], fare, fares:{"a-b": n}, luggage_kg,
     *        departures:[{trip_id?, time:"HH:MM", days:[1..7], vehicle_id, status: live|paused}], remove:[trip ids]}
     * Returns [ok, errors|route].
     */
    public function saveRoute(object $company, array $in): array
    {
        $names = $this->locationNames();
        $e = [];
        $stops = [];
        foreach ((array) ($in['stops'] ?? []) as $s) {
            $id = (int) ($s['location_id'] ?? 0);
            if (!isset($names[$id])) continue;
            $stops[] = ['location_id' => $id, 'offset_min' => max(0, (int) ($s['offset_min'] ?? 0)), 'point' => mb_substr(trim((string) ($s['point'] ?? '')), 0, 80)];
        }
        if (count($stops) < 2) $e['stops'] = 'Add at least a start and an end';
        if (count(array_unique(array_column($stops, 'location_id'))) !== count($stops)) $e['stops'] = 'A town appears twice';
        $stops[0]['offset_min'] = 0;
        for ($i = 1; $i < count($stops); $i++) {
            if ($stops[$i]['offset_min'] <= $stops[$i - 1]['offset_min']) { $e['stops'] = 'Each stop must come later than the one before'; break; }
        }
        $full = round((float) ($in['fare'] ?? 0), 2);
        if ($full < 1 || $full > 1000) $e['fare'] = 'Full-route fare in USD';
        $deps = [];
        $vehicles = [];
        foreach ($this->db->table('vehicles')->where('company_id', $company->id)->where('deleted_at', null)->get()->getResult() as $v) $vehicles[(int) $v->id] = $v;
        foreach ((array) ($in['departures'] ?? []) as $i => $d) {
            $time = self::hhmm($d['time'] ?? '');
            $days = array_values(array_intersect(array_map('intval', (array) ($d['days'] ?? [])), [1, 2, 3, 4, 5, 6, 7]));
            $vid = (int) ($d['vehicle_id'] ?? 0);
            if (!$time) $e["departures.$i"] = 'Departure time';
            elseif (!$days) $e["departures.$i"] = 'Pick at least one day';
            elseif (!isset($vehicles[$vid])) $e["departures.$i"] = 'Choose a bus';
            $deps[] = ['trip_id' => (int) ($d['trip_id'] ?? 0), 'time' => $time, 'days' => $days, 'vehicle_id' => $vid, 'status' => ($d['status'] ?? 'live') === 'paused' ? 'paused' : 'live'];
        }
        if (!$deps) $e['departures'] = 'Add at least one departure time';
        if ($e) return [false, $e];

        $total = end($stops)['offset_min'];
        $ids = array_column($stops, 'location_id');
        $stoppage = implode(',', $ids);
        $fares = [];
        for ($a = 0; $a < count($stops); $a++) {
            for ($b = $a + 1; $b < count($stops); $b++) {
                $k = $stops[$a]['location_id'] . '-' . $stops[$b]['location_id'];
                $typed = $in['fares'][$k] ?? null;
                $fares[$k] = ($a === 0 && $b === count($stops) - 1) ? $full
                    : ($typed !== null && $typed !== '' && (float) $typed > 0 ? round((float) $typed, 2) : self::legFare($full, $stops[$a]['offset_min'], $stops[$b]['offset_min'], $total));
            }
        }

        $now = date('Y-m-d H:i:s');
        $live = $company->status === 'active';
        $this->db->transStart();
        $keep = [];
        foreach ($deps as $d) {
            $v = $vehicles[$d['vehicle_id']];
            $startTs = strtotime('2000-01-01 ' . $d['time']);
            $sched = ['start_time' => self::clock($d['time']), 'end_time' => date('h:i A', $startTs + 60 * $total), 'status' => 1, 'updated_at' => $now];
            $status = $d['status'] === 'paused' ? '2' : ($live ? '1' : '0');
            $trip = [
                'company_id' => $company->id, 'company_name' => $company->name, 'fleet_id' => $v->fleet_id, 'vehicle_id' => $v->id,
                'pick_location_id' => $ids[0], 'drop_location_id' => end($ids), 'stoppage' => $stoppage,
                'journey_hour' => number_format($total / 60, 1, '.', ''), 'adult_fair' => (string) $full, 'child_fair' => (string) round($full * 0.75),
                'weekend' => implode(',', array_diff([1, 2, 3, 4, 5, 6, 7], $d['days'])), 'free_luggage_kg' => max(0, (float) ($in['luggage_kg'] ?? 20)),
                'status' => $status, 'updated_at' => $now,
            ];
            $existing = $d['trip_id'] ? $this->db->table('trips')->where('id', $d['trip_id'])->where('company_id', $company->id)->get()->getRow() : null;
            if ($existing) {
                $this->db->table('schedules')->where('id', $existing->schedule_id)->update($sched);
                $this->db->table('trips')->where('id', $existing->id)->update($trip);
                $tid = (int) $existing->id;
            } else {
                $this->db->table('schedules')->insert($sched + ['created_at' => $now]);
                $trip += ['schedule_id' => $this->db->insertID(), 'startdate' => date('Y-m-d 00:00:00'), 'created_at' => $now, 'facility' => '', 'distance' => ''];
                $this->db->table('trips')->insert($trip);
                $tid = (int) $this->db->insertID();
            }
            $keep[] = $tid;
            $this->buildLegs($tid, $stops, $fares, $startTs, $names, $status === '1');
        }
        // departures removed from the route: hidden, never deleted (tickets point at them)
        $old = $in['old_key'] ?? null;
        if ($old) {
            foreach ($this->routes((int) $company->id) as $r) {
                if ($r['key'] !== $old) continue;
                foreach ($r['departures'] as $d) {
                    if (!in_array($d['trip_id'], $keep, true)) $this->removeTrip((int) $company->id, $d['trip_id']);
                }
            }
        }
        $this->db->transComplete();
        return [true, ['key' => md5($stoppage)]];
    }

    public function removeTrip(int $companyId, int $tripId): void
    {
        $now = date('Y-m-d H:i:s');
        $future = $this->db->table('tickets')->where('trip_id', $tripId)->where('journeydata >=', date('Y-m-d'))->where('cancel_status', 0)->countAllResults();
        $this->db->table('trips')->where('id', $tripId)->where('company_id', $companyId)->update($future ? ['status' => '2', 'updated_at' => $now] : ['deleted_at' => $now, 'status' => '0']);
        $this->db->table('subtrips')->where('trip_id', $tripId)->update(['status' => 0]);
    }

    /** Legs, pick-up/drop-off points and stop times for one trip; keeps leg ids that tickets use. */
    private function buildLegs(int $tid, array $stops, array $fares, int $startTs, array $names, bool $live): void
    {
        $ids = array_column($stops, 'location_id');
        $existing = [];
        foreach ($this->db->table('subtrips')->where('trip_id', $tid)->get()->getResult() as $s) $existing[$s->pick_location_id . '-' . $s->drop_location_id] = $s;
        $now = date('Y-m-d H:i:s');
        $seen = [];
        for ($a = 0; $a < count($ids); $a++) {
            for ($b = $a + 1; $b < count($ids); $b++) {
                $k = $ids[$a] . '-' . $ids[$b];
                $main = $a === 0 && $b === count($ids) - 1;
                $row = [
                    'trip_id' => $tid, 'pick_location_id' => $ids[$a], 'drop_location_id' => $ids[$b], 'stoppage' => implode(',', array_slice($ids, $a, $b - $a + 1)),
                    'adult_fair' => (string) $fares[$k], 'child_fair' => (string) round($fares[$k] * 0.75), 'special_fair' => '',
                    'type' => $main ? 'main' : 'subtrip', 'show' => $main ? '1' : '0', 'status' => $live ? '1' : '0', 'updated_at' => $now, 'deleted_at' => null,
                ];
                if (isset($existing[$k])) $this->db->table('subtrips')->where('id', $existing[$k]->id)->update($row);
                else $this->db->table('subtrips')->insert($row + ['created_at' => $now]);
                $seen[] = $k;
            }
        }
        foreach ($existing as $k => $s) if (!in_array($k, $seen, true)) $this->db->table('subtrips')->where('id', $s->id)->update(['status' => '0', 'deleted_at' => $now]);

        $this->db->table('pickdrops')->where('trip_id', $tid)->delete();
        $this->db->table('trip_stop_times')->where('trip_id', $tid)->delete();
        foreach ($stops as $i => $s) {
            $town = self::town($names[$s['location_id']] ?? '');
            $point = $s['point'] ?: $town;
            $stand = $this->db->table('stands')->where('name', $point)->where('deleted_at', null)->get()->getRow();
            if (!$stand) { $this->db->table('stands')->insert(['name' => $point, 'created_at' => $now, 'updated_at' => $now]); $standId = $this->db->insertID(); }
            else $standId = $stand->id;
            $time = date('h:iA', $startTs + 60 * $s['offset_min']);
            $base = ['trip_id' => $tid, 'location_id' => $s['location_id'], 'stand_id' => $standId, 'time' => $time, 'detail' => "$town · $point", 'created_at' => $now, 'updated_at' => $now];
            if ($i < count($stops) - 1) $this->db->table('pickdrops')->insert($base + ['type' => 1]);
            if ($i > 0) $this->db->table('pickdrops')->insert($base + ['type' => 0]);
            $this->db->table('trip_stop_times')->insert(['trip_id' => $tid, 'location_id' => $s['location_id'], 'seq' => $i, 'offset_min' => $s['offset_min']]);
        }
    }

    /* ------------------------------------------------------------ departures */

    /** Trips of a company running on a date, with seats sold and money taken. */
    public function departures(int $companyId, string $date): array
    {
        $dow = (int) date('N', strtotime($date));
        $names = $this->locationNames();
        $rows = $this->db->query("SELECT t.id, t.stoppage, t.weekend, t.status, t.startdate, t.journey_hour, sc.start_time, f.total_seat, f.type AS bus, v.reg_no
            FROM trips t LEFT JOIN schedules sc ON sc.id = t.schedule_id LEFT JOIN fleets f ON f.id = t.fleet_id LEFT JOIN vehicles v ON v.id = t.vehicle_id
            WHERE t.company_id = ? AND t.deleted_at IS NULL AND t.status IN ('0','1','2')", [$companyId])->getResult();
        $out = [];
        foreach ($rows as $t) {
            if (in_array($dow, array_map('intval', array_filter(explode(',', (string) $t->weekend))), true)) continue;
            if ($t->startdate && strtotime(substr($t->startdate, 0, 10)) > strtotime($date)) continue;
            $sold = $this->db->query("SELECT COALESCE(SUM(totalseat),0) seats, COALESCE(SUM(CASE WHEN payment_status='paid' THEN paidamount END),0) money,
                    COALESCE(SUM(CASE WHEN boarded_at IS NOT NULL THEN totalseat END),0) boarded,
                    COALESCE(SUM(CASE WHEN channel='counter' THEN totalseat END),0) counter
                FROM tickets WHERE trip_id = ? AND DATE(journeydata) = ? AND cancel_status = 0 AND (payment_status = 'paid' OR created_at > NOW() - INTERVAL 15 MINUTE)", [$t->id, $date])->getRow();
            $stops = array_values(array_filter(explode(',', (string) $t->stoppage)));
            $out[] = [
                'trip_id' => (int) $t->id, 'time' => self::hhmm($t->start_time), 'route' => self::town($names[$stops[0]] ?? '') . ' → ' . self::town($names[end($stops)] ?? ''),
                'stops' => array_map(fn ($id) => ['location_id' => (int) $id, 'name' => self::town($names[$id] ?? '')], $stops),
                'bus' => $t->bus, 'vehicle' => $t->reg_no, 'seats' => (int) $t->total_seat, 'sold' => (int) $sold->seats, 'counter' => (int) $sold->counter,
                'boarded' => (int) $sold->boarded, 'money' => round((float) $sold->money, 2), 'paused' => (string) $t->status === '2', 'hidden' => (string) $t->status === '0',
                'hours' => (float) $t->journey_hour,
            ];
        }
        usort($out, fn ($a, $b) => strcmp($a['time'], $b['time']));
        return $out;
    }

    public function tripOf(int $companyId, int $tripId): ?object
    {
        return $this->db->table('trips')->where('id', $tripId)->where('company_id', $companyId)->get()->getRow();
    }

    /** Passenger list for a departure. */
    public function manifest(int $tripId, string $date): array
    {
        $names = $this->locationNames();
        $rows = $this->db->query("SELECT tk.*, u.login_mobile, d.first_name, d.last_name, cu.name AS seller
            FROM tickets tk LEFT JOIN users u ON u.id = tk.passanger_id LEFT JOIN user_details d ON d.user_id = tk.passanger_id
            LEFT JOIN coach_users cu ON cu.id = tk.sold_by
            WHERE tk.trip_id = ? AND DATE(tk.journeydata) = ? AND tk.cancel_status = 0 AND tk.payment_status = 'paid'
            ORDER BY tk.pick_location_id, tk.id", [$tripId, $date])->getResult();
        return array_map(fn ($r) => [
            'booking_id' => $r->booking_id, 'name' => $r->passenger_name ?: trim(($r->first_name ?? '') . ' ' . ($r->last_name ?? '')) ?: 'Passenger',
            'phone' => $r->passenger_phone ?: $r->login_mobile, 'seats' => array_values(array_filter(explode(',', (string) $r->seatnumber))),
            'from' => self::town($names[$r->pick_location_id] ?? ''), 'to' => self::town($names[$r->drop_location_id] ?? ''),
            'from_id' => (int) $r->pick_location_id, 'amount' => (float) $r->paidamount, 'channel' => $r->channel ?: 'online',
            'seller' => $r->seller, 'boarded' => $r->boarded_at !== null, 'nok' => $r->nok_name ? "$r->nok_name ($r->nok_phone)" : null,
        ], $rows);
    }

    /** Seat map for one leg on one date, using the same rules as online booking. */
    public function seatMap(int $subtripId, string $date): ?array
    {
        $t = new \Modules\Ticket\Controllers\Api\Ticket();
        $t->initController(service('request'), service('response'), service('logger'));
        $json = json_decode((string) $t->busSeat($subtripId, $date)->getBody(), true);
        return ($json['status'] ?? '') === 'success' ? $json : null;
    }

    public function leg(int $tripId, int $from, int $to): ?object
    {
        return $this->db->table('subtrips')->where('trip_id', $tripId)->where('pick_location_id', $from)->where('drop_location_id', $to)
            ->where('deleted_at', null)->get()->getRow();
    }

    /** Passenger account for a phone number (online booking expects one). */
    private function passenger(string $name, string $phone): int
    {
        $u = $this->db->table('users')->where('login_mobile', $phone)->get()->getRow();
        if ($u) return (int) $u->id;
        $now = date('Y-m-d H:i:s');
        $parts = preg_split('/\s+/', trim($name), 2);
        $this->db->table('users')->insert([
            'login_email' => 'counter-' . preg_replace('/\D/', '', $phone) . '@guest.bus.co.zw', 'login_mobile' => $phone,
            'password' => password_hash(bin2hex(random_bytes(8)), PASSWORD_DEFAULT), 'slug' => bin2hex(random_bytes(5)), 'role_id' => 3, 'status' => 1,
            'created_at' => $now, 'updated_at' => $now,
        ]);
        $id = (int) $this->db->insertID();
        $this->db->table('user_details')->insert(['user_id' => $id, 'first_name' => $parts[0], 'last_name' => $parts[1] ?? '', 'created_at' => $now, 'updated_at' => $now]);
        return $id;
    }

    /**
     * Sell seats at the counter (cash or mobile money taken by the operator). No commission.
     * Returns [booking|null, error|null].
     */
    public function counterSale(object $company, object $user, array $in): array
    {
        $trip = $this->tripOf((int) $company->id, (int) ($in['trip_id'] ?? 0));
        $date = date('Y-m-d', strtotime((string) ($in['date'] ?? '')) ?: time());
        if (!$trip) return [null, 'Choose a departure'];
        if ($date < date('Y-m-d')) return [null, 'That date has passed'];
        $leg = $this->leg((int) $trip->id, (int) ($in['from'] ?? 0), (int) ($in['to'] ?? 0));
        if (!$leg) return [null, 'Choose where the passenger gets on and off'];
        $seats = array_values(array_unique(array_filter(array_map(fn ($s) => mb_substr(trim((string) $s), 0, 6), (array) ($in['seats'] ?? [])))));
        if (!$seats) return [null, 'Pick at least one seat'];
        $name = mb_substr(trim((string) ($in['name'] ?? '')), 0, 80);
        $phone = preg_replace('/[^\d+]/', '', (string) ($in['phone'] ?? ''));
        if (mb_strlen($name) < 2) return [null, "Enter the passenger's name"];
        if (!preg_match('/^\+?\d{9,15}$/', $phone)) return [null, "Enter the passenger's phone number"];
        $method = in_array($in['method'] ?? '', ['cash', 'ecocash', 'onemoney', 'innbucks', 'card', 'other'], true) ? $in['method'] : 'cash';

        if ($this->db->table('coach_cashups')->where('user_id', $user->id)->where('day', date('Y-m-d'))->countAllResults()) {
            return [null, "You've already cashed up today. Ask your manager to reopen your cash-up to sell more."];
        }
        $map = $this->seatMap((int) $leg->id, $date);
        if (!$map) return [null, 'Could not load the seat map'];
        $free = [];
        foreach ($map['seatlayout']['rowData'] as $row) foreach ($row['columns'] as $c) if ($c['seat_no'] !== '' && $c['seat_no'] !== null && !$c['isBooked']) $free[] = $c['seat_no'];
        $taken = array_diff($seats, $free);
        if ($taken) return [null, 'Seat ' . implode(', ', $taken) . ' was just taken. Pick another.'];

        $fare = (float) $leg->adult_fair;
        $total = round($fare * count($seats), 2);
        $ref = 'TB' . substr(str_shuffle('ABCDEFGHJKMNPQRSTUVWXYZ23456789'), 0, 8);
        $pid = $this->passenger($name, $phone);
        $now = date('Y-m-d H:i:s');
        $this->db->transStart();
        $this->db->table('tickets')->insert([
            'booking_id' => $ref, 'trip_id' => $trip->id, 'subtrip_id' => $leg->id, 'passanger_id' => $pid,
            'pick_location_id' => $leg->pick_location_id, 'drop_location_id' => $leg->drop_location_id, 'pick_stand_id' => 0, 'drop_stand_id' => 0,
            'price' => $total, 'discount' => 0, 'totaltax' => 0, 'paidamount' => $total, 'adult' => (string) count($seats), 'chield' => '0', 'special' => '0',
            'refund' => 0, 'bookby_user_id' => $pid, 'bookby_user_type' => 'counter', 'journeydata' => $date, 'pay_method_id' => 1, 'pay_type_id' => 1,
            'payment_status' => 'paid', 'channel' => $user->role === 'agent' ? 'agent' : 'counter', 'sold_by' => $user->id, 'pay_code' => $method,
            'agent_commission' => $user->role === 'agent' ? round($total * (float) $user->commission_pct / 100, 2) : null, 'passenger_name' => $name, 'passenger_phone' => $phone,
            'payment_detail' => 'Counter ' . $method . ' · ' . $user->name, 'vehicle_id' => $trip->vehicle_id, 'cancel_status' => 0,
            'seatnumber' => implode(',', $seats), 'totalseat' => (string) count($seats), 'free_luggage_kg' => $trip->free_luggage_kg ?? 0,
            'nok_name' => mb_substr(trim((string) ($in['nok_name'] ?? '')), 0, 120) ?: null, 'nok_phone' => mb_substr(trim((string) ($in['nok_phone'] ?? '')), 0, 40) ?: null,
            'created_at' => $now, 'updated_at' => $now,
        ]);
        $this->db->table('partialpaids')->insert([
            'booking_id' => $ref, 'trip_id' => $trip->id, 'subtrip_id' => $leg->id, 'passanger_id' => $pid, 'paidamount' => (string) $total,
            'pay_type_id' => 1, 'pay_method_id' => 1, 'payment_detail' => 'Counter ' . $method, 'created_at' => $now, 'updated_at' => $now,
        ]);
        $this->db->transComplete();
        if ($this->db->transStatus() === false) return [null, 'Could not save the ticket. Try again.'];

        $names = $this->locationNames();
        $sched = $this->db->table('schedules')->where('id', $trip->schedule_id)->get()->getRow();
        $off = $this->db->table('trip_stop_times')->where('trip_id', $trip->id)->where('location_id', $leg->pick_location_id)->get()->getRow();
        $dep = $sched ? date('H:i', strtotime($sched->start_time) + 60 * (int) ($off->offset_min ?? 0)) : '';
        $booking = [
            'booking_id' => $ref, 'company' => $company->name, 'name' => $name, 'phone' => $phone, 'seats' => $seats, 'fare' => $fare, 'total' => $total,
            'from' => self::town($names[$leg->pick_location_id] ?? ''), 'to' => self::town($names[$leg->drop_location_id] ?? ''), 'date' => $date, 'departs' => $dep,
            'bus' => $this->db->table('vehicles')->select('reg_no')->where('id', $trip->vehicle_id)->get()->getRow()->reg_no ?? '', 'method' => $method, 'seller' => $user->name,
        ];
        if (!empty($in['send_whatsapp'])) {
            Notify::whatsapp($phone, 'bus_ticket_paid', [explode(' ', $name)[0], $ref, "{$company->name} {$booking['from']} → {$booking['to']}, " . date('D j M', strtotime($date)) . " $dep, seat " . implode(', ', $seats) . ', $' . number_format($total, 2),
                AppSettings::siteUrl() . '/ticket-tracking?booking_id=' . $ref], $ref);
        }
        // the boarding-pass e-ticket by email when the counter took an address
        $email = trim((string) ($in['email'] ?? ''));
        if ($email !== '' && filter_var($email, FILTER_VALIDATE_EMAIL)) {
            try {
                $t = \Modules\Mobility\Libraries\Emails::busTicket($ref);
                if ($t) Notify::rawEmail($email, $t['subject'], $t['html'], 'bus_ticket', $ref, $t['attachments'] ?? []);
            } catch (\Throwable $e) {
                log_message('error', 'Counter e-ticket email: ' . $e->getMessage());
            }
        }
        return [$booking, null];
    }

    /** Check a passenger onto the bus by booking reference. */
    public function board(int $companyId, string $ref, bool $undo = false): array
    {
        $ref = strtoupper(trim($ref));
        $t = $this->db->query("SELECT tk.*, tr.company_id FROM tickets tk JOIN trips tr ON tr.id = tk.trip_id WHERE tk.booking_id = ?", [$ref])->getRow();
        if (!$t || (int) $t->company_id !== $companyId) return [false, 'No ticket with that reference on your buses'];
        if ((int) $t->cancel_status !== 0) return [false, 'This ticket was cancelled'];
        if ($t->payment_status !== 'paid') return [false, 'This ticket is not paid'];
        if (!$undo && $t->boarded_at) return [false, 'Already boarded at ' . date('H:i', strtotime($t->boarded_at))];
        $this->db->table('tickets')->where('booking_id', $ref)->update(['boarded_at' => $undo ? null : date('Y-m-d H:i:s')]);
        return [true, ['booking_id' => $ref, 'trip_id' => (int) $t->trip_id, 'date' => substr($t->journeydata, 0, 10), 'seats' => $t->seatnumber, 'name' => $t->passenger_name]];
    }

    /* ----------------------------------------------------------------- money */

    /** Online ticket paid: credit the company its share, payable the day after travel. */
    public function recordSale(object $ticket): void
    {
        $trip = $this->db->table('trips')->select('company_id')->where('id', $ticket->trip_id)->get()->getRow();
        if (!$trip || !$trip->company_id || in_array($ticket->channel ?? 'online', ['counter', 'agent'], true)) return;
        $company = $this->company((int) $trip->company_id);
        if (!$company) return;
        // The passenger paid fare + Bus booking fee. Bus keeps the fee plus the plan's commission
        // on the fare (Starter 2%); the operator gets the rest of the fare.
        $fee = round((float) ($ticket->booking_fee ?? 0), 2);
        $fare = round((float) $ticket->paidamount - $fee, 2);
        // No signed contract: the operator gets the full fare; Bus263 keeps only the passenger's booking fee.
        $cut = !empty($company->contracted) ? round($fare * (float) $this->plan($company->plan)->commission_pct / 100, 2) : 0.0;
        $this->db->query('INSERT IGNORE INTO coach_ledger (company_id, type, amount, gross, commission, ref, note, available_on, created_at) VALUES (?,?,?,?,?,?,?,?,?)', [
            $company->id, 'sale', round($fare - $cut, 2), $fare, round($fee + $cut, 2), $ticket->booking_id, 'Online ticket',
            date('Y-m-d', strtotime(substr((string) $ticket->journeydata, 0, 10) . ' +1 day')), date('Y-m-d H:i:s'),
        ]);
    }

    /** Bus263 earns at least this much per passenger on every online booking. */
    public const MIN_FEE_SEAT = 1.00;

    /** Booking fee per seat for each trip, from the operator's plan (no operator: Starter's fee), never under MIN_FEE_SEAT. */
    public function feeMap(): array
    {
        static $map = null;
        if ($map !== null) return $map;
        $default = (float) ($this->db->table('saas_plans')->select('booking_fee')->where('code', 'starter')->get()->getRow()->booking_fee ?? 1);
        $map = ['_default' => max(self::MIN_FEE_SEAT, $default)];
        foreach ($this->db->query('SELECT t.id, p.booking_fee FROM trips t JOIN coach_companies c ON c.id = t.company_id JOIN saas_plans p ON p.code = c.plan WHERE t.deleted_at IS NULL')->getResult() as $r) {
            $map[(int) $r->id] = max(self::MIN_FEE_SEAT, (float) $r->booking_fee);
        }
        return $map;
    }

    public function feeFor(int $tripId): float
    {
        $m = $this->feeMap();
        return $m[$tripId] ?? $m['_default'];
    }

    /** % of the fare added to the booking fee for a trip: operators without a contract are paid in full by us, so the fee covers the transfer. */
    public function coverPctFor(int $tripId): float
    {
        static $map = null;
        if ($map === null) {
            $map = [];
            foreach ($this->db->query('SELECT t.id, c.contracted FROM trips t JOIN coach_companies c ON c.id = t.company_id WHERE t.deleted_at IS NULL')->getResult() as $r) $map[(int) $r->id] = (int) $r->contracted;
        }
        return empty($map[$tripId] ?? 0) ? \Modules\Mobility\Libraries\AppSettings::payoutCoverPct() : 0.0;
    }

    /** Booking fee for a booking: $1 (plan fee) per seat + the transfer cover on the fare. The frontend computes the same. */
    public function bookingFee(int $tripId, int $seats, float $fare): float
    {
        return round($this->feeFor($tripId) * $seats + $fare * $this->coverPctFor($tripId) / 100, 2);
    }

    /**
     * The month's subscription fee, once per month, from the ledger. The first month (approval,
     * end of free trial, or an upgrade) is charged only for the days left in it.
     */
    public function chargeFees(object $company, ?string $planCode = null): void
    {
        if ($company->status !== 'active' || empty($company->contracted)) return; // no contract: no plan fees
        $plan = $this->plan($planCode ?? $company->plan);
        $fee = (float) $plan->monthly_fee;
        if ($fee <= 0) return;
        if ($company->trial_ends && $company->trial_ends >= date('Y-m-d')) return;
        $period = date('Y-m');
        $first = date('Y-m-01');
        $starts = array_filter([$first, $company->trial_ends ? date('Y-m-d', strtotime($company->trial_ends . ' +1 day')) : null,
            $company->approved_at ? substr($company->approved_at, 0, 10) : null]);
        $start = max($starts);
        $days = (int) date('t');
        $left = $start > $first ? $days - (int) date('j', strtotime($start)) + 1 : $days;
        $amount = round($fee * $left / $days, 2);
        $note = $plan->name . ' plan, ' . date('F Y') . ($left < $days ? " ($left of $days days)" : '');
        $this->db->query('INSERT IGNORE INTO coach_ledger (company_id, type, amount, ref, period, note, available_on, created_at) VALUES (?,?,?,?,?,?,?,?)', [
            $company->id, 'fee', -$amount, 'FEE-' . $period, $period, $note, date('Y-m-d'), date('Y-m-d H:i:s'),
        ]);
    }

    /** Upgrade mid-month: charge the difference for the days left. Downgrades apply at once with no refund. */
    public function changePlan(object $company, string $code): array
    {
        $new = $this->db->table('saas_plans')->where('code', $code)->where('status', 1)->get()->getRow();
        if (!$new) return [false, 'Unknown plan'];
        $old = $this->plan($company->plan);
        $staff = $this->db->table('coach_users')->where('company_id', $company->id)->where('status', 'active')->countAllResults();
        if ($staff > (int) $new->staff_limit) return [false, "This plan allows {$new->staff_limit} staff logins; you have $staff. Remove some first."];
        $this->db->table('coach_companies')->where('id', $company->id)->update(['plan' => $code, 'updated_at' => date('Y-m-d H:i:s')]);
        $inTrial = $company->trial_ends && $company->trial_ends >= date('Y-m-d');
        $charged = $this->db->table('coach_ledger')->where('company_id', $company->id)->where('type', 'fee')->where('period', date('Y-m'))->countAllResults() > 0;
        $diff = (float) $new->monthly_fee - (float) $old->monthly_fee;
        if (!$inTrial && $diff > 0) {
            if ($charged) {
                $left = (int) date('t') - (int) date('j') + 1;
                $amt = round($diff * $left / (int) date('t'), 2);
                $this->db->query('INSERT IGNORE INTO coach_ledger (company_id, type, amount, ref, period, note, available_on, created_at) VALUES (?,?,?,?,?,?,?,?)', [
                    $company->id, 'fee', -$amt, 'FEE-' . date('Y-m') . '-' . $code, date('Y-m'), "Upgrade to {$new->name}, $left days", date('Y-m-d'), date('Y-m-d H:i:s'),
                ]);
            } else {
                // first paid month: only the days left
                $co = $this->company((int) $company->id);
                $co->approved_at = max((string) $co->approved_at, date('Y-m-d H:i:s'));
                $this->chargeFees($co);
            }
        }
        return [true, $new];
    }

    public function money(object $company): array
    {
        $this->chargeFees($company);
        $q = fn (string $sql, array $a = []) => (float) $this->db->query($sql, array_merge([$company->id], $a))->getRow()->s;
        $available = $q('SELECT COALESCE(SUM(amount),0) s FROM coach_ledger WHERE company_id = ? AND available_on <= CURDATE()');
        $pending = $q('SELECT COALESCE(SUM(amount),0) s FROM coach_ledger WHERE company_id = ? AND available_on > CURDATE()');
        $month = date('Y-m-01');
        $gross30 = $q("SELECT COALESCE(SUM(gross),0) s FROM coach_ledger WHERE company_id = ? AND type = 'sale' AND created_at >= ?", [$month]);
        $comm30 = $q("SELECT COALESCE(SUM(commission),0) s FROM coach_ledger WHERE company_id = ? AND type = 'sale' AND created_at >= ?", [$month]);
        $counter30 = (float) $this->db->query("SELECT COALESCE(SUM(tk.paidamount),0) s FROM tickets tk JOIN trips t ON t.id = tk.trip_id WHERE t.company_id = ? AND tk.channel = 'counter' AND tk.cancel_status = 0 AND tk.created_at >= ?", [$company->id, $month])->getRow()->s;
        $paidOut = -$q("SELECT COALESCE(SUM(amount),0) s FROM coach_ledger WHERE company_id = ? AND type = 'payout'");
        $plan = $this->plan($company->plan);
        $days = array_filter(explode(',', (string) $plan->payout_days));
        $next = null;
        for ($i = 1; $i <= 7 && $days; $i++) {
            $d = strtotime("+$i day");
            if (in_array(date('D', $d), $days, true)) { $next = date('Y-m-d', $d); break; }
        }
        $rows = $this->db->table('coach_ledger')->where('company_id', $company->id)->orderBy('id', 'DESC')->limit(80)->get()->getResultArray();
        return [
            'available' => round($available, 2), 'pending' => round($pending, 2), 'due' => $available < 0 ? round(-$available, 2) : 0,
            'month' => ['online' => round($gross30, 2), 'commission' => round($comm30, 2), 'counter' => round($counter30, 2)],
            'paid_out' => round($paidOut, 2), 'next_payout' => $next, 'payout_fees' => !empty($company->contracted) ? \Modules\Mobility\Libraries\AppSettings::payoutFees() : null,
            'ledger' => array_map(fn ($r) => ['id' => (int) $r['id'], 'type' => $r['type'], 'amount' => (float) $r['amount'], 'gross' => $r['gross'] !== null ? (float) $r['gross'] : null,
                'commission' => $r['commission'] !== null ? (float) $r['commission'] : null, 'ref' => $r['ref'], 'note' => $r['note'], 'available_on' => $r['available_on'], 'created_at' => $r['created_at']], $rows),
        ];
    }

    /** Operator paid an amount due (online top-up, ref SUB-…). */
    public function recordTopup(int $companyId, string $ref, float $amount): void
    {
        $this->db->query('INSERT IGNORE INTO coach_ledger (company_id, type, amount, ref, note, available_on, created_at) VALUES (?,?,?,?,?,?,?)', [
            $companyId, 'topup', round($amount, 2), $ref, 'Paid online', date('Y-m-d'), date('Y-m-d H:i:s'),
        ]);
    }

    /* -------------------------------------------------------------- cash-up */

    /** What one person took on one day (by the day the ticket was sold). */
    public function cashupFor(object $company, object $person, string $day): array
    {
        $rows = $this->db->query("SELECT tk.booking_id, tk.paidamount, tk.totalseat, tk.pay_code, tk.payment_detail, tk.agent_commission, tk.passenger_name, tk.seatnumber,
                tk.journeydata, tk.created_at, tk.trip_id
            FROM tickets tk JOIN trips t ON t.id = tk.trip_id
            WHERE t.company_id = ? AND tk.sold_by = ? AND tk.channel IN ('counter','agent') AND tk.cancel_status = 0 AND tk.payment_status = 'paid'
              AND tk.created_at >= ? AND tk.created_at < ? ORDER BY tk.created_at", [$company->id, $person->id, $day . ' 00:00:00', date('Y-m-d', strtotime($day . ' +1 day')) . ' 00:00:00'])->getResult();
        $by = [];
        $total = 0.0;
        $commission = 0.0;
        $seats = 0;
        $list = [];
        foreach ($rows as $r) {
            $code = $r->pay_code ?: 'cash';
            $amt = (float) $r->paidamount;
            $by[$code] = round(($by[$code] ?? 0) + $amt, 2);
            $total += $amt;
            $commission += (float) $r->agent_commission;
            $seats += (int) $r->totalseat;
            $list[] = ['ref' => $r->booking_id, 'name' => $r->passenger_name, 'seats' => $r->seatnumber, 'amount' => $amt, 'method' => $code, 'time' => substr($r->created_at, 11, 5), 'travel' => substr($r->journeydata, 0, 10)];
        }
        $cash = $by['cash'] ?? 0.0;
        $rec = $this->db->table('coach_cashups')->where('user_id', $person->id)->where('day', $day)->get()->getRow();
        return [
            'user' => ['id' => (int) $person->id, 'name' => $person->name, 'role' => $person->role, 'role_label' => self::ROLES[$person->role]['label'] ?? $person->role, 'office' => $person->office, 'commission_pct' => $person->commission_pct !== null ? (float) $person->commission_pct : null],
            'day' => $day, 'tickets' => count($rows), 'seats' => $seats, 'by_method' => $by, 'total' => round($total, 2),
            'cash' => round($cash, 2), 'commission' => round($commission, 2), 'hand_in' => round($cash - $commission, 2), 'sales' => $list,
            'record' => $rec ? ['id' => (int) $rec->id, 'declared_cash' => (float) $rec->declared_cash, 'expected_cash' => (float) $rec->expected_cash, 'variance' => (float) $rec->variance,
                'note' => $rec->note, 'status' => $rec->status, 'submitted_at' => $rec->created_at, 'confirmed_at' => $rec->confirmed_at, 'confirmed_note' => $rec->confirmed_note,
                'confirmed_by' => $rec->confirmed_by ? ($this->db->table('coach_users')->select('name')->where('id', $rec->confirmed_by)->get()->getRow()->name ?? null) : null] : null,
        ];
    }

    /** Count the cash and close the day. */
    public function submitCashup(object $company, object $person, string $day, float $declared, string $note): array
    {
        $c = $this->cashupFor($company, $person, $day);
        if ($c['record'] && $c['record']['status'] === 'confirmed') return [false, 'This day is already confirmed by your manager'];
        if (!$c['tickets'] && !$c['record']) return [false, 'No tickets sold on this day'];
        $now = date('Y-m-d H:i:s');
        $data = ['company_id' => $company->id, 'user_id' => $person->id, 'day' => $day, 'tickets' => $c['tickets'], 'totals' => json_encode($c['by_method']),
            'expected_cash' => $c['hand_in'], 'commission' => $c['commission'], 'declared_cash' => round($declared, 2), 'variance' => round($declared - $c['hand_in'], 2),
            'note' => mb_substr(trim($note), 0, 255) ?: null, 'status' => 'submitted', 'updated_at' => $now];
        if ($c['record']) $this->db->table('coach_cashups')->where('id', $c['record']['id'])->update($data);
        else $this->db->table('coach_cashups')->insert($data + ['created_at' => $now]);
        return [true, $this->cashupFor($company, $person, $day)];
    }

    /** Everyone who sold on a day, with their cash-up state. */
    public function cashups(object $company, string $day): array
    {
        $ids = array_map('intval', array_column($this->db->query("SELECT DISTINCT tk.sold_by FROM tickets tk JOIN trips t ON t.id = tk.trip_id
            WHERE t.company_id = ? AND tk.channel IN ('counter','agent') AND tk.cancel_status = 0 AND tk.created_at >= ? AND tk.created_at < ?",
            [$company->id, $day . ' 00:00:00', date('Y-m-d', strtotime($day . ' +1 day')) . ' 00:00:00'])->getResultArray(), 'sold_by'));
        $ids = array_unique(array_merge($ids, array_map('intval', array_column($this->db->table('coach_cashups')->select('user_id')->where('company_id', $company->id)->where('day', $day)->get()->getResultArray(), 'user_id'))));
        $out = [];
        foreach ($ids as $id) {
            $u = $this->db->table('coach_users')->where('id', $id)->where('company_id', $company->id)->get()->getRow();
            if (!$u) continue;
            $c = $this->cashupFor($company, $u, $day);
            unset($c['sales']);
            $c['state'] = $c['record'] ? $c['record']['status'] : 'open';
            $out[] = $c;
        }
        usort($out, fn ($a, $b) => [array_search($a['state'], ['submitted', 'open', 'confirmed']), $a['user']['name']] <=> [array_search($b['state'], ['submitted', 'open', 'confirmed']), $b['user']['name']]);
        return $out;
    }

    /* -------------------------------------------------------------- reports */

    /** Sales by day for the last N days: online, counter, seats. */
    public function trend(int $companyId, int $days = 14): array
    {
        $from = date('Y-m-d', strtotime('-' . ($days - 1) . ' days'));
        $rows = $this->db->query("SELECT DATE(tk.created_at) d, tk.channel, SUM(tk.paidamount) money, SUM(tk.totalseat) seats
            FROM tickets tk JOIN trips t ON t.id = tk.trip_id WHERE t.company_id = ? AND tk.payment_status = 'paid' AND tk.cancel_status = 0 AND tk.created_at >= ?
            GROUP BY DATE(tk.created_at), tk.channel", [$companyId, $from])->getResult();
        $out = [];
        for ($i = 0; $i < $days; $i++) {
            $d = date('Y-m-d', strtotime("$from +$i day"));
            $out[$d] = ['date' => $d, 'online' => 0.0, 'counter' => 0.0, 'seats' => 0];
        }
        foreach ($rows as $r) {
            $k = ($r->channel ?: 'online') === 'counter' ? 'counter' : 'online';
            $out[$r->d][$k] += round((float) $r->money, 2);
            $out[$r->d]['seats'] += (int) $r->seats;
        }
        return array_values($out);
    }
}
