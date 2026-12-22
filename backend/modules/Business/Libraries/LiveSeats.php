<?php

namespace Modules\Business\Libraries;

/**
 * Live seat maps from operators' own booking systems, so our seat picker shows the real bus:
 * the operator's seat numbering, its layout and the seats already sold there.
 *
 * Read-only: we only call search and seat-map endpoints. Nothing is reserved or held on the
 * operator's side. Results are cached briefly; if the operator is unreachable we fall back to the
 * last copy we have (with its age), then to our own layout.
 *
 * Operators:
 *  - Extra City: public mobile-app search + per-trip seat map with sold seats (exact).
 *  - CAG: public departures (bus model, layout key, seats remaining) + CAG's own seat layouts
 *    (Data/cag_seat_layouts.json, copied from cagtours.co.zw). CAG does not publish which seats
 *    are sold, so the map is the real bus and numbering, the count is live, seats are not exact.
 * Road Wolf and CityLink only show seats by opening a reservation on their side, so they are not polled.
 */
class LiveSeats
{
    private const EXTRACITY = 'https://www.extracity.co.zw/wp-json/extracity-mobile/v1/customer';
    private const CAG = 'https://cagtours.co.zw/api/public';
    private const SEARCH_TTL = 180;   // seconds
    private const SEATS_TTL = 120;
    private const STALE_TTL = 86400;  // keep a last-known copy for a day
    private const MATCH_MINUTES = 20; // our departure vs theirs: only the same bus

    /** Our place names → Extra City's station names. */
    private const EXTRACITY_NAMES = ['victoria falls' => 'Vic Falls'];

    private $db;

    public function __construct()
    {
        $this->db = \Config\Database::connect();
    }

    /** Which live feed (if any) a company has. */
    public static function sourceFor(?string $companyName): ?string
    {
        $n = strtolower((string) $companyName);
        if (strpos(str_replace(' ', '', $n), 'extracity') !== false) return 'extracity';
        if (preg_match('/^cag\b/', $n)) return 'cag';
        return null;
    }

