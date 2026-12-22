<?php

namespace Modules\Mobility\Libraries;

/** Key/value settings edited in admin → Mobility → Payments & messages (table app_settings). */
class AppSettings
{
    /** A departure with fewer seats left than this is shown as fully booked (kept back for walk-ins and the operator). */
    public const FULLY_BOOKED_BELOW = 5;

    private static ?array $cache = null;

    public static function all(): array
    {
        if (self::$cache === null) {
            self::$cache = [];
            $db = \Config\Database::connect();
            if ($db->tableExists('app_settings')) {
                foreach ($db->table('app_settings')->get()->getResult() as $r) self::$cache[$r->k] = (string) $r->v;
            }
        }
        return self::$cache;
    }

    public static function get(string $k, string $default = ''): string
    {
        $v = self::all()[$k] ?? '';
        return $v === '' ? $default : $v;
    }

    public static function set(array $pairs): void
    {
        $db = \Config\Database::connect();
        foreach ($pairs as $k => $v) {
            $db->query('INSERT INTO app_settings (k, v) VALUES (?, ?) ON DUPLICATE KEY UPDATE v = VALUES(v)', [$k, (string) $v]);
        }
        self::$cache = null;
    }

    /** How we can pay providers, cheapest first. */
    public const PAYOUT_METHODS = ['smilecash' => 'SmileCash', 'ecocash' => 'EcoCash', 'onemoney' => 'OneMoney', 'innbucks' => 'InnBucks', 'bank' => 'Bank transfer'];
    private const PAYOUT_FEE_DEFAULT = ['smilecash' => 2, 'ecocash' => 3.3, 'onemoney' => 3.3, 'innbucks' => 3.3, 'bank' => 5];

    /** Sending cost (% of the payout) for each payout method. The provider pays it: it is taken from what we send. */
    public static function payoutFees(): array
    {
        $out = [];
        foreach (self::PAYOUT_FEE_DEFAULT as $m => $d) $out[$m] = max(0.0, min(15.0, (float) self::get('payout_fee_' . $m, (string) $d)));
        return $out;
    }

    /**
     * % of the provider's money added to the customer's booking fee when Bus263 pays the provider
     * and the transfer cost: covers the dearest EcoCash route (send 1.3% + 2% IMTT, then the
     * recipient cashes out 1.7% = 5%), so Bus263 still nets the flat $1 per person / $2 per car day.
     */
    public static function payoutCoverPct(): float
    {
        return max(0.0, min(15.0, (float) self::get('payout_cover_pct', '5')));
    }

    /** [fee, net] for paying $amount out by $method (cash and unknown methods: no fee). */
    public static function payoutSplit(float $amount, ?string $method): array
    {
        $fee = round($amount * (self::payoutFees()[(string) $method] ?? 0) / 100, 2);
        return [$fee, round($amount - $fee, 2)];
    }

    public static function commissionPct(): float
    {
        return max(0.0, min(50.0, (float) self::get('commission_pct', '10')));
    }

    /** Booking fee per rental day added to car hire (Bus keeps it). */
    public static function carMarkupDay(): float
    {
        return max(2.0, (float) self::get('car_markup_day', '2')); // at least $2 per car per day
    }

    /** Booking fee per person per pass (Bus keeps it). */
    public static function passMarkupPerson(): float
    {
        return max(1.0, (float) self::get('pass_markup_person', '1')); // at least $1 per person
    }

    public static function holdMinutes(): int
    {
        return max(10, min(180, (int) self::get('hold_minutes', '30')));
    }

    /** Public site address, e.g. https://bus.co.zw (no trailing slash). */
    public static function siteUrl(): string
    {
        $u = (string) env('app.siteURL', '');
        if ($u === '') $u = preg_replace('#/backend/?$#', '', rtrim(base_url(), '/'));
        return rtrim($u, '/');
    }
}
