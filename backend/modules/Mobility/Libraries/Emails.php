<?php

namespace Modules\Mobility\Libraries;

use Modules\Business\Libraries\LiveSeats;

/**
 * Bus263's branded emails. Table layout with inline styles so they look the same in Gmail, Outlook,
 * Apple Mail and phone apps; images are absolute URLs on the site; a hidden preheader sets the inbox preview.
 *   Emails::shell($inner, $preheader)  frame: dark header with the logo, red accent, help strip, footer
 *   Emails::message(...)               standard message (used by Notify::email)
 *   Emails::busTicket($bookingId)      boarding-pass style e-ticket for a paid bus booking
 */
class Emails
{
    public const RED = '#e60505';
    public const INK = '#0f172a';
    public const MUTED = '#64748b';
    public const LINE = '#e2e8f0';
    private const FONT = "'Inter','Segoe UI',Roboto,Helvetica,Arial,sans-serif";

    public static function e($s): string
    {
        return htmlspecialchars((string) $s, ENT_QUOTES, 'UTF-8');
    }

    /** Contact details from the site's footer settings. */
    public static function contact(): array
    {
        static $c = null;
        if ($c === null) {
            $row = \Config\Database::connect()->table('footers')->where('deleted_at', null)->get(1)->getRow();
            $c = ['phone' => (string) ($row->contact ?? ''), 'email' => (string) ($row->email ?? 'sales@bus.co.zw'), 'hours' => (string) ($row->opentime ?? ''), 'address' => (string) ($row->address ?? '')];
        }
        return $c;
    }

    public static function button(string $label, string $url, bool $primary = true): string
    {
        $bg = $primary ? self::RED : '#ffffff';
        $fg = $primary ? '#ffffff' : self::INK;
        $bd = $primary ? self::RED : '#cbd5e1';
        return '<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0"><tr><td align="center" bgcolor="' . $bg . '" style="border-radius:10px;border:1px solid ' . $bd . '">'
            . '<a href="' . self::e($url) . '" target="_blank" style="display:inline-block;padding:14px 26px;font-family:' . self::FONT . ';font-size:15px;font-weight:700;color:' . $fg . ';text-decoration:none;border-radius:10px">' . self::e($label) . '</a></td></tr></table>';
    }

    /** Label/value rows. */
    public static function rows(array $lines): string
    {
        if (!$lines) return '';
        $h = '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;margin:6px 0 4px">';
        foreach ($lines as $i => [$k, $v]) {
            $top = $i ? 'border-top:1px solid ' . self::LINE . ';' : '';
            $h .= '<tr><td style="' . $top . 'padding:12px 0;font-family:' . self::FONT . ';font-size:14px;color:' . self::MUTED . ';width:38%;vertical-align:top">' . self::e($k) . '</td>'
                . '<td style="' . $top . 'padding:12px 0;font-family:' . self::FONT . ';font-size:14px;color:' . self::INK . ';font-weight:600;vertical-align:top">' . nl2br(self::e($v)) . '</td></tr>';
        }
        return $h . '</table>';
    }

    /** A standard message: eyebrow, title, intro, details, button. */
    public static function message(string $title, string $intro, array $lines = [], ?array $button = null, array $o = []): string
    {
        $inner = ($o['eyebrow'] ?? '') !== '' ? '<p style="margin:0 0 10px;font-family:' . self::FONT . ';font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:' . self::RED . '">' . self::e($o['eyebrow']) . '</p>' : '';
        $inner .= '<h1 style="margin:0 0 12px;font-family:' . self::FONT . ';font-size:26px;line-height:1.25;font-weight:800;color:' . self::INK . ';letter-spacing:-.02em">' . self::e($title) . '</h1>'
            . '<p style="margin:0 0 18px;font-family:' . self::FONT . ';font-size:16px;line-height:1.6;color:#334155">' . nl2br(self::e($intro)) . '</p>'
            . self::rows($lines)
            . ($button ? '<div style="height:22px;line-height:22px">&nbsp;</div>' . self::button($button[0], $button[1]) : '')
            . (($o['note'] ?? '') !== '' ? '<p style="margin:22px 0 0;font-family:' . self::FONT . ';font-size:13px;line-height:1.55;color:' . self::MUTED . '">' . nl2br(self::e($o['note'])) . '</p>' : '');
        return self::shell($inner, $o['preheader'] ?? $intro);
    }