    /**
     * Live seat snapshot for one of our trips on a date.
     * $from / $to are our place names, $depart is our departure time ("06:30 AM" or "06:30").
     * Returns null when the operator has no feed or no departure close to ours.
     * Shape: [source, operator, trip_ref, depart, total, available, booked[], grid[][], fetched_at, stale]
     */
    public function forTrip(?string $companyName, string $from, string $to, string $date, string $depart): ?array
    {
        $src = self::sourceFor($companyName);
        if (!$src || !$from || !$to || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $date)) return null;
        if ($src === 'cag') return $this->cagSnapshot($from, $to, $date, $depart);
        $trip = $this->extracityMatch($from, $to, $date, $depart);
        if (!$trip) return null;
        $seats = $this->extracitySeats($trip['trip_snapshot_id'], $trip['boarding_point'], $trip['dropping_point']);
        if (!$seats || empty($seats['data']['seat_layout']['grid'])) return null;
        $d = $seats['data'];
        $booked = [];
        foreach ($d['seat_status'] ?? [] as $s) {
            if (($s['status'] ?? '') !== 'available') $booked[] = (string) $s['seat_no'];
        }
        return [
            'source' => 'extracity',
            'operator' => 'Extra City',
            'trip_ref' => (string) $trip['trip_snapshot_id'],
            'depart' => (string) $trip['boarding_time'],
            'total' => (int) ($d['seat_layout']['total_seats'] ?? 0),
            'available' => (int) ($d['available_count'] ?? 0),
            'booked' => $booked,
            'grid' => $d['seat_layout']['grid'],
            'fetched_at' => (int) $seats['at'],
            'stale' => !empty($seats['stale']),
            'exact' => true,
        ];
    }

    /** Just the seats-left count for search results (one search call per route and day, cached). */
    public function availableFor(?string $companyName, string $from, string $to, string $date, string $depart): ?array
    {
        $src = self::sourceFor($companyName);
        if ($src === 'cag') {
            $dep = $this->cagMatch($from, $to, $date, $depart);
            return $dep ? ['available' => (int) $dep['seatsRemaining'], 'total' => (int) $dep['capacity'], 'depart' => $dep['departureTime']] : null;
        }
        if ($src !== 'extracity') return null;
        $trip = $this->extracityMatch($from, $to, $date, $depart);
        return $trip ? ['available' => (int) $trip['available_seats'], 'total' => (int) ($trip['assigned_bus']['seat_capacity'] ?? 0), 'depart' => $trip['boarding_time']] : null;
    }

    /**
     * Context of one of our legs: [company name, from name, to name, departure "H:i" at the pick-up stop],
     * or null when its company has no live feed (cheap: no HTTP).
     */
    public function legContext(int $tripId, int $pickId, int $dropId): ?array
    {
        static $trips = [], $places = [];
        if (!isset($trips[$tripId])) {
            $trips[$tripId] = $this->db->table('trips t')
                ->select('t.id, t.pick_location_id, COALESCE(c.name, t.company_name) AS company, s.start_time')
                ->join('coach_companies c', 'c.id = t.company_id', 'left')
                ->join('schedules s', 's.id = t.schedule_id', 'left')
                ->where('t.id', $tripId)->get()->getRow();
        }
        $t = $trips[$tripId];
        if (!$t || !self::sourceFor($t->company)) return null;
        $name = function (int $id) use (&$places) {
            if (!isset($places[$id])) $places[$id] = (string) ($this->db->table('locations')->select('name')->where('id', $id)->get()->getRow()->name ?? '');
            return $places[$id];
        };
        $base = self::minutes((string) $t->start_time);
        if ($base === null) return null;
        $offset = 0;
        if ($pickId !== (int) $t->pick_location_id && $this->db->tableExists('trip_stop_times')) {
            $row = $this->db->table('trip_stop_times')->select('offset_min')->where('trip_id', $tripId)->where('location_id', $pickId)->get()->getRow();
            if (!$row) return null;
            $offset = (int) $row->offset_min;
        }
        $m = ($base + $offset) % 1440;
        return [$t->company, $name($pickId), $name($dropId), sprintf('%02d:%02d', intdiv($m, 60), $m % 60)];
    }

    /**
     * Our seat layout format (rowData / columns) built from the operator's grid. The buses are
     * right-hand drive: the first row holds the driver in the last column.
     * $ours = seat numbers already sold by us (not on the operator's system).
     */
    public static function layout(array $live, array $ours = []): array
    {
        $grid = $live['grid'];
        $cols = max(array_map('count', $grid));
        $taken = array_flip(array_merge($live['booked'], array_map('strval', $ours)));
        $full = isset($live['available']) && (int) $live['available'] <= 0;
        $rows = [];
        $hasDriver = (bool) array_filter($grid, fn ($line) => in_array('#driver', $line, true));
        if (!$hasDriver) {
            // right-hand drive: driver front right
            $grid = array_merge([array_merge(array_fill(0, $cols - 1, null), ['#driver'])], $grid);
        }
        foreach (array_values($grid) as $i => $line) {
            $row = ['row_no' => $i + 1, 'columns' => []];
            // one wheel per driver cab (right-most driver cell) even when the operator's grid spans two
            $wheel = null;
            foreach ($line as $c => $cell) if ($cell === '#driver') $wheel = $c;
            for ($c = 0; $c < $cols; $c++) {
                $cell = $line[$c] ?? null;
                if ($cell === '#driver') {
                    $row['columns'][] = ['column_no' => $c + 1, 'column_value' => $c === $wheel ? 1 : 3, 'column_element' => $c === $wheel ? 'Driver' : 'Blank', 'seat_no' => '', 'isBooked' => false];
                    continue;
                }
                $seat = $cell !== null && $cell !== '' ? (string) $cell : '';
                $row['columns'][] = [
                    'column_no' => $c + 1,
                    'column_value' => $seat === '' ? 3 : 2,
                    'column_element' => $seat === '' ? 'Blank' : 'Passenger',
                    'seat_no' => $seat,
                    'isBooked' => $seat !== '' && ($full || isset($taken[$seat])),
                ];
            }
            $rows[] = $row;
        }
        return [
            'layout_number' => $live['operator'] . ' · ' . $live['total'] . ' seats',
            'layout_id' => 0,
            'car_type' => 'Coach',
            'total_seat' => $live['total'],
            'total_row' => count($rows),
            'total_column' => $cols,
            'rowData' => $rows,
        ];
    }

    // ------------------------------------------------------------------ Extra City

    private function exName(string $place): string
    {
        $k = strtolower(trim(explode(',', $place)[0]));
        return self::EXTRACITY_NAMES[$k] ?? trim(explode(',', $place)[0]);
    }

    private function extracityMatch(string $from, string $to, string $date, string $depart): ?array
    {
        $res = $this->cached('ex_search_' . md5(strtolower("$from|$to|$date")), self::SEARCH_TTL, fn () => $this->get(self::EXTRACITY . '/trips/search', [
            'from' => $this->exName($from), 'to' => $this->exName($to), 'date' => $date,
        ]));
        $trips = $res['data']['results'] ?? [];
        $want = self::minutes($depart);
        if ($want === null || !$trips) return null;
        $best = null;
        $bestGap = self::MATCH_MINUTES + 1;
        foreach ($trips as $t) {
            $m = self::minutes($t['boarding_time'] ?? '');
            if ($m === null) continue;
            $gap = min(abs($m - $want), 1440 - abs($m - $want));
            if ($gap < $bestGap) {
                $best = $t;
                $bestGap = $gap;
            }
        }
        return $best;
    }

    private function extracitySeats(string $tripId, string $from, string $to): ?array
    {
        if (!preg_match('/^[\w:-]+$/', $tripId)) return null;
        return $this->cached('ex_seats_' . md5("$tripId|$from|$to"), self::SEATS_TTL, fn () => $this->get(self::EXTRACITY . '/trips/' . $tripId . '/seats', ['from' => $from, 'to' => $to]));
    }

    // ------------------------------------------------------------------ CAG

    private static function cagId(string $place): string
    {
        return strtolower(preg_replace('/\s+/', '_', trim(explode(',', $place)[0])));
    }

    private function cagMatch(string $from, string $to, string $date, string $depart): ?array
    {
        $routeId = self::cagId($from) . '_' . self::cagId($to);
        if (!preg_match('/^[a-z_]+$/', $routeId)) return null;
        $res = $this->cached('cag_dep_' . md5("$routeId|$date"), self::SEARCH_TTL, fn () => $this->get(self::CAG . '/departures', ['routeId' => $routeId, 'travelDate' => $date]));
        $deps = $res['data']['departures'] ?? [];
        $want = self::minutes($depart);
        if ($want === null || !$deps) return null;
        $best = null;
        $bestGap = self::MATCH_MINUTES + 1;
        foreach ($deps as $d) {
            if (!empty($d['isUnavailable'])) continue;
            $m = self::minutes($d['departureTime'] ?? '');
            if ($m === null) continue;
            $gap = min(abs($m - $want), 1440 - abs($m - $want));
            if ($gap < $bestGap) {
                $best = $d + ['_at' => $res['at'], '_stale' => !empty($res['stale'])];
                $bestGap = $gap;
            }
        }
        return $best;
    }

    private function cagSnapshot(string $from, string $to, string $date, string $depart): ?array
    {
        $dep = $this->cagMatch($from, $to, $date, $depart);
        if (!$dep) return null;
        static $layouts = null;
        if ($layouts === null) {
            $f = __DIR__ . '/../Data/cag_seat_layouts.json';
            $layouts = is_file($f) ? (json_decode((string) file_get_contents($f), true)['layouts'] ?? []) : [];
        }
        $l = $layouts[$dep['seatLayoutKey'] ?? ''] ?? null;
        if (!$l) return null;
        $grid = [];
        foreach ($l['rows'] as $cells) {
            $line = array_map(fn ($c) => $c === 'driver' ? '#driver' : (in_array($c, ['aisle', 'blank', 'spacer'], true) ? null : (string) $c), $cells);
            if (!array_filter($line, fn ($c) => $c !== null)) continue; // empty spacer rows
            $grid[] = $line;
        }
        $total = count(array_filter(array_merge(...$grid), fn ($c) => $c !== null && $c !== '#driver'));
        return [
            'source' => 'cag',
            'operator' => 'CAG',
            'trip_ref' => (string) ($dep['tripInstanceId'] ?? $dep['tripId'] ?? ''),
            'depart' => (string) $dep['departureTime'],
            'bus' => trim(($dep['busMake'] ?? '') . ' ' . ($dep['busReg'] ?? '')),
            'total' => $total ?: (int) $dep['capacity'],
            'available' => (int) $dep['seatsRemaining'],
            'booked' => [],
            'grid' => $grid,
            'fetched_at' => (int) $dep['_at'],
            'stale' => (bool) $dep['_stale'],
            'exact' => false,
        ];
    }

    // ------------------------------------------------------------------ plumbing

    /** Fresh copy within $ttl, else fetch; on failure fall back to the last good copy (stale). */
    private function cached(string $key, int $ttl, callable $fetch): ?array
    {
        $cache = cache();
        $hit = $cache->get($key);
        if (is_array($hit) && time() - $hit['at'] < $ttl) return $hit;
        $data = $fetch();
        if ($data !== null) {
            $hit = ['at' => time(), 'data' => $data];
            $cache->save($key, $hit, self::STALE_TTL);
            return $hit;
        }
        return is_array($hit) ? $hit + ['stale' => true] : null;
    }

    private function get(string $url, array $query): ?array
    {
        try {
            $res = \Config\Services::curlrequest(['timeout' => 6, 'connect_timeout' => 4, 'http_errors' => false])
                ->get($url, ['query' => $query, 'headers' => ['User-Agent' => 'Bus263/1.0 (+https://bus.co.zw)', 'Accept' => 'application/json']]);
            if ($res->getStatusCode() !== 200) return null;
            $j = json_decode($res->getBody(), true);
            return is_array($j) ? $j : null;
        } catch (\Throwable $e) {
            log_message('warning', 'LiveSeats: ' . $e->getMessage());
            return null;
        }
    }

    /** "06:30 AM" / "18:00" → minutes after midnight. */
    public static function minutes(string $t): ?int
    {
        $ts = strtotime('2000-01-01 ' . trim($t));
        return $ts === false ? null : (int) date('G', $ts) * 60 + (int) date('i', $ts);
    }
}
