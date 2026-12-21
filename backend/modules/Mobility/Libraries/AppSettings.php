<?php

namespace Modules\Mobility\Libraries;

/** Key/value settings edited in admin → Mobility → Payments & messages (table app_settings). */
class AppSettings
{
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

    public static function commissionPct(): float
    {
        return max(0.0, min(50.0, (float) self::get('commission_pct', '10')));
    }

    /** Booking fee per rental day added to car hire (Bus keeps it). */
    public static function carMarkupDay(): float
    {
        return max(0.0, (float) self::get('car_markup_day', '2'));
    }

    /** Booking fee per person per pass (Bus keeps it). */
    public static function passMarkupPerson(): float
    {
        return max(0.0, (float) self::get('pass_markup_person', '1'));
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
