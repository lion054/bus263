<?php

namespace Modules\Business\Libraries;

/**
 * Makes an operator's departures on Bus263 match what the operator really runs, from its own booking
 * system (LiveSeats::timetable — read-only pages).
 *
 * For each route between the operator's end points (e.g. Harare → Bulawayo):
 *  - a real departure that a longer route already covers (a Victoria Falls bus passing Bulawayo) is
 *    "through" traffic and needs no trip of its own;
 *  - our trip closest in time (within 60 min) to a real departure is kept and its time, arrival and
 *    fare are corrected;
 *  - a real departure we don't have is added, copied from a trip of ours that runs the same road
 *    (cut down to the right stops when the template is longer);
 *  - our departures the operator doesn't run are switched off (status 0, reversible), unless they
 *    already have tickets for upcoming dates.
 * Stop times are scaled to the real journey time; leg fares are scaled with the end-to-end fare, and for
 * CAG set to CAG's own published fare for that leg.
 */
class TimetableSync
{
    private const MATCH = 60;     // minutes: our departure ↔ real departure
    private const THROUGH = 45;   // minutes: real departure ↔ a longer route's time at that stop

    private $db;
    private LiveSeats $live;
    public array $log = [];

    public function __construct()
    {
        $this->db = \Config\Database::connect();
        $this->live = new LiveSeats();
    }

    /** Companies with a timetable feed: [id, name, source]. */
    public function companies(): array
    {
        $out = [];
        foreach ($this->db->table('coach_companies')->select('id, name')->get()->getResult() as $c) {
            $src = LiveSeats::sourceFor($c->name);
            if ($src) $out[] = ['id' => (int) $c->id, 'name' => $c->name, 'src' => $src];
        }
        return $out;
    }

