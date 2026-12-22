<?php

namespace Modules\Mobility\Libraries;


use CodeIgniter\Database\BaseConnection;

/**
 * Catalogue queries and server-side pricing for car hire, trains and passes.
 * The API and the admin both use this, so a price shown to a customer is always the price
 * stored with their request.
 */
class Mobility
{
    public const KINDS = ['car', 'train', 'pass', 'flight'];
    public const STATUSES = ['pending', 'new', 'quoted', 'confirmed', 'completed', 'cancelled'];

    protected BaseConnection $db;
    protected array $names = [];

    public function __construct()
    {
        $this->db = \Config\Database::connect();
    }

    public function locationNames(): array
    {
        if (!$this->names) {
            foreach ($this->db->table('locations')->select('id, name, iata')->where('deleted_at', null)->get()->getResult() as $l) {
                $this->names[(int) $l->id] = $l->name;
            }
        }
        return $this->names;
    }

    public function name($id): string
    {
        return $this->locationNames()[(int) $id] ?? '';
    }

    // ---------------------------------------------------------------- cars

    /** Rental days: every started 24h counts, minimum one. */
    public static function rentalDays(int $from, int $to): int
    {
        return max(1, (int) ceil(($to - $from) / 86400));
    }

    public function cars(?int $pickup = null): array
    {
        // Partner cars show only while the partner is verified; admin-listed cars (no operator) always.
        $rows = $this->db->table('mobility_cars c')->select('c.*, o.name AS operator_name')
            ->join('pass_operators o', 'o.id = c.operator_id', 'left')
            ->where('c.status', 1)->where('c.deleted_at', null)
            ->groupStart()->where('c.operator_id', null)->orWhere('o.status', 'verified')->groupEnd()
            ->orderBy('c.sort')->orderBy('c.daily_rate')->get()->getResult();
        return array_values(array_filter($rows, function ($c) use ($pickup) {
            $where = array_filter(explode(',', (string) $c->locations));
            return !$pickup || !$where || in_array((string) $pickup, $where, true);
        }));
    }

    public function carQuote(object $car, int $pickupId, int $dropoffId, int $from, int $to, bool $chauffeur): array
    {
        $days = self::rentalDays($from, $to);
        $chauffeur = $chauffeur || (int) $car->chauffeur_required === 1;
        $lines = [['label' => sprintf('%d day%s × $%s', $days, $days > 1 ? 's' : '', $this->fmt($car->daily_rate)), 'amount' => $days * (float) $car->daily_rate]];
        if ($chauffeur && (float) $car->chauffeur_daily_rate > 0) {
            $lines[] = ['label' => sprintf('Chauffeur · %d day%s × $%s', $days, $days > 1 ? 's' : '', $this->fmt($car->chauffeur_daily_rate)), 'amount' => $days * (float) $car->chauffeur_daily_rate];
        } elseif ($chauffeur) {
            // The company has no published driver rate: it confirms the price with the customer.
            $lines[] = ['label' => 'Driver · price confirmed by ' . (($car->company ?? '') ?: 'the company'), 'amount' => 0, 'on_request' => true];
        }
        if ($pickupId !== $dropoffId && (float) $car->one_way_fee > 0) {
            $lines[] = ['label' => 'One-way drop-off fee', 'amount' => (float) $car->one_way_fee];
        }
        // $2 a day for Bus263 + the cost of paying the company (Bus263 pays the transfer)
        $fee = round($days * AppSettings::carMarkupDay() + array_sum(array_column($lines, 'amount')) * AppSettings::payoutCoverPct() / 100, 2);
        if ($fee > 0) $lines[] = ['label' => sprintf('Booking fee · %d day%s', $days, $days > 1 ? 's' : ''), 'amount' => $fee, 'fee' => true];
        return [
            'markup'    => $fee,
            'days'      => $days,
            'chauffeur' => $chauffeur,
            'lines'     => $lines,
            'total'     => round(array_sum(array_column($lines, 'amount')), 2),
            'deposit'   => (float) $car->deposit,
        ];
    }

    public function carOut(object $c): array
    {
        return [
            'id' => (int) $c->id, 'name' => $c->name, 'company' => $c->company ?? '', 'company_phone' => $c->company_phone ?? '', 'category' => $c->category, 'seats' => (int) $c->seats, 'bags' => (int) $c->bags,
            'transmission' => $c->transmission, 'image' => self::mediaUrl($c->image), 'units' => (int) ($c->units ?? 1), 'operator_id' => $c->operator_id ? (int) $c->operator_id : null, 'daily_rate' => (float) $c->daily_rate,
            'chauffeur_daily_rate' => (float) $c->chauffeur_daily_rate, 'chauffeur_required' => (bool) $c->chauffeur_required,
            'one_way_fee' => (float) $c->one_way_fee, 'deposit' => (float) $c->deposit,
            'features' => array_values(array_filter(array_map('trim', explode(',', (string) $c->features)))),
        ];
    }

