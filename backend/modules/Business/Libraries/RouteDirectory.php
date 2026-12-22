<?php

namespace Modules\Business\Libraries;

/**
 * Every bus route sold on Bus263 and its timetable, for the public route pages, the sitemap, llms.txt and the MCP server.
 * A route is any leg (subtrip) of a running trip: Harare → Bulawayo, but also Kwekwe → Bulawayo on the same bus.
 */
class RouteDirectory
{
    private $db;
    private ?array $locs = null;

    public function __construct()
    {
        $this->db = \Config\Database::connect();
    }

    /** id => ['id', 'name', 'short', 'country', 'slug'] for every place a bus stops. */
    public function places(): array
    {
        if ($this->locs !== null) return $this->locs;
        $this->locs = [];
        foreach ($this->db->table('locations')->select('id, name')->where('deleted_at', null)->get()->getResult() as $l) {
            $parts = array_map('trim', explode(',', $l->name));
            $this->locs[(int) $l->id] = ['id' => (int) $l->id, 'name' => $l->name, 'short' => $parts[0], 'country' => $parts[1] ?? 'Zimbabwe', 'slug' => self::slug($parts[0])];
        }
        return $this->locs;
    }

    public static function slug(string $s): string
    {
        return trim(preg_replace('/[^a-z0-9]+/', '-', strtolower($s)), '-');
    }

    /** "harare-to-bulawayo" => [fromId, toId], or null. */
    public function parse(string $slug): ?array
    {
        if (!preg_match('/^([a-z0-9-]+?)-to-([a-z0-9-]+)$/', $slug, $m)) return null;
        $from = $this->bySlug($m[1]);
        $to = $this->bySlug($m[2]);
        return $from && $to && $from !== $to ? [$from, $to] : null;
    }

    private function bySlug(string $slug): ?int
    {
        foreach ($this->places() as $p) if ($p['slug'] === $slug) return $p['id'];
        return null;
    }

    /** A place from what a person or an AI typed: "harare", "Vic Falls", "Joburg". */
    public function find(string $q): ?array
    {
        $q = strtolower(trim($q));
        $alias = ['vic falls' => 'victoria falls', 'vf' => 'victoria falls', 'joburg' => 'johannesburg', 'jozi' => 'johannesburg', 'jhb' => 'johannesburg', 'byo' => 'bulawayo', 'hre' => 'harare', 'beit bridge' => 'beitbridge', 'pta' => 'pretoria'];
        $q = $alias[$q] ?? $q;
        $best = null;
        foreach ($this->places() as $p) {
            $n = strtolower($p['short']);
            if ($n === $q || strtolower($p['name']) === $q) return $p;
            if (!$best && $q !== '' && str_starts_with($n, $q)) $best = $p;
        }
        return $best;
    }

    public static function routeSlug(array $from, array $to): string
    {
        return $from['slug'] . '-to-' . $to['slug'];
    }

    /** All routes: [['from' => place, 'to' => place, 'slug', 'departures' => n, 'operators' => n, 'min_fare' => x]], busiest first. */
    public function routes(): array
    {
        $rows = $this->db->query(
            "SELECT s.pick_location_id f, s.drop_location_id t, COUNT(DISTINCT s.trip_id) n, COUNT(DISTINCT tr.company_id) ops, MIN(CAST(s.adult_fair AS DECIMAL(10,2))) fare
             FROM subtrips s JOIN trips tr ON tr.id = s.trip_id
             WHERE s.status = 1 AND s.deleted_at IS NULL AND tr.status = 1 AND tr.deleted_at IS NULL
             GROUP BY s.pick_location_id, s.drop_location_id"
        )->getResult();
        $P = $this->places();
        $out = [];
        foreach ($rows as $r) {
            if (!isset($P[(int) $r->f], $P[(int) $r->t]) || (int) $r->f === (int) $r->t) continue;
            $out[] = ['from' => $P[(int) $r->f], 'to' => $P[(int) $r->t], 'slug' => self::routeSlug($P[(int) $r->f], $P[(int) $r->t]),
                'departures' => (int) $r->n, 'operators' => (int) $r->ops, 'min_fare' => (float) $r->fare];
        }
        // what people search for: big-city pairs first, then by buses a day
        $w = ['harare' => 6, 'bulawayo' => 6, 'johannesburg' => 5, 'victoria-falls' => 4, 'mutare' => 4, 'pretoria' => 3, 'gweru' => 3, 'masvingo' => 3, 'beitbridge' => 3, 'kariba' => 2, 'hwange' => 2, 'kwekwe' => 2, 'chinhoyi' => 2, 'kadoma' => 2, 'zvishavane' => 2, 'gwanda' => 2, 'chiredzi' => 2];
        foreach ($out as &$r) $r['rank'] = ($w[$r['from']['slug']] ?? 1) * ($w[$r['to']['slug']] ?? 1) * (1 + log(1 + $r['departures']));
        unset($r);
        usort($out, fn ($a, $b) => $b['rank'] <=> $a['rank']);
        return $out;
    }

