<?php

namespace App\Commands;

use CodeIgniter\CLI\BaseCommand;
use CodeIgniter\CLI\CLI;
use Modules\Mobility\Libraries\Reminders;

/** php spark notify:reminders [--dry]: travel reminders (cron, hourly). */
class SendReminders extends BaseCommand
{
    protected $group = 'Bus263';
    protected $name = 'notify:reminders';
    protected $description = 'Email and WhatsApp travel reminders: the day before, and 3 hours before a bus leaves.';
    protected $options = ['--dry' => 'List what would be sent, send nothing', '--at' => 'Pretend it is this time (Y-m-d H:i), for testing'];

    public function run(array $params)
    {
        $dry = CLI::getOption('dry') !== null || in_array('--dry', $_SERVER['argv'] ?? [], true);
        $at = CLI::getOption('at');
        $now = $at ? strtotime((string) $at) : null;
        $log = (new Reminders())->run(!$dry, $now ?: null);
        CLI::write(date('Y-m-d H:i', $now ?: time()) . ' notify:reminders' . ($dry ? ' --dry' : '') . ': ' . count($log) . ' reminder(s)');
        foreach ($log as $l) CLI::write('  ' . $l);
    }
}