    /** Uploaded files are stored as image/…; links and site paths pass through. */
    public static function mediaUrl(?string $path): ?string
    {
        if (!$path) return null;
        if (preg_match('#^(https?:)?//#', $path) || $path[0] === '/') return $path;
        return rtrim(base_url(), '/') . '/public/' . ltrim($path, '/');
    }

    // ---------------------------------------------------------------- trains

    public function trains(?int $from = null, ?int $to = null, ?string $date = null): array
    {
        $b = $this->db->table('mobility_trains')->where('status', 1)->where('deleted_at', null);
        if ($from) $b->where('from_location_id', $from);
        if ($to) $b->where('to_location_id', $to);
        $rows = $b->orderBy('departs')->get()->getResult();
        if ($date) {
            $dow = date('N', strtotime($date));
            $rows = array_values(array_filter($rows, fn ($t) => in_array($dow, explode(',', (string) $t->days), true)));
        }
        return $rows;
    }

    public function trainOut(object $t, ?string $date = null): array
    {
        $fares = json_decode((string) $t->fares, true) ?: [];
        $dep = strtotime('2000-01-01 ' . $t->departs);
        $arr = strtotime('2000-01-01 ' . $t->arrives) + 86400 * (int) $t->arrive_day_offset;
        return [
            'id' => (int) $t->id, 'operator' => $t->operator, 'service_name' => $t->service_name,
            'from_location_id' => (int) $t->from_location_id, 'to_location_id' => (int) $t->to_location_id,
            'from' => $this->name($t->from_location_id), 'to' => $this->name($t->to_location_id),
            'departs' => $t->departs, 'arrives' => $t->arrives, 'arrive_day_offset' => (int) $t->arrive_day_offset,
            'duration_minutes' => (int) (($arr - $dep) / 60), 'days' => array_map('intval', explode(',', (string) $t->days)),
            'fares' => array_map('floatval', $fares), 'notes' => $t->notes, 'date' => $date,
        ];
    }

    // ---------------------------------------------------------------- passes

    /** Paid working days per route-pass period; weekends ride free on week and month passes. */
    public const ROUTE_PASS_DAYS = ['day' => 1, 'week' => 5, 'month' => 20];
    public const ROUTE_PASS_LABEL = ['day' => 'Day pass', 'week' => 'Week pass', 'month' => 'Month pass'];

    /** Kombi routes sold as route passes in a city. */
    public function cityRoutes(?int $city = null): array
    {
        $b = $this->db->table('mobility_city_routes')->where('status', 1)->where('deleted_at', null);
        if ($city) $b->where('location_id', $city);
        return array_map(fn ($r) => ['id' => (int) $r->id, 'location_id' => (int) $r->location_id, 'city' => $this->name((int) $r->location_id), 'from' => $r->from_place, 'to' => $r->to_place, 'fare' => (float) $r->fare],
            $b->orderBy('sort')->orderBy('id')->get()->getResult());
    }

    /**
     * Route pass price. The operator gets the full cash value (fare × 2 trips × paid days per route);
     * Bus263 adds $1 per pass + the cost of paying the operator. Returns [operator, markup, total].
     */
    public static function routePassPrice(array $fares, string $period): array
    {
        $days = self::ROUTE_PASS_DAYS[$period] ?? 5;
        $operator = round(array_sum($fares) * 2 * $days, 2);
        $markup = round(AppSettings::passMarkupPerson(), 2); // flat $1 per pass (user: week $10 + $1 = $11, month $40 + $1 = $41)
        return [$operator, $markup, round($operator + $markup, 2)];
    }

    /** Active passes for a city. Operator passes show only while the operator is verified. */
    public function passes(?int $city = null): array
    {
        $b = $this->db->table('mobility_passes p')->select('p.*, o.name AS operator_name, o.vehicle AS operator_vehicle')
            ->join('pass_operators o', 'o.id = p.operator_id', 'left')
            ->where('p.status', 1)->where('p.deleted_at', null)
            ->groupStart()->where('p.operator_id', null)->orGroupStart()->where('o.status', 'verified')->where('o.deleted_at', null)->groupEnd()->groupEnd();
        if ($city) $b->where('p.location_id', $city);
        return $b->orderBy('p.location_id')->orderBy('p.price', 'DESC')->get()->getResult();
    }