    public function sync(array $company, string $date, bool $apply): array
    {
        $this->log = [];
        $all = $this->trips($company['id']);
        $trips = array_values(array_filter($all, fn ($t) => $t->on));
        if (!$trips) return ['date' => $date, 'found' => 0, 'routes' => 0, 'actions' => []];
        $names = $this->names();
        $ids = array_flip(array_map('strtolower', $names));

        // end points and the routes between them that some trip of ours runs
        $ends = [];
        foreach ($trips as $t) { $ends[$t->pick] = true; $ends[$t->drop] = true; }
        $pairs = [];
        foreach (array_keys($ends) as $a) foreach (array_keys($ends) as $b) {
            if ($a === $b) continue;
            $tpl = $this->template($trips, $a, $b);
            if ($tpl) $pairs["$a-$b"] = ['a' => $a, 'b' => $b, 'tpl' => $tpl, 'len' => $this->minutesBetween($tpl, $a, $b)];
        }
        // longest first: through traffic is credited to the longest route that runs it
        uasort($pairs, fn ($x, $y) => $y['len'] <=> $x['len']);

        $real = [];
        foreach ($pairs as $k => $p) {
            $real[$k] = $this->live->timetable($company['src'], $names[$p['a']], $names[$p['b']], $date) ?? [];
            usleep(300000);
        }

        $actions = [];
        $claimed = []; // operator bus "Harare|06:30" => route that runs it
        $through = []; // real stop times of buses passing our intermediate stops (Extra City)
        $running = []; // [stops => [loc => minute of day]] of every departure we keep or add
        foreach ($pairs as $k => $p) {
            $need = [];
            foreach ($real[$k] as $d) {
                $m = LiveSeats::minutes($d['time']);
                if ($m === null) continue;
                if (isset($d['origin'])) {
                    // the operator names the bus: it belongs to the longest route it is sold on and passes through the rest
                    $bus = $d['origin'] . '|' . $d['origin_time'];
                    $claimed[$bus] ??= $k;
                    if ($claimed[$bus] !== $k) {
                        $from = $ids[strtolower($d['origin'])] ?? null;
                        if ($from !== null) $through[] = ['from' => $from, 'start' => LiveSeats::minutes($d['origin_time']), 'a' => $p['a'], 'b' => $p['b'], 'm' => $m, 'arrive' => $d['arrive'] ? LiveSeats::minutes($d['arrive']) : null];
                        continue;
                    }
                } elseif ($this->isThrough($running, $p['a'], $p['b'], $m)) {
                    continue;
                }
                $need[] = $d + ['m' => $m];
            }
            $ours = array_values(array_filter($all, fn ($t) => $t->pick === $p['a'] && $t->drop === $p['b']));
            // pair real ↔ ours, smallest time gap first
            $cands = [];
            foreach ($need as $i => $d) foreach ($ours as $j => $t) {
                $g = $this->gap($d['m'], $t->dep);
                if ($g <= self::MATCH) $cands[] = [$g, $i, $j];
            }
            usort($cands, fn ($x, $y) => $x[0] <=> $y[0]);
            $usedR = $usedO = [];
            foreach ($cands as [$g, $i, $j]) {
                if (isset($usedR[$i]) || isset($usedO[$j])) continue;
                $usedR[$i] = $usedO[$j] = true;
                $actions[] = ['do' => 'update', 'trip' => $ours[$j], 'real' => $need[$i], 'pair' => $p];
            }
            foreach ($need as $i => $d) if (!isset($usedR[$i])) $actions[] = ['do' => 'add', 'real' => $d, 'pair' => $p];
            foreach ($ours as $j => $t) if (!isset($usedO[$j]) && $t->on) $actions[] = ['do' => 'off', 'trip' => $t, 'pair' => $p];
            // what now runs on this route, for the through check of shorter routes
            foreach ($need as $d) $running[] = $this->timesAt($p['tpl'], $p['a'], $p['b'], $d['m'], $this->dur($d));
        }

        $out = [];
        foreach ($actions as $a) {
            $p = $a['pair'];
            $route = $names[$p['a']] . ' → ' . $names[$p['b']];
            if ($a['do'] === 'update') {
                $t = $a['trip'];
                $new = $a['real'];
                $changes = [];
                if (!$t->on) $changes[] = 'runs again';
                if ($this->gap($new['m'], $t->dep) > 0) $changes[] = 'departs ' . self::hm($t->dep) . ' → ' . $new['time'];
                $nd = $this->dur($new);
                if ($nd && abs($nd - $t->dur) >= 10) $changes[] = 'journey ' . self::hmDur($t->dur) . ' → ' . self::hmDur($nd);
                if (!empty($new['fare']) && abs((float) $new['fare'] - (float) $t->fare) >= 0.5) $changes[] = 'fare $' . (float) $t->fare . ' → $' . (float) $new['fare'];
                if (!$changes) continue;
                $out[] = "~ $route " . self::hm($t->dep) . ' (trip ' . $t->id . '): ' . implode(', ', $changes);
                if ($apply) $this->applyUpdate($t, $new);
            } elseif ($a['do'] === 'add') {
                $out[] = "+ $route " . $a['real']['time'] . ($a['real']['arrive'] ? '–' . $a['real']['arrive'] : '') . (!empty($a['real']['fare']) ? ' $' . (float) $a['real']['fare'] : '') . ' (copied from trip ' . $p['tpl']->id . ')';
                if ($apply) $this->applyAdd($p['tpl'], $p['a'], $p['b'], $a['real']);
            } else {
                $t = $a['trip'];
                if ($this->hasUpcomingTickets($t->id)) {
                    $out[] = "! $route " . self::hm($t->dep) . ' (trip ' . $t->id . '): not run by the operator, kept because it has tickets';
                    continue;
                }
                $out[] = "- $route " . self::hm($t->dep) . ' (trip ' . $t->id . '): not run by the operator, switched off';
                if ($apply) $this->applyOff($t->id);
            }
        }
        $out = array_merge($out, $this->throughTimes($company['id'], $through, $names, $apply));
        if ($company['src'] === 'cag') $out = array_merge($out, $this->cagLegFares($company['id'], $apply));
        return ['date' => $date, 'found' => array_sum(array_map('count', $real)), 'routes' => count($pairs), 'actions' => $out];
    }

    // ------------------------------------------------------------------ reading

