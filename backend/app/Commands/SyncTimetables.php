<?php

namespace App\Commands;

use CodeIgniter\CLI\BaseCommand;
use CodeIgniter\CLI\CLI;
use Modules\Business\Libraries\TimetableSync;

/**
 * php spark operators:sync                 dry run: what would change
 * php spark operators:sync --apply         make the changes
 * php spark operators:sync --auto          make the changes, but skip an operator whose changes look wrong (weekly cron)
 * php spark operators:sync --only cag      one operator (cag, extracity, roadwolf, citylink)
 * php spark operators:sync --date 2027-01-07
 */
class SyncTimetables extends BaseCommand
{
    protected $group = 'Bus263';
    protected $name = 'operators:sync';
    protected $description = "Match operators' departures, times and fares on Bus263 to their own booking systems.";
    protected $options = [
        '--apply' => 'Make the changes (default: dry run)',
        '--auto'  => 'Make the changes unless they look wrong (too many departures switched off); for cron',
        '--only'  => 'One operator source',
        '--date'  => 'Timetable date to copy (default: a weekday about 2 weeks out, outside the holidays)',
    ];

    /** --auto skips an operator when more than this share of its departures would be switched off. */
    private const AUTO_MAX_OFF = 0.25;

    public function run(array $params)
    {
        $argv = $_SERVER['argv'] ?? [];
        $auto = CLI::getOption('auto') !== null || in_array('--auto', $argv, true);
        $apply = $auto || CLI::getOption('apply') !== null || in_array('--apply', $argv, true);
        $only = CLI::getOption('only');
        $date = CLI::getOption('date');
        $sync = new TimetableSync();
        $db = \Config\Database::connect();
        CLI::write(date('Y-m-d H:i') . ' operators:sync' . ($auto ? ' --auto' : ($apply ? ' --apply' : '')));
        foreach ($sync->companies() as $c) {
            if ($only && $only !== $c['src']) continue;
            try {
                $res = null;
                foreach ($this->dates($date) as $d) {
                    $res = $sync->sync($c, $d, false);
                    if ($this->hasData($res)) break;
                }
                if (!$res || !$this->hasData($res)) {
                    CLI::write($c['name'] . ': no timetable found, nothing changed', 'yellow');
                    continue;
                }
                $doIt = $apply;
                if ($auto) {
                    $running = $db->table('trips')->where('company_id', $c['id'])->where('status', 1)->where('deleted_at', null)->countAllResults();
                    $off = count(array_filter($res['actions'], fn ($a) => $a[0] === '-'));
                    if ($off > max(2, (int) floor($running * self::AUTO_MAX_OFF))) {
                        CLI::write($c['name'] . " · timetable of {$res['date']}: would switch off $off of $running departures, looks wrong, NOT applied", 'red');
                        $doIt = false;
                    }
                }
                if ($doIt && $res['actions']) $res = $sync->sync($c, $res['date'], true);
                CLI::write($c['name'] . ' · timetable of ' . $res['date'] . ' · ' . $res['routes'] . ' routes · ' . count($res['actions']) . ' change(s)' . ($doIt ? ' APPLIED' : ' (dry run)'), 'green');
                foreach ($res['actions'] as $a) CLI::write('  ' . $a);
            } catch (\Throwable $e) {
                CLI::write($c['name'] . ': failed, nothing changed: ' . $e->getMessage(), 'red');
            }
        }
    }

    /**
     * A date to copy: the given one, else Mon–Thu ~2 weeks out stepping back (some operators open only a week ahead),
     * skipping 15 Dec – 10 Jan when holiday extras run.
     */
    private function dates(?string $date): array
    {
        if ($date) return [$date];
        $out = [];
        for ($i = 16; $i >= 2; $i--) {
            $d = strtotime("+$i days");
            $md = date('md', $d);
            if ((int) date('N', $d) <= 4 && $md > '0110' && $md < '1215') $out[] = date('Y-m-d', $d);
        }
        return $out;
    }

    /** The operator listed departures that day. */
    private function hasData(array $res): bool
    {
        return ($res['found'] ?? 0) > 0;
    }
}