    /** Bookings that hold a seat on a commute pass today: not cancelled, and not yet ended. */
    public function seatsTaken(array $passIds): array
    {
        $out = array_fill_keys($passIds, 0);
        if (!$passIds) return $out;
        $rows = $this->db->query("SELECT CAST(JSON_UNQUOTE(JSON_EXTRACT(details, '$.pass_id')) AS UNSIGNED) pid, COUNT(*) n
            FROM mobility_requests WHERE kind = 'pass' AND deleted_at IS NULL AND " . Bookings::HOLDING_SQL . "
              AND JSON_UNQUOTE(JSON_EXTRACT(details, '$.period')) = 'Commute'
              AND JSON_UNQUOTE(JSON_EXTRACT(details, '$.end')) >= CURDATE()
              AND CAST(JSON_UNQUOTE(JSON_EXTRACT(details, '$.pass_id')) AS UNSIGNED) IN (" . implode(',', array_map('intval', $passIds)) . ")
            GROUP BY pid")->getResult();
        foreach ($rows as $r) $out[(int) $r->pid] = (int) $r->n;
        return $out;
    }

    public function passOut(object $p, ?int $taken = null): array
    {
        $out = [
            'id' => (int) $p->id, 'location_id' => (int) $p->location_id, 'city' => $this->name($p->location_id),
            'name' => $p->name, 'period' => $p->period, 'scope' => $p->scope, 'price' => (float) $p->price,
            'rides' => $p->rides, 'description' => $p->description,
            'tiers' => self::tiers($p),
            'operator' => ($p->operator_name ?? null) ?: null,
        ];
        if ($p->period === 'Commute') {
            $seats = (int) $p->seats;
            $out += [
                'from' => $p->from_place, 'to' => $p->to_place, 'depart_time' => $p->depart_time, 'return_time' => $p->return_time ?: null,
                'weekdays' => array_map('intval', array_filter(explode(',', (string) $p->weekdays))),
                'seats' => $seats, 'seats_left' => $taken === null ? $seats : max(0, $seats - $taken),
                'price_month' => (float) $p->price_month > 0 ? (float) $p->price_month : null,
                'vehicle' => ($p->vehicle ?? '') ?: (($p->operator_vehicle ?? '') ?: null),
                'route_request_id' => $p->route_request_id ? (int) $p->route_request_id : null,
            ];
        }
        return $out;
    }

    /** All passes for a city, with seats left on commute passes. */
    public function passesOut(?int $city = null): array
    {
        $rows = $this->passes($city);
        $taken = $this->seatsTaken(array_map(fn ($p) => (int) $p->id, array_filter($rows, fn ($p) => $p->period === 'Commute')));
        return array_map(fn ($p) => $this->passOut($p, $p->period === 'Commute' ? $taken[(int) $p->id] : null), $rows);
    }

    // ---------------------------------------------------------------- route requests

    /** "Chitungwiza", "chitungwiza " and "Chitungwiza." are the same place. */
    public static function placeKey(string $s): string
    {
        $plain = strtolower(trim($s));
        $core = preg_replace('/[^a-z0-9]+/', '', preg_replace('/\b(the|cbd|centre|center|city|town|area|suburb)\b/', ' ', $plain));
        return $core !== '' ? $core : 'town'; // "Town", "CBD", "City centre" are all the centre
    }

    public static function routeKey(int $city, string $from, string $to): string
    {
        return $city . '|' . self::placeKey($from) . '|' . self::placeKey($to);
    }

    /**
     * Open route requests with demand: wanted = people who asked, offered = seats operators have put on it
     * (their commute passes linked to this request), open = wanted − offered.
     */
    public function routes(?int $city = null, ?int $id = null, bool $withClosed = false): array
    {
        $b = $this->db->table('route_requests')->where('deleted_at', null);
        if (!$withClosed) $b->where('status', 'open');
        if ($city) $b->where('location_id', $city);
        if ($id) $b->where('id', $id);
        $rows = $b->get()->getResult();
        if (!$rows) return [];
        $ids = array_map(fn ($r) => (int) $r->id, $rows);
        $in = implode(',', $ids);

        $votes = []; $times = [];
        foreach ($this->db->query("SELECT route_request_id rid, COUNT(*) n, MAX(created_at) last FROM route_votes WHERE route_request_id IN ($in) GROUP BY rid")->getResult() as $v) {
            $votes[(int) $v->rid] = $v;
        }
        foreach ($this->db->query("SELECT route_request_id rid, depart_time d, return_time r FROM route_votes WHERE route_request_id IN ($in)")->getResult() as $v) {
            $times[(int) $v->rid]['d'][] = $v->d;
            $times[(int) $v->rid]['r'][] = $v->r;
        }
        $offers = [];
        foreach ($this->passes() as $p) {
            if ($p->period === 'Commute' && $p->route_request_id && in_array((int) $p->route_request_id, $ids, true)) $offers[(int) $p->route_request_id][] = $p;
        }
        $taken = $this->seatsTaken(array_map(fn ($p) => (int) $p->id, array_merge([], ...array_values($offers))));

        $out = [];
        foreach ($rows as $r) {
            $wanted = (int) ($votes[(int) $r->id]->n ?? 0);
            $bids = array_map(fn ($p) => $this->passOut($p, $taken[(int) $p->id] ?? 0), $offers[(int) $r->id] ?? []);
            usort($bids, fn ($a, $b) => $a['price'] <=> $b['price']);
            $offered = array_sum(array_column($bids, 'seats'));
            $out[] = [
                'id' => (int) $r->id, 'location_id' => (int) $r->location_id, 'city' => $this->name($r->location_id),
                'from' => $r->from_place, 'to' => $r->to_place, 'depart_time' => $r->depart_time, 'return_time' => $r->return_time ?: null,
                'weekdays' => array_map('intval', array_filter(explode(',', (string) $r->weekdays))),
                'depart_window' => self::window(array_merge([$r->depart_time], $times[(int) $r->id]['d'] ?? [])),
                'return_window' => self::window(array_merge([$r->return_time], $times[(int) $r->id]['r'] ?? [])),
                'wanted' => $wanted, 'offered' => $offered, 'open' => max(0, $wanted - $offered),
                'bids' => $bids, 'status' => $r->status, 'created_at' => $r->created_at, 'last_vote_at' => $votes[(int) $r->id]->last ?? $r->created_at,
            ];
        }
        // most unmet demand first, then newest
        usort($out, fn ($a, $b) => [$b['open'], $b['wanted'], $b['created_at']] <=> [$a['open'], $a['wanted'], $a['created_at']]);
        return $out;
    }

    public static function cleanWeekdays($v): string
    {
        $days = array_unique(array_filter(array_map('intval', is_array($v) ? $v : explode(',', (string) $v)), fn ($d) => $d >= 1 && $d <= 7));
        sort($days);
        return $days ? implode(',', $days) : '1,2,3,4,5';
    }

    public static function minutes(?string $hhmm): int
    {
        return preg_match('/^(\d\d):(\d\d)$/', (string) $hhmm, $m) ? (int) $m[1] * 60 + (int) $m[2] : 0;
    }

    /** "06:00–06:30" from a list of times, or the single time. */
    public static function window(array $times): ?array
    {
        $times = array_values(array_filter($times));
        if (!$times) return null;
        sort($times);
        return ['from' => $times[0], 'to' => end($times)];
    }

    public static function cleanTime($v): ?string
    {
        return preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', (string) $v) ? (string) $v : null;
    }

    /** Group price tiers: [{min,max,price,per:'trip'|'person'}], or [] for a flat price. */
    public static function tiers(object $p): array
    {
        $t = json_decode((string) ($p->price_tiers ?? ''), true);
        return is_array($t) ? array_values(array_filter($t, fn($x) => isset($x['min'], $x['price']))) : [];
    }

    /** Price for a number of people: tiered when tiers exist, otherwise the flat price. */
    public static function tierPrice(object $p, int $pax): float
    {
        foreach (self::tiers($p) as $t) {
            if ($pax >= (int) $t['min'] && ($t['max'] === null || $pax <= (int) $t['max'])) {
                return round(($t['per'] ?? 'trip') === 'person' ? $pax * (float) $t['price'] : (float) $t['price'], 2);
            }
        }
        return (float) $p->price;
    }

    // ---------------------------------------------------------------- requests

    public function newRef(string $kind): string
    {
        $alphabet = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; // no 0/O/1/I/L
        do {
            $code = '';
            for ($i = 0; $i < 6; $i++) $code .= $alphabet[random_int(0, strlen($alphabet) - 1)];
            $ref = strtoupper(substr($kind, 0, 3)) . '-' . $code;
        } while ($this->db->table('mobility_requests')->where('ref', $ref)->countAllResults());
        return $ref;
    }

    public function fmt($n): string
    {
        $n = (float) $n;
        return fmod($n, 1.0) == 0.0 ? number_format($n, 0) : number_format($n, 2);
    }
}