    private function trips(int $companyId): array
    {
        $rows = $this->db->query(
            "SELECT t.id, t.status, t.pick_location_id, t.drop_location_id, t.stoppage, t.adult_fair, t.child_fair, t.journey_hour, t.distance, s.start_time, s.end_time
             FROM trips t JOIN schedules s ON s.id = t.schedule_id
             WHERE t.company_id = ? AND t.deleted_at IS NULL",
            [$companyId]
        )->getResult();
        $out = [];
        foreach ($rows as $r) {
            $offs = [];
            foreach ($this->db->table('trip_stop_times')->where('trip_id', $r->id)->orderBy('seq')->get()->getResult() as $o) $offs[(int) $o->location_id] = (int) $o->offset_min;
            $stops = array_values(array_map('intval', array_filter(explode(',', (string) $r->stoppage))));
            $dep = LiveSeats::minutes((string) $r->start_time);
            if ($dep === null || count($stops) < 2) continue;
            $dur = $offs[(int) $r->drop_location_id] ?? (int) round((float) $r->journey_hour * 60);
            $out[] = (object) ['id' => (int) $r->id, 'pick' => (int) $r->pick_location_id, 'drop' => (int) $r->drop_location_id, 'stops' => $stops, 'offs' => $offs,
                'dep' => $dep, 'dur' => $dur, 'fare' => (float) $r->adult_fair, 'child' => (float) $r->child_fair, 'on' => (int) $r->status === 1];
        }
        return $out;
    }

    private function names(): array
    {
        $out = [];
        foreach ($this->db->table('locations')->select('id, name')->get()->getResult() as $l) $out[(int) $l->id] = $l->name;
        return $out;
    }

    /** A trip of ours whose stops include $a before $b (the exact route first, then the shortest that covers it). */
    private function template(array $trips, int $a, int $b): ?object
    {
        $best = null;
        foreach ($trips as $t) {
            $i = array_search($a, $t->stops, true);
            $j = array_search($b, $t->stops, true);
            if ($i === false || $j === false || $i >= $j || !isset($t->offs[$a], $t->offs[$b])) continue;
            if ($t->pick === $a && $t->drop === $b) return $t;
            if (!$best || count($t->stops) < count($best->stops)) $best = $t;
        }
        return $best;
    }

    private function minutesBetween(object $tpl, int $a, int $b): int
    {
        return ($tpl->offs[$b] ?? 0) - ($tpl->offs[$a] ?? 0);
    }

    /** Minute of day at every stop between $a and $b, leaving $a at $dep and taking $dur minutes. */
    private function timesAt(object $tpl, int $a, int $b, int $dep, ?int $dur): array
    {
        $base = $tpl->offs[$a];
        $len = max(1, $tpl->offs[$b] - $base);
        $scale = $dur ? $dur / $len : 1;
        $out = [];
        $on = false;
        foreach ($tpl->stops as $s) {
            if ($s === $a) $on = true;
            if ($on && isset($tpl->offs[$s])) $out[$s] = ($dep + (int) round(($tpl->offs[$s] - $base) * $scale)) % 1440;
            if ($s === $b) break;
        }
        return $out;
    }

    /** Is a real $a → $b departure at $m just a longer bus passing through? */
    private function isThrough(array $running, int $a, int $b, int $m): bool
    {
        foreach ($running as $times) {
            if (!isset($times[$a], $times[$b])) continue;
            $keys = array_keys($times);
            if (array_search($a, $keys, true) >= array_search($b, $keys, true)) continue;
            // where that bus starts, another time is another bus; further down the road, allow for timing slack
            $tol = array_key_first($times) === $a ? 10 : self::THROUGH;
            if ($this->gap($times[$a], $m) <= $tol) return true;
        }
        return false;
    }

    private function dur(array $d): ?int
    {
        if (empty($d['arrive'])) return null;
        $a = LiveSeats::minutes($d['time']);
        $b = LiveSeats::minutes($d['arrive']);
        if ($a === null || $b === null) return null;
        $x = ($b - $a + 1440) % 1440;
        return $x > 0 ? $x : null;
    }

    private function gap(int $x, int $y): int
    {
        $g = abs($x - $y);
        return min($g, 1440 - $g);
    }

    private function hasUpcomingTickets(int $tripId): bool
    {
        return $this->db->table('tickets')->where('trip_id', $tripId)->where('journeydata >=', date('Y-m-d'))->where('cancel_status', 0)->countAllResults() > 0;
    }

    // ------------------------------------------------------------------ writing

    private function scheduleId(int $dep, int $dur): int
    {
        $start = self::ampm($dep);
        $end = self::ampm(($dep + $dur) % 1440);
        $row = $this->db->table('schedules')->where('start_time', $start)->where('end_time', $end)->where('deleted_at', null)->get()->getRow();
        if ($row) return (int) $row->id;
        $now = date('Y-m-d H:i:s');
        $this->db->table('schedules')->insert(['start_time' => $start, 'end_time' => $end, 'status' => 1, 'created_at' => $now, 'updated_at' => $now]);
        return (int) $this->db->insertID();
    }

