<?php

namespace App\Commands;

use CodeIgniter\CLI\BaseCommand;
use CodeIgniter\CLI\CLI;
use Modules\Business\Libraries\TimetableSync;

/**
 * php spark operators:sync                 dry run: what would change
 * php spark operators:sync --apply         make the changes
 * php spark operators:sync --only cag      one operator (cag, extracity, roadwolf, citylink)
 * php spark operators:sync --date 2027-01-07
 */
class SyncTimetables extends BaseCommand
{
    protected $group = 'Bus263';
    protected $name = 'operators:sync';
    protected $description = "Match operators' departures, times and fares on Bus263 to their own booking systems.";
    protected $options = ['--apply' => 'Make the changes (default: dry run)', '--only' => 'One operator source', '--date' => 'Timetable date to copy (default: next normal weekday at least 2 weeks out)'];

    public function run(array $params)
    {
        $apply = CLI::getOption('apply') !== null || in_array('--apply', $_SERVER['argv'] ?? [], true);
        $only = CLI::getOption('only');
        $date = CLI::getOption('date');
        $sync = new TimetableSync();
        foreach ($sync->companies() as $c) {
            if ($only && $only !== $c['src']) continue;
            $res = null;
            foreach ($this->dates($date) as $d) {
                $res = $sync->sync($c, $d, false);
                if ($this->hasData($res)) break;
            }
            if (!$res || !$this->hasData($res)) {
                CLI::write($c['name'] . ': no timetable found', 'yellow');
                continue;
            }
            if ($apply) $res = $sync->sync($c, $res['date'], true);
            CLI::write($c['name'] . ' · timetable of ' . $res['date'] . ' · ' . $res['routes'] . ' routes · ' . count($res['actions']) . ' change(s)' . ($apply ? ' APPLIED' : ' (dry run)'), 'green');
            foreach ($res['actions'] as $a) CLI::write('  ' . $a);
        }
    }

    /** A date to copy: the given one, else a weekday ~2 weeks out, stepping back (some operators open only a week ahead). */
    private function dates(?string $date): array
    {
        if ($date) return [$date];
        $out = [];
        for ($i = 16; $i >= 2; $i--) {
            $d = strtotime("+$i days");
            if ((int) date('N', $d) <= 4) $out[] = date('Y-m-d', $d);
        }
        return $out;
    }

    /** The operator listed departures that day. */
    private function hasData(array $res): bool
    {
        return ($res['found'] ?? 0) > 0;
    }
}
