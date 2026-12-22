<?php

namespace App\Commands;

use CodeIgniter\CLI\BaseCommand;
use CodeIgniter\CLI\CLI;
use Modules\Mobility\Libraries\Notify;

/** php spark notify:test you@example.com — send a test email through Mailtrap the way booking emails go. */
class NotifyTest extends BaseCommand
{
    protected $group = 'Bus263';
    protected $name = 'notify:test';
    protected $description = 'Send a test email through the booking email set-up (Mailtrap).';
    protected $usage = 'notify:test <email>';

    public function run(array $params)
    {
        $to = (string) ($params[0] ?? '');
        if (!filter_var($to, FILTER_VALIDATE_EMAIL)) {
            CLI::error('Give an email address: php spark notify:test you@example.com');
            return;
        }
        if (!Notify::emailReady()) {
            CLI::error('Mailtrap is not set up: add the token in admin → Mobility → Payments & messages.');
            return;
        }
        $ok = Notify::email($to, 'Test email from Bus263', 'It works', 'This is a test email from Bus263. Booking confirmations and e-tickets look like this.', [['Sent', date('j M Y H:i')]], null, 'test');
        $last = \Config\Database::connect()->table('notification_log')->where('event', 'test')->orderBy('id', 'DESC')->get(1)->getRow();
        $ok ? CLI::write("Sent to $to", 'green') : CLI::error('Failed: ' . ($last->error ?? 'see notification_log'));
    }
}