    /** The branded frame around every email. */
    public static function shell(string $inner, string $preheader = ''): string
    {
        $site = AppSettings::siteUrl();
        $host = parse_url($site, PHP_URL_HOST) ?: 'bus.co.zw';
        $c = self::contact();
        $wa = preg_replace('/\D/', '', $c['phone']);
        $f = self::FONT;
        $link = fn (string $label, string $path) => '<a href="' . self::e($site . $path) . '" style="color:#cbd5e1;text-decoration:none">' . self::e($label) . '</a>';
        $help = [];
        if ($wa) $help[] = '<a href="https://wa.me/' . $wa . '" style="color:' . self::INK . ';font-weight:700;text-decoration:none">WhatsApp ' . self::e($c['phone']) . '</a>';
        if ($c['email']) $help[] = '<a href="mailto:' . self::e($c['email']) . '" style="color:' . self::INK . ';font-weight:700;text-decoration:none">' . self::e($c['email']) . '</a>';

        return '<!DOCTYPE html><html lang="en" xmlns="http://www.w3.org/1999/xhtml"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
            . '<meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>Bus263</title>'
            . '<style>@media (max-width:620px){.px{padding-left:22px!important;padding-right:22px!important}.h1{font-size:22px!important}.stack{display:block!important;width:100%!important}.city{font-size:19px!important}.time{font-size:17px!important}}</style></head>'
            . '<body style="margin:0;padding:0;background:#eef1f5;-webkit-text-size-adjust:100%">'
            . '<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">' . self::e(mb_substr($preheader, 0, 140)) . str_repeat('&nbsp;&zwnj;', 40) . '</div>'
            . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#eef1f5"><tr><td align="center" style="padding:28px 12px">'
            . '<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px">'
            // header
            . '<tr><td bgcolor="#0b1220" style="background:#0b1220;border-radius:18px 18px 0 0;padding:22px 32px" class="px">'
            . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>'
            . '<td><a href="' . self::e($site) . '"><img src="' . self::e($site) . '/brand/bus263-logo-white-web.png" width="150" height="47" alt="Bus263 · Navigate Africa" style="display:block;border:0;width:150px;height:auto"></a></td>'
            . '<td align="right" style="font-family:' . $f . ';font-size:12px;color:#94a3b8">' . self::e($host) . '</td>'
            . '</tr></table></td></tr>'
            . '<tr><td bgcolor="' . self::RED . '" style="background:' . self::RED . ';height:4px;line-height:4px;font-size:0">&nbsp;</td></tr>'
            // body
            . '<tr><td bgcolor="#ffffff" style="background:#ffffff;padding:34px 32px 30px" class="px">' . $inner . '</td></tr>'
            // help strip
            . '<tr><td bgcolor="#f8fafc" style="background:#f8fafc;border-top:1px solid ' . self::LINE . ';border-radius:0 0 18px 18px;padding:20px 32px" class="px">'
            . '<p style="margin:0 0 4px;font-family:' . $f . ';font-size:14px;font-weight:700;color:' . self::INK . '">Need help with your trip?</p>'
            . '<p style="margin:0;font-family:' . $f . ';font-size:14px;line-height:1.6;color:' . self::MUTED . '">' . implode(' &nbsp;·&nbsp; ', $help) . ($c['hours'] ? '<br>We\'re here ' . self::e($c['hours']) . '. Or just reply to this email.' : '') . '</p>'
            . '</td></tr>'
            // footer
            . '<tr><td align="center" style="padding:26px 20px 8px">'
            . '<a href="' . self::e($site) . '"><img src="' . self::e($site) . '/brand/bus263-logo-web.png" width="96" height="30" alt="Bus263" style="display:block;border:0;width:96px;height:auto;margin:0 auto 12px"></a>'
            . '<p style="margin:0 0 10px;font-family:' . $f . ';font-size:13px;color:' . self::MUTED . '">'
            . str_replace('#cbd5e1', self::MUTED, implode(' &nbsp;·&nbsp; ', [$link('Track a ticket', '/ticket-tracking'), $link('Bus routes', '/bus'), $link('FAQ', '/faq'), $link('Refunds', '/refund-policy')])) . '</p>'
            . '<p style="margin:0;font-family:' . $f . ';font-size:12px;line-height:1.6;color:#94a3b8">Bus tickets, trains, car hire and city passes across Zimbabwe and Southern Africa.<br>'
            . '© ' . date('Y') . ' Bus263 · Navigate Africa' . ($c['address'] ? ' · ' . self::e($c['address']) : '') . '<br>You are receiving this because you booked or asked for a service on ' . self::e($host) . '.</p>'
            . '</td></tr></table></td></tr></table></body></html>';
    }