    private function applyUpdate(object $t, array $real): void
    {
        $dur = $this->dur($real) ?? $t->dur;
        $scale = $t->dur > 0 ? $dur / $t->dur : 1;
        $now = date('Y-m-d H:i:s');
        $this->db->transStart();
        $set = ['schedule_id' => $this->scheduleId($real['m'], $dur), 'journey_hour' => round($dur / 60, 1), 'updated_at' => $now];
        $ratio = 1;
        if (!empty($real['fare']) && $t->fare > 0 && abs((float) $real['fare'] - $t->fare) >= 0.5) {
            $ratio = (float) $real['fare'] / $t->fare;
            $set['adult_fair'] = (float) $real['fare'];
            $set['child_fair'] = round($t->child * $ratio);
        }
        if (!$t->on) {
            $set['status'] = 1;
            $this->db->table('subtrips')->where('trip_id', $t->id)->update(['status' => 1, 'updated_at' => $now]);
        }
        $this->db->table('trips')->where('id', $t->id)->update($set);
        foreach ($t->offs as $loc => $off) {
            $this->db->table('trip_stop_times')->where('trip_id', $t->id)->where('location_id', $loc)->update(['offset_min' => (int) round($off * $scale)]);
        }
        $this->retimePickdrops($t->id, $real['m'], array_map(fn ($o) => (int) round($o * $scale), $t->offs));
        if ($ratio != 1) $this->scaleLegFares($t->id, $ratio, (float) $real['fare'], $t->pick, $t->drop);
        $this->db->transComplete();
    }

    private function applyAdd(object $tpl, int $a, int $b, array $real): void
    {
        $now = date('Y-m-d H:i:s');
        $i = array_search($a, $tpl->stops, true);
        $j = array_search($b, $tpl->stops, true);
        $stops = array_slice($tpl->stops, $i, $j - $i + 1);
        $base = $tpl->offs[$a];
        $len = max(1, $tpl->offs[$b] - $base);
        $dur = $this->dur($real) ?? $len;
        $scale = $dur / $len;
        $offs = [];
        foreach ($stops as $s) $offs[$s] = (int) round(($tpl->offs[$s] - $base) * $scale);

        $src = (array) $this->db->table('trips')->where('id', $tpl->id)->get()->getRowArray();
        $whole = $tpl->pick === $a && $tpl->drop === $b;
        $fare = !empty($real['fare']) ? (float) $real['fare'] : null;
        $legs = $this->db->table('subtrips')->where('trip_id', $tpl->id)->where('deleted_at', null)->get()->getResultArray();
        $legFare = [];
        foreach ($legs as $l) $legFare[$l['pick_location_id'] . '-' . $l['drop_location_id']] = $l;
        $tplMain = $legFare["$a-$b"] ?? null;
        $ratio = ($fare && $tplMain && (float) $tplMain['adult_fair'] > 0) ? $fare / (float) $tplMain['adult_fair'] : 1;

        $this->db->transStart();
        $row = $src;
        unset($row['id']);
        $row['schedule_id'] = $this->scheduleId($real['m'], $dur);
        $row['pick_location_id'] = $a;
        $row['drop_location_id'] = $b;
        $row['stoppage'] = implode(',', $stops);
        $row['journey_hour'] = round($dur / 60, 1);
        if (!$whole && (int) $src['distance'] > 0) $row['distance'] = (int) round((int) $src['distance'] * ($len / max(1, $tpl->dur)));
        $row['adult_fair'] = $fare ?? (float) ($tplMain['adult_fair'] ?? $src['adult_fair']);
        $row['child_fair'] = $tplMain ? round((float) $tplMain['child_fair'] * $ratio) : $src['child_fair'];
        $row['status'] = 1;
        $row['created_at'] = $row['updated_at'] = $now;
        $row['deleted_at'] = null;
        $this->db->table('trips')->insert($row);
        $tripId = (int) $this->db->insertID();

        $seq = 0;
        foreach ($offs as $loc => $off) $this->db->table('trip_stop_times')->insert(['trip_id' => $tripId, 'location_id' => $loc, 'seq' => $seq++, 'offset_min' => $off]);

        $inRoute = array_flip($stops);
        foreach ($legs as $l) {
            $p = (int) $l['pick_location_id'];
            $d = (int) $l['drop_location_id'];
            if (!isset($inRoute[$p], $inRoute[$d]) || $inRoute[$p] >= $inRoute[$d]) continue;
            unset($l['id']);
            $l['trip_id'] = $tripId;
            $l['type'] = ($p === $a && $d === $b) ? 'main' : 'subtrip';
            $l['stoppage'] = implode(',', array_slice($stops, $inRoute[$p], $inRoute[$d] - $inRoute[$p] + 1));
            if ($ratio != 1) {
                $l['adult_fair'] = (string) max(1, round((float) $l['adult_fair'] * $ratio));
                $l['child_fair'] = $l['child_fair'] !== '' ? (string) max(1, round((float) $l['child_fair'] * $ratio)) : $l['child_fair'];
            }
            if ($p === $a && $d === $b && $fare) $l['adult_fair'] = (string) $fare;
            $l['created_at'] = $l['updated_at'] = $now;
            $l['deleted_at'] = null;
            $this->db->table('subtrips')->insert($l);
        }

        foreach ($this->db->table('pickdrops')->where('trip_id', $tpl->id)->where('deleted_at', null)->get()->getResultArray() as $pd) {
            $loc = (int) $pd['location_id'];
            if (!isset($offs[$loc])) continue;
            unset($pd['id']);
            $pd['trip_id'] = $tripId;
            $pd['time'] = self::ampmCompact(($real['m'] + $offs[$loc]) % 1440);
            if ($loc === $a) $pd['type'] = 1;
            if ($loc === $b) $pd['type'] = 0;
            $pd['created_at'] = $pd['updated_at'] = $now;
            $this->db->table('pickdrops')->insert($pd);
        }
        $this->db->transComplete();
    }

