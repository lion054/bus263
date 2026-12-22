<?php

namespace App\Commands;

use CodeIgniter\CLI\BaseCommand;
use CodeIgniter\CLI\CLI;
use Modules\Mobility\Libraries\Emails;
use Modules\Mobility\Libraries\Wallet;

/**
 * php spark wallet:test REF                   show which wallets are set up and the Google save link for booking REF
 * php spark wallet:test --sample connecting   same with a made-up booking (single|connecting|return)
 * add --out dir to write the Apple .pkpass(es) file there
 */
class WalletTest extends BaseCommand
{
    protected $group = 'Bus263';
    protected $name = 'wallet:test';
    protected $description = 'Check Google and Apple Wallet passes for a booking.';
    protected $usage = 'wallet:test [REF] [--sample kind] [--out dir]';

    public function run(array $params)
    {
        $sample = (string) (CLI::getOption('sample') ?? '');
        $d = $sample !== '' ? Emails::sample($sample) : Emails::ticketData((string) ($params[0] ?? ''));
        if (!$d) {
            CLI::error('No booking: give a booking reference or --sample single|connecting|return');
            return;
        }
        CLI::write('Google Wallet: ' . (Wallet::googleReady() ? 'set up' : 'not set up (GOOGLE_WALLET_ISSUER_ID, GOOGLE_WALLET_KEY_FILE)'));
        CLI::write('Apple Wallet:  ' . (Wallet::appleReady() ? 'set up' : 'not set up (APPLE_PASS_TYPE_ID, APPLE_TEAM_ID, APPLE_PASS_CERT_FILE, APPLE_WWDR_FILE)'));
        if (Wallet::googleReady()) {
            $url = Wallet::googleSaveUrl($d);
            CLI::write('Google save link (' . strlen($url) . ' chars): ' . $url);
        }
        $out = (string) (CLI::getOption('out') ?? '');
        if ($out !== '' && Wallet::appleReady()) {
            [$bytes, $name] = Wallet::applePass($d);
            file_put_contents(rtrim($out, '/') . '/' . $name, $bytes);
            CLI::write("Wrote $out/$name (" . strlen($bytes) . ' bytes)', 'green');
        }
    }
}