    // ------------------------------------------------------------------ e-ticket

    /** Boarding-pass e-ticket for a bus booking (one card per leg), or null when the booking is not found. */
    public static function busTicket(string $bookingId): ?array
    {
        $db = \Config\Database::connect();
        $rows = $db->query(
            "SELECT t.*, COALESCE(c.name, tr.company_name) company, sc.start_time, f.type fleet, u.login_email, u.login_mobile, d.first_name, d.last_name
             FROM tickets t LEFT JOIN trips tr ON tr.id = t.trip_id LEFT JOIN coach_companies c ON c.id = tr.company_id LEFT JOIN schedules sc ON sc.id = tr.schedule_id
             LEFT JOIN fleets f ON f.id = tr.fleet_id LEFT JOIN users u ON u.id = t.passanger_id LEFT JOIN user_details d ON d.user_id = u.id
             WHERE t.booking_id = ? AND t.deleted_at IS NULL ORDER BY t.journeydata, t.id",
            [$bookingId]
        )->getResult();
        if (!$rows) return null;
        $site = AppSettings::siteUrl();
        $place = function (int $id) use ($db) {
            return explode(',', (string) ($db->table('locations')->select('name')->where('id', $id)->get()->getRow()->name ?? ''))[0];
        };
        $stop = function (object $t, int $loc, int $type) use ($db) {
            $pd = $db->table('pickdrops')->where('trip_id', $t->trip_id)->where('location_id', $loc)->where('type', $type)->where('deleted_at', null)->get(1)->getRow();
            if ($pd) return [LiveSeats::minutes((string) $pd->time), trim(preg_replace('/^[^·]*·\s*/u', '', (string) $pd->detail))];
            $start = LiveSeats::minutes((string) $t->start_time);
            $off = $db->table('trip_stop_times')->where('trip_id', $t->trip_id)->where('location_id', $loc)->get()->getRow();
            return [$start === null ? null : $start + (int) ($off->offset_min ?? 0), ''];
        };

        // one leg per trip and date; the passenger's seats together
        $legs = [];
        foreach ($rows as $t) {
            $k = $t->trip_id . '|' . substr((string) $t->journeydata, 0, 10) . '|' . $t->pick_location_id . '|' . $t->drop_location_id;
            $legs[$k][] = $t;
        }
        $first = $rows[0];
        $name = trim(($first->passenger_name ?: trim(($first->first_name ?? '') . ' ' . ($first->last_name ?? ''))));
        $fname = explode(' ', $name)[0] ?: 'there';
        $paid = array_sum(array_map(fn ($t) => (float) $t->paidamount, $rows));
        $fare = array_sum(array_map(fn ($t) => (float) $t->price - (float) $t->discount - (float) $t->roundtrip_discount, $rows));
        $fee = array_sum(array_map(fn ($t) => (float) ($t->booking_fee ?? 0), $rows));
        $isPaid = count(array_filter($rows, fn ($t) => $t->payment_status === 'paid')) === count($rows);
        $track = $site . '/ticket-tracking?booking_id=' . rawurlencode($bookingId);
        $f = self::FONT;
        $hm = fn (?int $m) => $m === null ? '' : sprintf('%02d:%02d', intdiv($m % 1440, 60), $m % 60);

        $cards = '';
        $summary = [];
        foreach ($legs as $leg) {
            $t = $leg[0];
            $from = $place((int) $t->pick_location_id);
            $to = $place((int) $t->drop_location_id);
            [$dm, $dstand] = $stop($t, (int) $t->pick_location_id, 1);
            [$am, $astand] = $stop($t, (int) $t->drop_location_id, 0);
            $day = strtotime(substr((string) $t->journeydata, 0, 10));
            $nextDay = $dm !== null && $am !== null && $am < $dm;
            $seats = implode(', ', array_unique(array_filter(array_map('trim', explode(',', implode(',', array_map(fn ($x) => (string) $x->seatnumber, $leg)))))));
            $pax = array_sum(array_map(fn ($x) => (int) $x->totalseat ?: 1, $leg));
            $summary[] = "$from → $to, " . date('D j M', $day) . ($dm !== null ? ' ' . $hm($dm) : '');
            $city = fn ($n, $time, $label, $align) => '<td width="42%" align="' . $align . '" style="vertical-align:top">'
                . '<p style="margin:0;font-family:' . $f . ';font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:' . self::MUTED . '">' . $label . '</p>'
                . '<p class="city" style="margin:4px 0 2px;font-family:' . $f . ';font-size:26px;font-weight:800;color:' . self::INK . ';letter-spacing:-.02em">' . self::e($n) . '</p>'
                . '<p class="time" style="margin:0;font-family:' . $f . ';font-size:20px;font-weight:700;color:' . self::RED . '">' . self::e($time) . '</p></td>';
            $cell = fn ($k, $v, $mono = false) => '<td class="stack" width="50%" style="vertical-align:top;padding:12px 0 0">'
                . '<p style="margin:0;font-family:' . $f . ';font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:' . self::MUTED . '">' . $k . '</p>'
                . '<p style="margin:3px 0 0;font-family:' . ($mono ? "'SFMono-Regular',Menlo,Consolas,monospace" : $f) . ';font-size:' . ($mono ? '18px' : '15px') . ';font-weight:700;color:' . self::INK . '">' . self::e($v) . '</p></td>';
            $cards .= '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid ' . self::LINE . ';border-radius:16px;border-collapse:separate;margin:0 0 16px">'
                . '<tr><td style="padding:20px 22px 18px;border-bottom:2px dashed ' . self::LINE . '">'
                . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="font-family:' . $f . ';font-size:14px;font-weight:700;color:' . self::INK . '">' . self::e($t->company) . ($t->fleet ? '<span style="font-weight:500;color:' . self::MUTED . '"> · ' . self::e($t->fleet) . '</span>' : '') . '</td>'
                . '<td align="right" style="font-family:' . $f . ';font-size:13px;font-weight:700;color:' . self::INK . '">' . date('D j M Y', $day) . '</td></tr></table>'
                . '<div style="height:14px;line-height:14px">&nbsp;</div>'
                . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>'
                . $city($from, $hm($dm), 'From', 'left')
                . '<td width="16%" align="center" style="vertical-align:middle;font-family:' . $f . ';font-size:22px;color:' . self::RED . '">&#8594;</td>'
                . $city($to, $hm($am) . ($nextDay ? ' +1' : ''), 'To', 'right')
                . '</tr></table></td></tr>'
                . '<tr><td style="padding:6px 22px 20px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>'
                . $cell('Passenger' . ($pax > 1 ? 's' : ''), ($name ?: 'Passenger') . ($pax > 1 ? " +" . ($pax - 1) : ''))
                . $cell('Seat' . (str_contains($seats, ',') ? 's' : ''), $seats ?: 'Any')
                . '</tr><tr>'
                . $cell('Board at', $dstand ? "$dstand, $from" : $from)
                . $cell('Get off at', $astand ? "$astand, $to" : $to)
                . '</tr></table></td></tr></table>';
        }

        $badge = $isPaid
            ? '<span style="display:inline-block;background:#e8f7ee;color:#15803d;font-family:' . $f . ';font-size:12px;font-weight:800;letter-spacing:.06em;padding:6px 12px;border-radius:999px">PAID · CONFIRMED</span>'
            : '<span style="display:inline-block;background:#fff4e5;color:#b45309;font-family:' . $f . ';font-size:12px;font-weight:800;letter-spacing:.06em;padding:6px 12px;border-radius:999px">PROCESSING</span>';
        $inner = '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>'
            . '<td style="vertical-align:top"><p style="margin:0 0 10px;font-family:' . $f . ';font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:' . self::RED . '">Your e-ticket</p></td>'
            . '<td align="right" style="vertical-align:top">' . $badge . '</td></tr></table>'
            . '<h1 class="h1" style="margin:0 0 10px;font-family:' . $f . ';font-size:26px;line-height:1.25;font-weight:800;color:' . self::INK . ';letter-spacing:-.02em">' . ($isPaid ? 'You\'re booked, ' . self::e($fname) . '!' : 'Your seat is reserved, ' . self::e($fname)) . '</h1>'
            . '<p style="margin:0 0 22px;font-family:' . $f . ';font-size:16px;line-height:1.6;color:#334155">' . ($isPaid
                ? 'Show this e-ticket on your phone when you board, with your ID. Please be at the boarding point 30 minutes before departure.'
                : 'Pay the balance below to confirm your seat. Once it\'s paid, show this e-ticket on your phone when you board, with your ID.') . '</p>'
            // booking reference
            . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#0b1220" style="background:#0b1220;border-radius:14px;margin:0 0 18px"><tr>'
            . '<td style="padding:16px 22px;font-family:' . $f . ';font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#94a3b8">Booking reference</td>'
            . '<td align="right" style="padding:16px 22px;font-family:\'SFMono-Regular\',Menlo,Consolas,monospace;font-size:24px;font-weight:800;letter-spacing:.12em;color:#ffffff">' . self::e($bookingId) . '</td></tr></table>'
            . $cards
            // payment
            . self::rows(array_values(array_filter([
                ['Fare', '$' . number_format($fare, 2)],
                $fee > 0 ? ['Booking fee', '$' . number_format($fee, 2)] : null,
                [$isPaid ? 'Paid' : 'To pay', '$' . number_format($paid > 0 ? $paid : $fare + $fee, 2)],
                $first->nok_name ? ['Next of kin', $first->nok_name . ($first->nok_phone ? ', ' . $first->nok_phone : '')] : null,
            ])))
            . '<div style="height:22px;line-height:22px">&nbsp;</div>'
            . '<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td>' . self::button('View my e-ticket', $track) . '</td><td width="10"></td><td>' . self::button('Bus routes', $site . '/bus', false) . '</td></tr></table>'
            . '<p style="margin:22px 0 0;font-family:' . $f . ';font-size:13px;line-height:1.55;color:' . self::MUTED . '">Luggage, refunds and changes follow the coach company\'s rules: see our <a href="' . self::e($site) . '/refund-policy" style="color:' . self::MUTED . '">refund policy</a>. We\'ll remind you the day before you travel.</p>';

        return [
            'subject' => 'Your e-ticket ' . $bookingId . ': ' . ($summary[0] ?? 'bus trip'),
            'html' => self::shell($inner, 'Booking ' . $bookingId . ' · ' . implode(' · ', $summary) . '. Show this e-ticket when you board.'),
            'email' => (string) ($first->login_email ?? ''),
        ];
    }
}