    private function applyOff(int $tripId): void
    {
        $now = date('Y-m-d H:i:s');
        $this->db->table('trips')->where('id', $tripId)->update(['status' => 0, 'updated_at' => $now]);
        $this->db->table('subtrips')->where('trip_id', $tripId)->update(['status' => 0, 'updated_at' => $now]);
    }

    private function retimePickdrops(int $tripId, int $dep, array $offs): void
    {
        foreach ($this->db->table('pickdrops')->where('trip_id', $tripId)->where('deleted_at', null)->get()->getResult() as $pd) {
            if (!isset($offs[(int) $pd->location_id])) continue;
            $this->db->table('pickdrops')->where('id', $pd->id)->update(['time' => self::ampmCompact(($dep + $offs[(int) $pd->location_id]) % 1440)]);
        }
    }

    private function scaleLegFares(int $tripId, float $ratio, float $mainFare, int $a, int $b): void
    {
        foreach ($this->db->table('subtrips')->where('trip_id', $tripId)->where('deleted_at', null)->get()->getResult() as $l) {
            $isMain = (int) $l->pick_location_id === $a && (int) $l->drop_location_id === $b;
            $this->db->table('subtrips')->where('id', $l->id)->update([
                'adult_fair' => (string) ($isMain ? $mainFare : max(1, round((float) $l->adult_fair * $ratio))),
                'child_fair' => $l->child_fair !== '' ? (string) max(1, round((float) $l->child_fair * $ratio)) : $l->child_fair,
            ]);
        }
    }

    /** Set the times our buses reach their intermediate stops to the operator's own (the 06:30 from Harare leaves Bulawayo at 14:00). */
    private function throughTimes(int $companyId, array $through, array $names, bool $apply): array
    {
        if (!$through) return [];
        $trips = array_values(array_filter($this->trips($companyId), fn ($t) => $t->on)); // after this run's changes
        $want = []; // trip id => [loc => offset]
        foreach ($through as $x) {
            foreach ($trips as $t) {
                if ($t->pick !== $x['from'] || $x['start'] === null || $this->gap($t->dep, $x['start']) > 0) continue;
                if ($x['a'] !== $t->pick && isset($t->offs[$x['a']])) $want[$t->id][$x['a']] = ($x['m'] - $t->dep + 1440) % 1440;
                if ($x['arrive'] !== null && $x['b'] !== $t->drop && isset($t->offs[$x['b']])) $want[$t->id][$x['b']] ??= ($x['arrive'] - $t->dep + 1440) % 1440;
            }
        }
        $out = [];
        foreach ($trips as $t) {
            if (empty($want[$t->id])) continue;
            $offs = $t->offs;
            $changed = [];
            foreach ($want[$t->id] as $loc => $off) {
                if (abs($offs[$loc] - $off) < 5) continue;
                $changed[] = $names[$loc] . ' ' . self::hm(($t->dep + $offs[$loc]) % 1440) . ' → ' . self::hm(($t->dep + $off) % 1440);
                $offs[$loc] = $off;
            }
            if (!$changed) continue;
            // stops in between keep their place along the road
            $offs = $this->smooth($t->stops, $offs, array_keys($want[$t->id]) + [-1 => $t->pick, -2 => $t->drop]);
            $out[] = '~ ' . $names[$t->pick] . ' → ' . $names[$t->drop] . ' ' . self::hm($t->dep) . ' (trip ' . $t->id . '): passes ' . implode(', ', $changed);
            if ($apply) {
                foreach ($offs as $loc => $off) $this->db->table('trip_stop_times')->where('trip_id', $t->id)->where('location_id', $loc)->update(['offset_min' => $off]);
                $this->retimePickdrops($t->id, $t->dep, $offs);
            }
        }
        return $out;
    }