    /**
     * Daily departures from $from to $to, by time: [['trip_id', 'subtrip_id', 'operator', 'operator_slug', 'depart' => '06:30',
     * 'arrive' => '14:00', 'minutes', 'next_day', 'fare', 'child_fare', 'bus', 'seats', 'luggage_kg', 'via' => [names]]].
     */
    public function departures(int $from, int $to): array
    {
        $rows = $this->db->query(
            "SELECT s.id sid, s.trip_id, s.adult_fair, s.child_fair, s.stoppage legstops, tr.company_id, tr.company_name, tr.journey_hour, tr.pick_location_id tp, tr.free_luggage_kg,
                    sc.start_time, f.type fleet, f.total_seat, c.name cname, c.slug cslug, c.status cstatus
             FROM subtrips s JOIN trips tr ON tr.id = s.trip_id JOIN schedules sc ON sc.id = tr.schedule_id
             LEFT JOIN fleets f ON f.id = tr.fleet_id LEFT JOIN coach_companies c ON c.id = tr.company_id
             WHERE s.pick_location_id = ? AND s.drop_location_id = ? AND s.status = 1 AND s.deleted_at IS NULL AND tr.status = 1 AND tr.deleted_at IS NULL",
            [$from, $to]
        )->getResult();
        $P = $this->places();
        $out = [];
        foreach ($rows as $r) {
            $start = LiveSeats::minutes((string) $r->start_time);
            if ($start === null) continue;
            $offs = [];
            foreach ($this->db->table('trip_stop_times')->where('trip_id', $r->trip_id)->get()->getResult() as $o) $offs[(int) $o->location_id] = (int) $o->offset_min;
            $dep = $start + ($offs[$from] ?? 0);
            $len = isset($offs[$from], $offs[$to]) ? $offs[$to] - $offs[$from] : (int) round((float) $r->journey_hour * 60);
            $via = [];
            $stops = array_map('intval', array_filter(explode(',', (string) $r->legstops)));
            foreach (array_slice($stops, 1, -1) as $s) if (isset($P[$s])) $via[] = $P[$s]['short'];
            $op = $r->cname ?: $r->company_name;
            $out[] = [
                'trip_id' => (int) $r->trip_id, 'subtrip_id' => (int) $r->sid, 'operator' => $op, 'operator_slug' => $r->cstatus === 'active' && $r->cslug ? $r->cslug : null,
                'depart' => self::hm($dep % 1440), 'arrive' => self::hm(($dep + $len) % 1440), 'minutes' => $len, 'next_day' => intdiv($dep % 1440 + $len, 1440) > 0,
                'fare' => (float) $r->adult_fair, 'child_fare' => $r->child_fair !== '' && $r->child_fair !== null ? (float) $r->child_fair : null,
                'bus' => $r->fleet ?: null, 'seats' => $r->total_seat ? (int) $r->total_seat : null, 'luggage_kg' => $r->free_luggage_kg !== null ? (float) $r->free_luggage_kg : null, 'via' => $via,
            ];
        }
        usort($out, fn ($a, $b) => strcmp($a['depart'], $b['depart']));
        return $out;
    }

    /** Other routes worth linking from a route page: the way back, and more from the same origin and to the same destination. */
    public function related(int $from, int $to, int $limit = 12): array
    {
        $all = $this->routes();
        $back = array_values(array_filter($all, fn ($r) => $r['from']['id'] === $to && $r['to']['id'] === $from));
        $same = array_values(array_filter($all, fn ($r) => ($r['from']['id'] === $from xor $r['to']['id'] === $to) && !($r['from']['id'] === $to && $r['to']['id'] === $from)));
        return array_slice(array_merge($back, $same), 0, $limit);
    }

    public static function hm(int $m): string
    {
        return sprintf('%02d:%02d', intdiv($m, 60), $m % 60);
    }

    public static function duration(int $m): string
    {
        $h = intdiv($m, 60);
        $r = $m % 60;
        return $h ? ($h . 'h' . ($r ? ' ' . $r . 'm' : '')) : $r . 'm';
    }
}
