<?php

namespace App\Commands;

use CodeIgniter\CLI\BaseCommand;
use CodeIgniter\CLI\CLI;
use Modules\Mobility\Libraries\Emails;
use Modules\Mobility\Libraries\Notify;

/**
 * php spark notify:test you@example.com                  send a test message through Mailtrap
 * php spark notify:test you@example.com --ticket REF     send the e-ticket of booking REF
 * php spark notify:test --ticket REF --html file.html    write the e-ticket to a file instead (preview)
 * php spark notify:test --html file.html                 write the standard message to a file
 * php spark notify:test --ticket REF --pdf dir           write the e-ticket and conditions PDFs to dir
 * php spark notify:test you@example.com --sample connecting   a made-up e-ticket (single|connecting|return); nothing is saved
 */
class NotifyTest extends BaseCommand
{
    protected $group = 'Bus263';
    protected $name = 'notify:test';
    protected $description = 'Send (or preview) a test email the way booking emails go.';
    protected $usage = 'notify:test [email] [--ticket REF] [--html file]';

    public function run(array $params)
    {
        $to = (string) ($params[0] ?? '');
        $ref = (string) (CLI::getOption('ticket') ?? '');
        $file = (string) (CLI::getOption('html') ?? '');
        $dir = (string) (CLI::getOption('pdf') ?? '');
        $att = [];
        $sample = (string) (CLI::getOption('sample') ?? '');
        if ($ref !== '' || $sample !== '') {
            $t = $sample !== '' ? Emails::ticketEmail(Emails::sample($sample)) : Emails::busTicket($ref);
            if ($t && $sample !== '') $t['subject'] = '[Sample] ' . $t['subject'];
            if (!$t) {
                CLI::error("No booking $ref");
                return;
            }
            [$subject, $html, $att] = [$t['subject'], $t['html'], $t['attachments'] ?? []];
            if ($dir !== '') {
                foreach ($att as $a) file_put_contents(rtrim($dir, '/') . '/' . $a['filename'], $a['content']);
                CLI::write('Wrote ' . implode(', ', array_column($att, 'filename')) . " to $dir", 'green');
                return;
            }
        } else {
            $subject = 'Test email from Bus263';
            $html = Notify::layout('It works', 'This is a test email from Bus263. Booking confirmations and reminders look like this.', [['Sent', date('j M Y H:i')], ['Booking', 'TEST123']], ['Open Bus263', \Modules\Mobility\Libraries\AppSettings::siteUrl()], ['eyebrow' => 'Test message', 'note' => 'Nothing to do: this only checks that email works.']);
        }
        if ($file !== '') {
            file_put_contents($file, $html);
            CLI::write("Wrote $subject to $file", 'green');
            return;
        }
        if (!filter_var($to, FILTER_VALIDATE_EMAIL)) {
            CLI::error('Give an email address: php spark notify:test you@example.com');
            return;
        }
        if (!Notify::emailReady()) {
            CLI::error('Mailtrap is not set up: add the token in admin → Mobility → Payments & messages.');
            return;
        }
        $ok = Notify::rawEmail($to, $subject, $html, 'test', $ref ?: null, $att);
        $last = \Config\Database::connect()->table('notification_log')->where('event', 'test')->orderBy('id', 'DESC')->get(1)->getRow();
        $ok ? CLI::write("Sent \"$subject\" to $to", 'green') : CLI::error('Failed: ' . ($last->error ?? 'see notification_log'));
    }
}