    /** Re-space the stops between fixed points in proportion to their old offsets. */
    private function smooth(array $stops, array $offs, array $fixed): array
    {
        $old = $offs;
        $fix = [];
        foreach ($stops as $i => $s) if (isset($offs[$s]) && in_array($s, $fixed, true)) $fix[] = $i;
        for ($k = 0; $k + 1 < count($fix); $k++) {
            [$i, $j] = [$fix[$k], $fix[$k + 1]];
            $o0 = $old[$stops[$i]];
            $o1 = $old[$stops[$j]];
            for ($x = $i + 1; $x < $j; $x++) {
                $s = $stops[$x];
                if (!isset($old[$s])) continue;
                $f = $o1 > $o0 ? ($old[$s] - $o0) / ($o1 - $o0) : 0;
                $offs[$s] = (int) round($offs[$stops[$i]] + $f * ($offs[$stops[$j]] - $offs[$stops[$i]]));
            }
        }
        return $offs;
    }

    /** CAG publishes a fare for each leg it sells: use it on every CAG leg. */
    private function cagLegFares(int $companyId, bool $apply): array
    {
        $fares = $this->live->cagFares();
        if (!$fares) return [];
        $names = $this->names();
        $out = [];
        $legs = $this->db->query(
            'SELECT s.id, s.pick_location_id, s.drop_location_id, s.adult_fair, s.child_fair FROM subtrips s JOIN trips t ON t.id = s.trip_id
             WHERE t.company_id = ? AND t.deleted_at IS NULL AND s.deleted_at IS NULL',
            [$companyId]
        )->getResult();
        $changed = [];
        foreach ($legs as $l) {
            $rid = LiveSeats::cagRouteId($names[(int) $l->pick_location_id] ?? '', $names[(int) $l->drop_location_id] ?? '');
            if (!isset($fares[$rid]) || abs($fares[$rid] - (float) $l->adult_fair) < 0.5) continue;
            $k = $names[(int) $l->pick_location_id] . ' → ' . $names[(int) $l->drop_location_id];
            $changed[$k] = '$' . (float) $l->adult_fair . ' → $' . $fares[$rid];
            if ($apply) {
                $ratio = (float) $l->adult_fair > 0 ? $fares[$rid] / (float) $l->adult_fair : 1;
                $this->db->table('subtrips')->where('id', $l->id)->update([
                    'adult_fair' => (string) $fares[$rid],
                    'child_fair' => $l->child_fair !== '' ? (string) max(1, round((float) $l->child_fair * $ratio)) : $l->child_fair,
                ]);
            }
        }
        foreach ($changed as $k => $v) $out[] = "\$ leg fare $k: $v (CAG's published fare)";
        return $out;
    }

    // ------------------------------------------------------------------ formats

    public static function hm(int $m): string
    {
        return sprintf('%02d:%02d', intdiv($m, 60), $m % 60);
    }

    private static function hmDur(int $m): string
    {
        return intdiv($m, 60) . 'h' . sprintf('%02d', $m % 60);
    }

    private static function ampm(int $m): string
    {
        return date('h:i A', strtotime('2000-01-01 ' . self::hm($m)));
    }

    private static function ampmCompact(int $m): string
    {
        return date('h:iA', strtotime('2000-01-01 ' . self::hm($m)));
    }
}
