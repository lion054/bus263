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
 *  - Road Wolf and CityLink (same booking system): their seat page shows the coach, its numbering and the
 *    taken seats, but opening it creates an (empty) reservation on their side. So it is read only when one
 *    of our customers opens that trip's seat map, at most once per departure every 5 minutes, never for
 *    search results, and no seat is ever tapped (tapping holds a seat).
 */
class LiveSeats
{
    private const EXTRACITY = 'https://www.extracity.co.zw/wp-json/extracity-mobile/v1/customer';
    private const CAG = 'https://cagtours.co.zw/api/public';
    /** Operators on the same PHP booking system: base URL of their /book folder. */
    private const DANDIRA = [
        'roadwolf' => ['name' => 'Road Wolf', 'base' => 'https://online.roadwolfzw.com/book'],
        'citylink' => ['name' => 'CityLink', 'base' => 'https://www.citylinkcoaches.co.zw/soa/book'],
    ];
    private const DANDIRA_SEATS_TTL = 300;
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
        if (strpos(str_replace(' ', '', $n), 'roadwolf') !== false) return 'roadwolf';
        if (strpos(str_replace(' ', '', $n), 'citylink') !== false) return 'citylink';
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
        if (isset(self::DANDIRA[$src])) return $this->dandiraSnapshot($src, $from, $to, $date, $depart);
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
        if (isset(self::DANDIRA[$src])) {
            // only what a customer's seat-map view already fetched: never open their seat page for a list
            $deps = cache()->get('dd_deps_' . md5("$src|$from|$to|$date"));
            $dep = is_array($deps) ? self::closest($deps['data'] ?? [], $depart, 'time') : null;
            $snap = $dep ? cache()->get('dd_seats_' . md5($src . '|' . $dep['schedule'])) : null;
            return is_array($snap) ? ['available' => $snap['data']['total'] - count($snap['data']['booked']), 'total' => $snap['data']['total'], 'depart' => $dep['time']] : null;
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
        $taken = array_flip(array_merge($live['booked'], $live['shown_taken'] ?? [], array_map('strval', $ours)));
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

    /**
     * An operator's real timetable for a route and date: [[time "H:i", arrive "H:i"|null, fare|null], …].
     * Read-only pages only (search / departures / schedule list). Null when the operator has no feed.
     */
    /** Extra City trip_code prefixes: where the bus starts. */
    private const EXTRACITY_ORIGINS = ['HRE' => 'Harare', 'BYO' => 'Bulawayo', 'VF' => 'Victoria Falls', 'VFA' => 'Victoria Falls', 'HW' => 'Hwange', 'HWA' => 'Hwange', 'GWE' => 'Gweru', 'GW' => 'Gweru', 'KWE' => 'Kwekwe', 'BB' => 'Beitbridge', 'MUT' => 'Mutare', 'MSV' => 'Masvingo'];

    /**
     * What the operator really runs between two places on a date: [['time' => '06:30', 'arrive' => '14:00', 'fare' => 20.0,
     * 'origin' => 'Harare', 'origin_time' => '06:30' (Extra City only)], …], sorted, one per departure time; null for no feed.
     */
    public function timetable(string $src, string $from, string $to, string $date): ?array
    {
        $out = [];
        if ($src === 'extracity') {
            $res = $this->cached('ex_search_' . md5(strtolower("$from|$to|$date")), self::SEARCH_TTL, fn () => $this->get(self::EXTRACITY . '/trips/search', ['from' => $this->exName($from), 'to' => $this->exName($to), 'date' => $date]));
            foreach ($res['data']['results'] ?? [] as $t) {
                $d = ['time' => $t['boarding_time'], 'arrive' => $t['dropping_time'] ?? null, 'fare' => isset($t['fare_amount']) ? (float) $t['fare_amount'] : null];
                // trip_code names the bus: "HRE0630" is the 06:30 from Harare, wherever you board it
                if (preg_match('/^([A-Z]+)(\d{2})(\d{2})$/', (string) ($t['trip_code'] ?? ''), $m) && isset(self::EXTRACITY_ORIGINS[$m[1]])) {
                    $d['origin'] = self::EXTRACITY_ORIGINS[$m[1]];
                    $d['origin_time'] = $m[2] . ':' . $m[3];
                }
                $out[] = $d;
            }
        } elseif ($src === 'cag') {
            $routeId = self::cagId($from) . '_' . self::cagId($to);
            if (!preg_match('/^[a-z_]+$/', $routeId)) return [];
            $res = $this->cached('cag_dep_' . md5("$routeId|$date"), self::SEARCH_TTL, fn () => $this->get(self::CAG . '/departures', ['routeId' => $routeId, 'travelDate' => $date]));
            $fare = $res['data']['route']['fare'] ?? null;
            // a sold-out or closed departure still runs: list it too
            foreach ($res['data']['departures'] ?? [] as $d) $out[] = ['time' => $d['departureTime'], 'arrive' => $d['arrivalTime'] ?? null, 'fare' => $fare !== null ? (float) $fare : null];
        } elseif (isset(self::DANDIRA[$src])) {
            foreach ($this->dandiraDepartures($src, $from, $to, $date) as $d) $out[] = ['time' => $d['time'], 'arrive' => $d['arrive'] ?? null, 'fare' => $d['fare'] ?: null];
        } else {
            return null;
        }
        // drop duplicates (two coaches on one departure)
        $seen = [];
        $out = array_values(array_filter($out, function ($d) use (&$seen) {
            $k = $d['time'] . '|' . ($d['origin'] ?? '') . ($d['origin_time'] ?? '');
            if (isset($seen[$k])) return false;
            return $seen[$k] = true;
        }));
        usort($out, fn ($a, $b) => strcmp($a['time'], $b['time']));
        return $out;
    }

    /** CAG's fare for every route it sells: "harare_gweru" => 15. */
    public function cagFares(): array
    {
        $res = $this->cached('cag_routes', 3600, fn () => $this->get(self::CAG . '/routes', []));
        $out = [];
        foreach ($res['data']['routes'] ?? [] as $r) if (isset($r['routeId'], $r['fare'])) $out[$r['routeId']] = (float) $r['fare'];
        return $out;
    }

    public static function cagRouteId(string $from, string $to): string
    {
        return self::cagId($from) . '_' . self::cagId($to);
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
        $seats = array_values(array_filter(array_merge(...$grid), fn ($c) => $c !== null && $c !== '#driver'));
        $total = count($seats) ?: (int) $dep['capacity'];
        // CAG publishes how many seats are left, not which. Show that many green: the rest are marked
        // taken in a fixed per-departure order (stable between page views), for display only.
        $ref = (string) ($dep['tripInstanceId'] ?? $dep['tripId'] ?? '');
        usort($seats, fn ($a, $b) => strcmp(md5($ref . '|' . $a), md5($ref . '|' . $b)));
        $shownTaken = array_slice($seats, 0, max(0, $total - (int) $dep['seatsRemaining']));
        return [
            'source' => 'cag',
            'operator' => 'CAG',
            'trip_ref' => (string) ($dep['tripInstanceId'] ?? $dep['tripId'] ?? ''),
            'depart' => (string) $dep['departureTime'],
            'bus' => trim(($dep['busMake'] ?? '') . ' ' . ($dep['busReg'] ?? '')),
            'total' => $total,
            'available' => (int) $dep['seatsRemaining'],
            'booked' => [],
            'shown_taken' => $shownTaken,
            'grid' => $grid,
            'fetched_at' => (int) $dep['_at'],
            'stale' => (bool) $dep['_stale'],
            'exact' => false,
        ];
    }

    // ------------------------------------------------------------------ Road Wolf / CityLink

    /** Their station list: lower-case name => id (from the departure select on booking.php). */
    private function dandiraStations(string $src): array
    {
        $res = $this->cached('dd_st_' . $src, 86400, function () use ($src) {
            $html = $this->dandiraHttp($src, 'GET', 'booking.php');
            if ($html === null || !preg_match_all('/<option value="(\d+)">([^<]+)<\/option>/', $html, $m, PREG_SET_ORDER)) return null;
            $out = [];
            foreach ($m as $o) if ((int) $o[1] > 0) $out[strtolower(trim($o[2]))] = (int) $o[1];
            return $out ?: null;
        });
        return $res['data'] ?? [];
    }

    /** Departures on a date: [[time, schedule, fare, coach], …] (their schedule page creates nothing). */
    private function dandiraDepartures(string $src, string $from, string $to, string $date): array
    {
        $st = $this->dandiraStations($src);
        $a = $st[strtolower(trim(explode(',', $from)[0]))] ?? null;
        $b = $st[strtolower(trim(explode(',', $to)[0]))] ?? null;
        if (!$a || !$b) return [];
        $res = $this->cached('dd_deps_' . md5("$src|$from|$to|$date"), 600, function () use ($src, $a, $b, $date) {
            $jar = $this->jar();
            $this->dandiraHttp($src, 'GET', 'booking.php', [], $jar);
            $html = $this->dandiraHttp($src, 'POST', 'selectschedule.php', ['fromselect' => $a, 'toselect' => $b, 'date' => date('m/d/Y', strtotime($date)), 'button' => 'Click to Lookup'], $jar);
            @unlink($jar);
            if ($html === null) return null;
            $out = [];
            foreach (preg_split('/<label class="rw-card rw-trip">/', $html) as $block) {
                if (!preg_match('/name="schedule"[^>]*value="([^"]+)"/', $block, $v) || !preg_match('/rw-time">(\d{1,2}:\d{2})<small>Departs/', $block, $t)) continue;
                preg_match('/rw-time">(\d{1,2}:\d{2})<small>Arrives/', $block, $arr);
                preg_match('/USD\s*([\d.]+)/', $block, $f);
                preg_match('/rw-coach">Coach<br>([^<]+)/', $block, $c);
                $out[] = ['time' => $t[1], 'arrive' => $arr[1] ?? null, 'schedule' => $v[1], 'fare' => (float) ($f[1] ?? 0), 'coach' => trim($c[1] ?? '')];
            }
            return $out;
        });
        return $res['data'] ?? [];
    }

    private function dandiraSnapshot(string $src, string $from, string $to, string $date, string $depart): ?array
    {
        $dep = self::closest($this->dandiraDepartures($src, $from, $to, $date), $depart, 'time');
        if (!$dep || !preg_match('/^[A-Za-z0-9+\/=]+$/', $dep['schedule'])) return null;
        $res = $this->cached('dd_seats_' . md5($src . '|' . $dep['schedule']), self::DANDIRA_SEATS_TTL, function () use ($src, $dep) {
            $jar = $this->jar();
            $this->dandiraHttp($src, 'GET', 'booking.php', [], $jar);
            $html = $this->dandiraHttp($src, 'POST', 'selectseat.php', ['schedule' => $dep['schedule'], 'button' => 'Next: choose seats'], $jar);
            @unlink($jar);
            if ($html === null || !preg_match('/var \$themap=(\[.*?\]);/s', $html, $m)) return null;
            preg_match('/var \$blocked=(\[.*?\]);/s', $html, $b);
            $blocked = array_flip(json_decode($b[1] ?? '[]', true) ?: []);
            $grid = [];
            $booked = [];
            $total = 0;
            foreach (json_decode(str_replace("'", '"', $m[1]), true) ?: [] as $row) {
                $line = [];
                preg_match_all('/f\[(\d+),([^\]]+)\]|_/', $row, $cells, PREG_SET_ORDER);
                foreach ($cells as $c) {
                    if (empty($c[1])) { $line[] = null; continue; }
                    $line[] = $c[2];
                    $total++;
                    if (isset($blocked[$c[1]])) $booked[] = $c[2];
                }
                $grid[] = $line;
            }
            return $grid ? ['grid' => $grid, 'booked' => $booked, 'total' => $total] : null;
        });
        if (!$res) return null;
        $d = $res['data'];
        return [
            'source' => $src,
            'operator' => self::DANDIRA[$src]['name'],
            'trip_ref' => $dep['schedule'],
            'depart' => $dep['time'],
            'bus' => $dep['coach'] ?: null,
            'total' => $d['total'],
            'available' => $d['total'] - count($d['booked']),
            'booked' => $d['booked'],
            'grid' => $d['grid'],
            'fetched_at' => (int) $res['at'],
            'stale' => !empty($res['stale']),
            'exact' => true,
        ];
    }

    private function jar(): string
    {
        return tempnam(sys_get_temp_dir(), 'b263');
    }

    private function dandiraHttp(string $src, string $method, string $page, array $form = [], ?string $jar = null): ?string
    {
        $base = self::DANDIRA[$src]['base'];
        $ch = curl_init("$base/$page");
        $opt = [CURLOPT_RETURNTRANSFER => true, CURLOPT_FOLLOWLOCATION => true, CURLOPT_TIMEOUT => 8, CURLOPT_CONNECTTIMEOUT => 4,
            CURLOPT_USERAGENT => 'Mozilla/5.0 (compatible; Bus263/1.0; +https://bus.co.zw)', CURLOPT_REFERER => "$base/booking.php"];
        if ($jar) $opt += [CURLOPT_COOKIEJAR => $jar, CURLOPT_COOKIEFILE => $jar];
        if ($method === 'POST') $opt += [CURLOPT_POST => true, CURLOPT_POSTFIELDS => http_build_query($form)];
        curl_setopt_array($ch, $opt);
        $body = curl_exec($ch);
        $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        return ($body !== false && $code === 200) ? (string) $body : null;
    }

    /** The item whose $key time is closest to $depart, within MATCH_MINUTES. */
    private static function closest(array $items, string $depart, string $key): ?array
    {
        $want = self::minutes($depart);
        if ($want === null) return null;
        $best = null;
        $gap = self::MATCH_MINUTES + 1;
        foreach ($items as $it) {
            $m = self::minutes((string) ($it[$key] ?? ''));
            if ($m === null) continue;
            $g = min(abs($m - $want), 1440 - abs($m - $want));
            if ($g < $gap) { $best = $it; $gap = $g; }
        }
        return $best;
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
