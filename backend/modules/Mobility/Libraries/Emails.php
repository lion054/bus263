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

    /** Everything about a bus booking that the e-ticket email, the PDF and the tracking page show; null when not found. */
    public static function ticketData(string $bookingId): ?array
    {
        $db = \Config\Database::connect();
        $rows = $db->query(
            "SELECT t.*, COALESCE(c.name, tr.company_name) company, c.phone company_phone, c.email company_email, c.contracted, sc.start_time, f.type fleet, u.login_email, u.login_mobile, d.first_name, d.last_name, pg.name gateway
             FROM tickets t LEFT JOIN trips tr ON tr.id = t.trip_id LEFT JOIN coach_companies c ON c.id = tr.company_id LEFT JOIN schedules sc ON sc.id = tr.schedule_id
             LEFT JOIN fleets f ON f.id = tr.fleet_id LEFT JOIN users u ON u.id = t.passanger_id LEFT JOIN user_details d ON d.user_id = u.id
             LEFT JOIN paymentgateways pg ON pg.id = t.pay_type_id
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
        $groups = [];
        foreach ($rows as $t) {
            $groups[$t->trip_id . '|' . substr((string) $t->journeydata, 0, 10) . '|' . $t->pick_location_id . '|' . $t->drop_location_id][] = $t;
        }
        $legs = [];
        foreach ($groups as $leg) {
            $t = $leg[0];
            [$dm, $dstand] = $stop($t, (int) $t->pick_location_id, 1);
            [$am, $astand] = $stop($t, (int) $t->drop_location_id, 0);
            $mins = $dm !== null && $am !== null ? ($am - $dm + 1440) % 1440 : null;
            $legs[] = [
                'company' => (string) $t->company, 'fleet' => (string) $t->fleet, 'company_phone' => (string) ($t->company_phone ?? ''), 'company_email' => (string) ($t->company_email ?? ''),
                'day' => strtotime(substr((string) $t->journeydata, 0, 10)),
                'from' => $place((int) $t->pick_location_id), 'to' => $place((int) $t->drop_location_id),
                'dep' => $dm, 'arr' => $am, 'next' => $dm !== null && $am !== null && $am < $dm, 'mins' => $mins ?: null,
                'dstand' => $dstand, 'astand' => $astand,
                'seats' => implode(', ', array_unique(array_filter(array_map('trim', explode(',', implode(',', array_map(fn ($x) => (string) $x->seatnumber, $leg))))))),
                'pax' => array_sum(array_map(fn ($x) => (int) $x->totalseat ?: 1, $leg)),
                'luggage' => (int) ($t->free_luggage_kg ?? 0),
                'paid' => count(array_filter($leg, fn ($x) => $x->payment_status === 'paid')) === count($leg),
                // the coach company's own reference, entered by our team once they confirm the seat
                'oref' => (string) (array_values(array_filter(array_map(fn ($x) => trim((string) ($x->operator_ref ?? '')), $leg)))[0] ?? ''),
                // contracted companies and counter sales are booked straight into the company's system
                'direct' => (int) ($t->contracted ?? 0) === 1 || in_array((string) ($t->channel ?? ''), ['counter', 'agent'], true),
            ];
            $legs[count($legs) - 1]['booked'] = $legs[count($legs) - 1]['paid'] && ($legs[count($legs) - 1]['oref'] !== '' || $legs[count($legs) - 1]['direct']);
        }
        $first = $rows[0];
        $name = trim(($first->passenger_name ?: trim(($first->first_name ?? '') . ' ' . ($first->last_name ?? ''))));
        $paid = array_sum(array_map(fn ($t) => (float) $t->paidamount, $rows));
        $fare = array_sum(array_map(fn ($t) => (float) $t->price - (float) $t->discount - (float) $t->roundtrip_discount, $rows));
        $fee = array_sum(array_map(fn ($t) => (float) ($t->booking_fee ?? 0), $rows));
        $cars = self::bundledCars($bookingId);
        $passes = self::bundledPasses($bookingId);
        $carTotal = array_sum(array_column($cars, 'amount')) + array_sum(array_column($passes, 'amount'));
        $carPaid = array_sum(array_map(fn ($c) => $c['paid'] ? $c['amount'] : 0, array_merge($cars, $passes)));
        return self::finish([
            'ref' => $bookingId, 'name' => $name, 'fname' => explode(' ', $name)[0] ?: 'there',
            'email' => (string) ($first->login_email ?? ''), 'phone' => (string) ($first->passenger_phone ?: ($first->login_mobile ?? '')),
            'isPaid' => !in_array(false, array_column($legs, 'paid'), true),
            'cancelled' => (string) $first->cancel_status === '1' || (string) $first->refund === '1',
            // the four ticket statuses: Processing, Booked, Cancelled, Refunded
            'status' => (string) $first->refund === '1' ? 'Refunded' : ((string) $first->cancel_status === '1' ? 'Cancelled' : (!in_array(false, array_column($legs, 'booked'), true) ? 'Booked' : 'Processing')),
            'fare' => $fare, 'fee' => $fee, 'car' => $carTotal, 'total' => $fare + $fee + $carTotal, 'paid' => $paid + $carPaid, 'cars' => $cars, 'passes' => $passes,
            'method' => $first->gateway ? ucfirst((string) $first->gateway) : ((string) ($first->channel ?? '') === 'counter' ? 'Paid at the counter' : ''),
            'purchased' => strtotime((string) $first->created_at) ?: time(),
            'nok' => $first->nok_name ? $first->nok_name . ($first->nok_relationship ? ' (' . $first->nok_relationship . ')' : '') . ($first->nok_phone ? ', ' . $first->nok_phone : '') : '',
            'legs' => $legs,
        ]);
    }

    /** Bus + Car: cars booked and paid together with this bus booking (one payment, one e-ticket). */
    public static function bundledCars(string $bookingId): array
    {
        $rows = \Config\Database::connect()->table('mobility_requests')->where('kind', 'car')->where('deleted_at', null)
            ->where("JSON_UNQUOTE(JSON_EXTRACT(details, '$.bundle'))", $bookingId)->whereNotIn('status', ['cancelled', 'expired'])->get()->getResult();
        $out = [];
        foreach ($rows as $r) {
            $x = json_decode((string) $r->details, true) ?: [];
            $paid = in_array($r->payment_status, ['paid', 'refund_due', 'refunded'], true);
            $out[] = [
                'ref' => $r->ref, 'car' => (string) ($x['car'] ?? 'Car'), 'category' => (string) ($x['category'] ?? ''), 'company' => (string) ($x['company'] ?? ''),
                'pickup' => explode(',', (string) ($x['pickup_name'] ?? ''))[0], 'dropoff' => explode(',', (string) ($x['dropoff_name'] ?? ''))[0],
                'from' => strtotime((string) ($x['from'] ?? '')) ?: null, 'to' => strtotime((string) ($x['to'] ?? '')) ?: null,
                'days' => (int) ($x['days'] ?? 0), 'chauffeur' => !empty($x['chauffeur']), 'deposit' => (float) ($x['deposit'] ?? 0),
                'amount' => round((float) ($r->paid_amount ?: \Modules\Mobility\Libraries\Bookings::due($r)), 2), 'paid' => $paid,
                'status' => $paid ? 'Booked' : 'Processing',
            ];
        }
        return $out;
    }

    /** Transfers and passes booked and paid together with this bus booking. */
    public static function bundledPasses(string $bookingId): array
    {
        $rows = \Config\Database::connect()->table('mobility_requests')->where('kind', 'pass')->where('deleted_at', null)
            ->where("JSON_UNQUOTE(JSON_EXTRACT(details, '$.bundle'))", $bookingId)->whereNotIn('status', ['cancelled', 'expired'])->get()->getResult();
        $out = [];
        foreach ($rows as $r) {
            $x = json_decode((string) $r->details, true) ?: [];
            $paid = in_array($r->payment_status, ['paid', 'refund_due', 'refunded'], true);
            $transfer = ($x['period'] ?? '') === 'Transfer';
            $out[] = [
                'ref' => $r->ref, 'name' => !empty($x['route_pass']) ? (\Modules\Mobility\Libraries\Mobility::ROUTE_PASS_LABEL[strtolower((string) ($x['period'] ?? 'week'))] ?? 'Route pass') . ' · kombi' : (string) ($x['pass'] ?? 'Pass'),
                'type' => $transfer ? 'Airport transfer' : (!empty($x['route_pass']) ? 'Kombi route pass' : 'City pass'),
                'city' => explode(',', (string) ($x['city'] ?? ''))[0], 'line' => (string) ($x['line'] ?? ''), 'pax' => (int) ($x['pax'] ?? 1),
                'start' => strtotime((string) ($x['start'] ?? '')) ?: null, 'end' => strtotime((string) ($x['end'] ?? '')) ?: null,
                'weekends_free' => !empty($x['weekends_free']), 'summary' => (string) $r->summary,
                'amount' => round((float) ($r->paid_amount ?: \Modules\Mobility\Libraries\Bookings::due($r)), 2), 'paid' => $paid,
                'status' => $paid ? 'Booked' : 'Processing',
            ];
        }
        return $out;
    }

    /** Links, exact times and how each leg relates to the next (connection, return) for ticket data. */
    public static function finish(array $d): array
    {
        $site = AppSettings::siteUrl();
        $api = rtrim($site, '/') . '/backend/modules/api/v1/mobility/eticket/' . rawurlencode($d['ref']);
        $tz = new \DateTimeZone('Africa/Harare');
        $n = count($d['legs']);
        foreach ($d['legs'] as $i => &$l) {
            $mid = (new \DateTime(date('Y-m-d', $l['day']) . ' 00:00', $tz))->getTimestamp();
            $l['start'] = $l['dep'] !== null ? $mid + $l['dep'] * 60 : null;
            $l['end'] = $l['start'] !== null ? $l['start'] + ($l['mins'] ?: 120) * 60 : null;
            $l['kind'] = $n > 1 ? 'Trip ' . ($i + 1) . ' of ' . $n : '';
        }
        unset($l);
        // a connection: the next bus leaves from where this one arrives within 12 hours; a return: the last leg goes back home
        for ($i = 0; $i < $n - 1; $i++) {
            $a = $d['legs'][$i];
            $b = $d['legs'][$i + 1];
            $gap = $a['end'] !== null && $b['start'] !== null ? intdiv($b['start'] - $a['end'], 60) : null;
            $d['legs'][$i]['connect'] = strcasecmp($a['to'], $b['from']) === 0 && $gap !== null && $gap >= 0 && $gap <= 720 ? $gap : null;
        }
        if ($n > 1 && strcasecmp($d['legs'][$n - 1]['to'], $d['legs'][0]['from']) === 0 && empty($d['legs'][$n - 2]['connect'])) {
            $d['legs'][0]['kind'] = 'Outbound';
            $d['legs'][$n - 1]['kind'] = 'Return';
        }
        // once booked, the coach company's reference is the one to show (one company); ours stays as a second line
        $orefs = array_values(array_unique(array_filter(array_column($d['legs'], 'oref'))));
        $d['mainRef'] = $d['status'] === 'Booked' && count($orefs) === 1 && count(array_unique(array_column($d['legs'], 'company'))) === 1 ? $orefs[0] : $d['ref'];
        $d['mainRefLabel'] = $d['mainRef'] !== $d['ref'] ? $d['legs'][0]['company'] . ' ref' : 'Booking reference';
        return $d + ['track' => $site . '/ticket-tracking?booking_id=' . rawurlencode($d['ref']), 'pdf' => $api . '.pdf', 'ics' => $api . '.ics'];
    }

    /** The whole journey in a few words: "Bulawayo → Mutare, Tue 29 Dec 06:00" or "Harare ⇄ Gweru, Tue 29 Dec". */
    public static function journey(array $d): string
    {
        $legs = $d['legs'];
        if (!$legs) return 'bus trip';
        $a = $legs[0];
        $z = $legs[count($legs) - 1];
        $when = date('D j M', $a['day']) . ($a['dep'] !== null ? ' ' . self::hm($a['dep']) : '');
        if (($z['kind'] ?? '') === 'Return') return $a['from'] . ' ⇄ ' . $a['to'] . ', ' . $when;
        $chained = count(array_filter(array_slice($legs, 0, -1), fn ($l) => ($l['connect'] ?? null) !== null)) === count($legs) - 1;
        return ($chained ? $a['from'] . ' → ' . $z['to'] : $a['from'] . ' → ' . $a['to']) . ', ' . $when;
    }

    /** Google Calendar "add event" link for one leg. */
    public static function gcal(array $d, array $l): string
    {
        if ($l['start'] === null) return '';
        $fmt = fn ($t) => gmdate('Ymd\THis\Z', $t);
        return 'https://calendar.google.com/calendar/render?' . http_build_query([
            'action' => 'TEMPLATE',
            'text' => 'Bus ' . $l['from'] . ' → ' . $l['to'] . ' (' . $l['company'] . ')',
            'dates' => $fmt($l['start']) . '/' . $fmt($l['end']),
            'location' => trim(($l['dstand'] ? $l['dstand'] . ', ' : '') . $l['from']),
            'details' => 'Booking ' . $d['ref'] . ($l['seats'] ? ' · Seat ' . $l['seats'] : '') . "\nBe there 30 minutes early with your ID.\nE-ticket: " . $d['track'],
            'ctz' => 'Africa/Harare',
        ]);
    }

    /** One calendar file with every bus in the booking (opens in Google, Apple and Outlook calendars). */
    public static function ics(array $d): string
    {
        $esc = fn ($s) => str_replace(["\\", ';', ',', "\n"], ['\\\\', '\\;', '\\,', '\\n'], (string) $s);
        $host = parse_url(AppSettings::siteUrl(), PHP_URL_HOST) ?: 'bus.co.zw';
        $out = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Bus263//E-ticket//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Bus263'];
        // calendars show the trip as organised by Bus263
        $organiser = 'ORGANIZER;CN=Bus263:mailto:' . AppSettings::get('mail_from_email', 'bookings@bus.co.zw');
        foreach ($d['legs'] as $i => $l) {
            if ($l['start'] === null) continue;
            $out = array_merge($out, [
                'BEGIN:VEVENT',
                'UID:' . $d['ref'] . '-' . ($i + 1) . '@' . $host,
                $organiser,
                'DTSTAMP:' . gmdate('Ymd\THis\Z'),
                'DTSTART:' . gmdate('Ymd\THis\Z', $l['start']),
                'DTEND:' . gmdate('Ymd\THis\Z', $l['end']),
                'SUMMARY:' . $esc('Bus ' . $l['from'] . ' → ' . $l['to'] . ' (' . $l['company'] . ')'),
                'LOCATION:' . $esc(trim(($l['dstand'] ? $l['dstand'] . ', ' : '') . $l['from'])),
                'DESCRIPTION:' . $esc('Booking ' . $d['ref'] . ($l['seats'] ? ' · Seat ' . $l['seats'] : '') . "\nBe there 30 minutes early with your ID.\nE-ticket: " . $d['track']),
                'URL:' . $d['track'],
                'STATUS:' . (in_array($d['status'], ['Cancelled', 'Refunded'], true) ? 'CANCELLED' : 'CONFIRMED'),
                'BEGIN:VALARM', 'TRIGGER:-PT3H', 'ACTION:DISPLAY', 'DESCRIPTION:' . $esc('Bus to ' . $l['to'] . ' leaves at ' . self::hm($l['dep'])), 'END:VALARM',
                'END:VEVENT',
            ]);
        }
        $out[] = 'END:VCALENDAR';
        // lines over 75 octets are folded
        $fold = function (string $line): string {
            $parts = [];
            while (strlen($line) > 73) {
                $cut = mb_strcut($line, 0, 73, 'UTF-8'); // never splits a character
                $parts[] = $cut;
                $line = substr($line, strlen($cut));
            }
            $parts[] = $line;
            return implode("\r\n ", $parts);
        };
        return implode("\r\n", array_map($fold, $out)) . "\r\n";
    }

    /** schema.org BusReservation markup, the way airlines mark up flight emails. */
    private static function markup(array $d): string
    {
        $items = [];
        foreach ($d['legs'] as $l) {
            if ($l['start'] === null) continue;
            $items[] = [
                '@context' => 'http://schema.org', '@type' => 'BusReservation', 'reservationId' => $d['ref'],
                'reservationStatus' => 'http://schema.org/' . (in_array($d['status'], ['Cancelled', 'Refunded'], true) ? 'ReservationCancelled' : ($d['status'] === 'Booked' ? 'ReservationConfirmed' : 'ReservationPending')),
                'underName' => ['@type' => 'Person', 'name' => $d['name'] ?: 'Passenger'],
                'reservationFor' => [
                    '@type' => 'BusTrip', 'busCompany' => ['@type' => 'Organization', 'name' => $l['company']],
                    'departureBusStop' => ['@type' => 'BusStation', 'name' => trim(($l['dstand'] ? $l['dstand'] . ', ' : '') . $l['from'])],
                    'departureTime' => date('c', $l['start']),
                    'arrivalBusStop' => ['@type' => 'BusStation', 'name' => trim(($l['astand'] ? $l['astand'] . ', ' : '') . $l['to'])],
                    'arrivalTime' => date('c', $l['end']),
                ],
                'reservedTicket' => ['@type' => 'Ticket', 'ticketedSeat' => ['@type' => 'Seat', 'seatNumber' => $l['seats'] ?: 'Any']],
                'url' => $d['track'],
            ];
        }
        return $items ? '<script type="application/ld+json">' . json_encode(count($items) === 1 ? $items[0] : $items, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) . '</script>' : '';
    }

    /** Made-up bookings for previews (notify:test --sample): nothing is written to the database. */
    public static function sample(string $kind): array
    {
        $day = strtotime('+7 days 00:00');
        $leg = fn ($company, $fleet, $from, $to, $dep, $mins, $dstand, $astand, $seat, $dayOff = 0) => [
            'company' => $company, 'fleet' => $fleet, 'company_phone' => '', 'company_email' => '', 'day' => $day + $dayOff * 86400,
            'from' => $from, 'to' => $to, 'dep' => $dep, 'arr' => ($dep + $mins) % 1440, 'next' => $dep + $mins >= 1440, 'mins' => $mins,
            'dstand' => $dstand, 'astand' => $astand, 'seats' => $seat, 'pax' => 1, 'luggage' => 20, 'paid' => true, 'booked' => true, 'direct' => false,
            'oref' => strtoupper(substr(preg_replace('/[^A-Za-z]/', '', $company), 0, 3)) . '-' . (40000 + crc32($company) % 50000),
        ];
        $legs = [
            'single' => [$leg('Extra City Luxury', 'Luxury coach', 'Harare', 'Bulawayo', 390, 330, 'Extra City office, Samora Machel Ave', 'Extra City office, Fife St', '12')],
            'connecting' => [
                $leg('Extra City Luxury', 'Luxury coach', 'Bulawayo', 'Harare', 360, 330, 'Extra City office, Fife St', 'Extra City office, Samora Machel Ave', '7'),
                $leg('CityLink Luxury Coaches', 'Express coach', 'Harare', 'Mutare', 870, 240, 'Roadport Terminal', 'Mutare Main Terminus', '15'),
            ],
            'return' => [
                $leg('CAG Travellers Coaches', 'Luxury coach', 'Harare', 'Gweru', 480, 210, 'CAG office, Rezende St', 'Gweru Main Rank', '9'),
                $leg('CAG Travellers Coaches', 'Luxury coach', 'Gweru', 'Harare', 840, 210, 'Gweru Main Rank', 'CAG office, Rezende St', '21', 3),
            ],
            'buspass' => [$leg('CAG Travellers Coaches', 'Luxury coach', 'Gweru', 'Harare', 480, 210, 'Gweru Main Rank', 'CAG office, Rezende St', '9')],
            'buscar' => [
                $leg('Extra City Luxury', 'Luxury coach', 'Harare', 'Bulawayo', 390, 330, 'Extra City office, Samora Machel Ave', 'Extra City office, Fife St', '12'),
                $leg('Extra City Luxury', 'Luxury coach', 'Bulawayo', 'Harare', 390, 330, 'Extra City office, Fife St', 'Extra City office, Samora Machel Ave', '14', 3),
            ],
        ][$kind] ?? null;
        if (!$legs) throw new \InvalidArgumentException('Sample is single, connecting, return, buscar or buspass');
        $fare = ['single' => 25, 'connecting' => 40, 'return' => 30, 'buscar' => 50, 'buspass' => 13][$kind];
        $cars = $kind === 'buscar' ? [[
            'ref' => 'CAR-7F3K9Q', 'car' => 'Toyota Corolla 2019', 'category' => 'Sedan', 'company' => 'Bulawayo Car Hire', 'pickup' => 'Bulawayo', 'dropoff' => 'Bulawayo',
            'from' => $day + 14 * 3600, 'to' => $day + 3 * 86400 + 10 * 3600, 'days' => 3, 'chauffeur' => false, 'deposit' => 200, 'amount' => 135.0, 'paid' => true, 'status' => 'Booked',
        ]] : [];
        $passes = $kind === 'buspass' ? [
            ['ref' => 'PASS-4KQ8ZD', 'name' => 'Harare Airport ↔ city or hotel', 'type' => 'Airport transfer', 'city' => 'Harare', 'line' => '12:30 from the CAG office, Rezende St to Robert Gabriel Mugabe International Airport',
                'pax' => 1, 'start' => $day, 'end' => $day, 'weekends_free' => false, 'summary' => '', 'amount' => 37.75, 'paid' => true, 'status' => 'Booked'],
        ] : [];
        $carTotal = array_sum(array_column($cars, 'amount')) + array_sum(array_column($passes, 'amount'));
        return self::finish([
            'cars' => $cars, 'passes' => $passes, 'car' => $carTotal,
            'ref' => 'SAMPLE' . strtoupper(substr($kind, 0, 3)), 'name' => 'Tendai Moyo', 'fname' => 'Tendai', 'email' => '', 'phone' => '+263 77 123 4567',
            'isPaid' => true, 'cancelled' => false, 'status' => 'Booked', 'fare' => $fare, 'fee' => count($legs), 'total' => $fare + count($legs) + $carTotal, 'paid' => $fare + count($legs) + $carTotal,
            'method' => 'Finivex (EcoCash)', 'purchased' => time(), 'nok' => 'Rudo Moyo (Sister), +263 77 765 4321', 'legs' => $legs,
        ]);
    }

    public static function hm(?int $m): string
    {
        return $m === null ? '' : sprintf('%02d:%02d', intdiv($m % 1440, 60), $m % 60);
    }

    public static function dur(?int $m): string
    {
        return $m ? (intdiv($m, 60) ? intdiv($m, 60) . 'h ' : '') . ($m % 60 ? ($m % 60) . 'm' : '') : '';
    }

    /** What to bring and how boarding works: the same list in the email and the PDF. */
    public static function travelNotes(): array
    {
        return [
            'Be at the boarding point 30 minutes before departure. The bus will not wait for late passengers.',
            'Carry the ID or passport you booked with. For cross-border trips you need a valid passport and any visa.',
            'Show this e-ticket on your phone or printed. The crew checks your name and booking reference.',
            'Luggage allowance and extra-bag charges are set by the coach company.',
            'Cancellations and changes follow the coach company\'s rules and our refund policy. Tickets cannot be refunded after departure.',
        ];
    }

    /** Boarding-pass e-ticket email for a bus booking, with the PDF e-ticket and conditions attached; null when not found. */
    public static function busTicket(string $bookingId): ?array
    {
        $d = self::ticketData($bookingId);
        return $d ? self::ticketEmail($d) : null;
    }

    /** The e-ticket email for ticket data (a real booking or a sample). */
    public static function ticketEmail(array $d): array
    {
        $site = AppSettings::siteUrl();
        $f = self::FONT;
        $label = fn ($k) => '<p style="margin:0;font-family:' . $f . ';font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:' . self::MUTED . '">' . $k . '</p>';
        $h2 = fn ($t) => '<h2 style="margin:28px 0 10px;font-family:' . $f . ';font-size:18px;font-weight:800;color:' . self::INK . ';letter-spacing:-.01em">' . $t . '</h2>';

        $cards = '';
        $summary = [];
        foreach ($d['legs'] as $li => $l) {
            $summary[] = $l['from'] . ' → ' . $l['to'] . ', ' . date('D j M', $l['day']) . ($l['dep'] !== null ? ' ' . self::hm($l['dep']) : '');
            $city = fn ($n, $time, $k, $align) => '<td width="40%" align="' . $align . '" style="vertical-align:top">' . $label($k)
                . '<p class="city" style="margin:4px 0 2px;font-family:' . $f . ';font-size:26px;font-weight:800;color:' . self::INK . ';letter-spacing:-.02em">' . self::e($n) . '</p>'
                . '<p class="time" style="margin:0;font-family:' . $f . ';font-size:20px;font-weight:700;color:' . self::RED . '">' . self::e($time) . '</p></td>';
            $cell = fn ($k, $v, $w = '50%') => '<td class="stack" width="' . $w . '" style="vertical-align:top;padding:12px 8px 0 0">' . $label($k)
                . '<p style="margin:3px 0 0;font-family:' . $f . ';font-size:15px;font-weight:700;color:' . self::INK . '">' . self::e($v) . '</p></td>';
            $cards .= '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid ' . self::LINE . ';border-radius:16px;border-collapse:separate;margin:0 0 16px">'
                . ($l['kind'] ? '<tr><td style="padding:12px 22px 0;font-family:' . $f . ';font-size:11px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:' . self::RED . '">' . self::e($l['kind']) . '</td></tr>' : '')
                . '<tr><td style="padding:' . ($l['kind'] ? '8px' : '20px') . ' 22px 18px;border-bottom:2px dashed ' . self::LINE . '">'
                . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="font-family:' . $f . ';font-size:14px;font-weight:700;color:' . self::INK . '">' . self::e($l['company']) . ($l['fleet'] ? '<span style="font-weight:500;color:' . self::MUTED . '"> · ' . self::e($l['fleet']) . '</span>' : '') . '</td>'
                . '<td align="right" style="font-family:' . $f . ';font-size:13px;font-weight:700;color:' . self::INK . '">' . date('D j M Y', $l['day']) . '</td></tr></table>'
                . '<div style="height:14px;line-height:14px">&nbsp;</div>'
                . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>'
                . $city($l['from'], self::hm($l['dep']), 'From', 'left')
                . '<td width="20%" align="center" style="vertical-align:middle;font-family:' . $f . ';color:' . self::RED . '"><span style="font-size:22px">&#8594;</span>'
                . ($l['mins'] ? '<br><span style="font-size:12px;font-weight:600;color:' . self::MUTED . '">' . self::dur($l['mins']) . '</span>' : '') . '</td>'
                . $city($l['to'], self::hm($l['arr']) . ($l['next'] ? ' +1' : ''), 'To', 'right')
                . '</tr></table></td></tr>'
                . '<tr><td style="padding:6px 22px 20px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>'
                . $cell('Passenger' . ($l['pax'] > 1 ? 's' : ''), ($d['name'] ?: 'Passenger') . ($l['pax'] > 1 ? ' +' . ($l['pax'] - 1) : ''))
                . $cell('Seat' . (str_contains($l['seats'], ',') ? 's' : ''), $l['seats'] ?: 'Any')
                . '</tr><tr>'
                . $cell('Board at', $l['dstand'] ? $l['dstand'] . ', ' . $l['from'] : $l['from'])
                . $cell('Get off at', $l['astand'] ? $l['astand'] . ', ' . $l['to'] : $l['to'])
                . '</tr><tr>'
                . $cell('Luggage', $l['luggage'] ? $l['luggage'] . ' kg free' : 'Coach company\'s allowance')
                . $cell('Status', in_array($d['status'], ['Cancelled', 'Refunded'], true) ? $d['status'] : ($l['booked'] ? 'Booked' : 'Processing'))
                . ($l['oref'] ? '</tr><tr>' . $cell($l['company'] . ' ref', $l['oref']) . $cell('Bus263 ref', $d['ref']) : '')
                . '</tr></table>'
                . (($g = self::gcal($d, $l)) && !in_array($d['status'], ['Cancelled', 'Refunded'], true) ? '<p style="margin:14px 0 0;font-family:' . $f . ';font-size:14px"><a href="' . self::e($g) . '" target="_blank" style="color:' . self::INK . ';font-weight:700;text-decoration:none">&#128197; Add to Google Calendar</a></p>' : '')
                . '</td></tr></table>';
            // between connecting buses: where and how long to change
            if (($l['connect'] ?? null) !== null) {
                $next = $d['legs'][$li + 1];
                $cards .= '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:-4px 0 16px"><tr><td bgcolor="#fff7ed" style="background:#fff7ed;border:1px solid #fed7aa;border-radius:12px;padding:12px 16px;font-family:' . $f . ';font-size:14px;line-height:1.5;color:#9a3412">'
                    . '<b>&#8645; Change buses in ' . self::e($l['to']) . ' · ' . self::dur($l['connect']) . ' to connect.</b><br>'
                    . 'Your ' . self::e($next['company']) . ' bus leaves at ' . self::hm($next['dep']) . ($next['dstand'] ? ' from ' . self::e($next['dstand']) : '') . '. Companies use different stations, so allow time to get across.</td></tr></table>';
            }
        }

        $pill = fn ($t, $bg, $fg) => '<span style="display:inline-block;background:' . $bg . ';color:' . $fg . ';font-family:' . $f . ';font-size:12px;font-weight:800;letter-spacing:.06em;padding:6px 12px;border-radius:999px">' . $t . '</span>';
        $colors = ['Booked' => ['#e8f7ee', '#15803d'], 'Processing' => ['#fff4e5', '#b45309'], 'Cancelled' => ['#fee2e2', '#b91c1c'], 'Refunded' => ['#e0e7ff', '#3730a3']];
        $badge = $pill(strtoupper($d['status']), ...$colors[$d['status']]);
        $contact = array_values(array_filter([
            $d['email'] ? ['Email', $d['email']] : null,
            $d['phone'] ? ['Mobile', $d['phone']] : null,
            $d['nok'] ? ['Next of kin', $d['nok']] : null,
        ]));
        $price = array_values(array_filter([
            ['Fare' . (array_sum(array_column($d['legs'], 'pax')) > 1 ? ' (' . array_sum(array_column($d['legs'], 'pax')) . ' seats)' : ''), '$' . number_format($d['fare'], 2)],
            $d['fee'] > 0 ? ['Booking fee', '$' . number_format($d['fee'], 2)] : null,
            ...array_map(fn ($c) => ['Car hire · ' . $c['car'] . ' (' . $c['days'] . ' day' . ($c['days'] === 1 ? '' : 's') . ')', '$' . number_format($c['amount'], 2)], $d['cars'] ?? []),
            ...array_map(fn ($p) => [$p['type'] . ' · ' . $p['name'], '$' . number_format($p['amount'], 2)], $d['passes'] ?? []),
            ['Total' . (!empty($d['cars']) || !empty($d['passes']) ? ' (one payment)' : ''), '$' . number_format($d['total'], 2)],
            $d['method'] ? ['Paid with', $d['method']] : null,
        ]));

        $pdfs = ' Your e-ticket and our conditions of travel are attached as PDFs.';
        [$head, $intro] = [
            'Booked' => ['You\'re booked, ' . $d['fname'] . '!', 'Show this e-ticket on your phone or printed when you board, with your ID.' . $pdfs],
            'Processing' => ['Thanks, ' . $d['fname'] . '. We\'re confirming your seat', 'We have your booking and are confirming it with the coach company. You\'ll get an email as soon as it\'s booked.' . $pdfs],
            'Cancelled' => ['Your booking is cancelled', 'This booking has been cancelled and can no longer be used to travel. If you didn\'t ask for this, reply to this email.'],
            'Refunded' => ['Your booking has been refunded', 'This booking was refunded to your original payment method and can no longer be used to travel. Your bank may take a few days to show it.'],
        ][$d['status']];
        $inner = '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>'
            . '<td style="vertical-align:top"><p style="margin:0 0 10px;font-family:' . $f . ';font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:' . self::RED . '">Your e-ticket</p></td>'
            . '<td align="right" style="vertical-align:top">' . $badge . '</td></tr></table>'
            . '<h1 class="h1" style="margin:0 0 10px;font-family:' . $f . ';font-size:26px;line-height:1.25;font-weight:800;color:' . self::INK . ';letter-spacing:-.02em">' . self::e($head) . '</h1>'
            . '<p style="margin:0 0 22px;font-family:' . $f . ';font-size:16px;line-height:1.6;color:#334155">' . self::e($intro) . '</p>'
            . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#0b1220" style="background:#0b1220;border-radius:14px;margin:0 0 18px"><tr>'
            . '<td style="padding:16px 22px;font-family:' . $f . ';font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#94a3b8">' . self::e($d['mainRefLabel'])
            . ($d['mainRef'] !== $d['ref'] ? '<br><span style="font-weight:600;letter-spacing:.04em;text-transform:none;color:#64748b">Bus263 ref ' . self::e($d['ref']) . '</span>' : '') . '</td>'
            . '<td align="right" style="padding:16px 22px;font-family:\'SFMono-Regular\',Menlo,Consolas,monospace;font-size:24px;font-weight:800;letter-spacing:.12em;color:#ffffff">' . self::e($d['mainRef']) . '</td></tr></table>'
            . $cards
            . implode('', array_map(fn ($c) => '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid #bbf7d0;border-radius:14px;margin:0 0 18px;background:#f0fdf4"><tr><td style="padding:16px 20px;font-family:' . $f . '">'
                . '<p style="margin:0 0 6px;font-size:11px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#15803d">Your car · ' . self::e($c['status']) . '</p>'
                . '<p style="margin:0 0 4px;font-size:18px;font-weight:800;color:' . self::INK . '">' . self::e($c['car']) . '</p>'
                . '<p style="margin:0 0 8px;font-size:14px;color:#334155">' . self::e(trim($c['company'] . ($c['category'] ? ' · ' . $c['category'] : '') . ($c['chauffeur'] ? ' · with chauffeur' : ' · self-drive'))) . '</p>'
                . '<p style="margin:0;font-size:14px;line-height:1.6;color:#334155"><b>Pick up</b> ' . self::e($c['pickup']) . ($c['from'] ? ' · ' . date('D j M, H:i', $c['from']) : '')
                . '<br><b>Return</b> ' . self::e($c['dropoff']) . ($c['to'] ? ' · ' . date('D j M, H:i', $c['to']) : '')
                . '<br><span style="color:' . self::MUTED . '">Car ref ' . self::e($c['ref']) . ($c['deposit'] > 0 ? ' · refundable deposit $' . number_format($c['deposit'], 0) . ' paid to the car company at pick-up' : '') . '. Bring your driver\'s licence and ID.</span></p>'
                . '</td></tr></table>', $d['cars'] ?? []))
            . implode('', array_map(fn ($p) => '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid #c7d2fe;border-radius:14px;margin:0 0 18px;background:#eef2ff"><tr><td style="padding:16px 20px;font-family:' . $f . '">'
                . '<p style="margin:0 0 6px;font-size:11px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#4338ca">' . self::e($p['type']) . ' · ' . self::e($p['status']) . '</p>'
                . '<p style="margin:0 0 4px;font-size:18px;font-weight:800;color:' . self::INK . '">' . self::e($p['name']) . '</p>'
                . '<p style="margin:0;font-size:14px;line-height:1.6;color:#334155">' . self::e($p['city'])
                . ($p['start'] ? ' · ' . date('D j M', $p['start']) . ($p['end'] && $p['end'] !== $p['start'] ? ' to ' . date('D j M', $p['end']) : '') : '')
                . ($p['line'] ? '<br>' . self::e($p['line']) : '') . ($p['type'] === 'Airport transfer' ? '<br>' . $p['pax'] . ' ' . ($p['pax'] === 1 ? 'person' : 'people') : '')
                . '<br><span style="color:' . self::MUTED . '">Ref ' . self::e($p['ref']) . ($p['weekends_free'] ? ' · weekends ride free' : '') . '. Show this email or your e-ticket to the driver.</span></p>'
                . '</td></tr></table>', $d['passes'] ?? []))
            . '<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td>' . self::button('View or print e-ticket', $d['track']) . '</td><td width="10"></td><td>' . self::button('Download PDF', $d['pdf'], false) . '</td></tr></table>'
            . (($w = Wallet::links($d)) && ($w['apple'] || $w['google'])
                ? '<p style="margin:14px 0 0;font-family:' . $f . ';font-size:14px">' . implode(' &nbsp;·&nbsp; ', array_filter([
                    $w['apple'] ? '<a href="' . self::e($w['apple']) . '" style="color:' . self::INK . ';font-weight:700;text-decoration:none">&#63743; Add to Apple Wallet</a>' : '',
                    $w['google'] ? '<a href="' . self::e($w['google']) . '" target="_blank" style="color:' . self::INK . ';font-weight:700;text-decoration:none">Add to Google Wallet</a>' : '',
                ])) . '</p>' : '')
            . ($contact ? $h2('Your contact details') . self::rows($contact) : '')
            . $h2('Payment summary') . self::rows($price)
            . $h2('Before you travel')
            . '<ul style="margin:0;padding:0 0 0 18px;font-family:' . $f . ';font-size:14px;line-height:1.6;color:#334155">'
            . implode('', array_map(fn ($n) => '<li style="margin:0 0 6px">' . self::e($n) . '</li>', self::travelNotes())) . '</ul>'
            . '<p style="margin:18px 0 0;font-family:' . $f . ';font-size:13px;line-height:1.55;color:' . self::MUTED . '">Your trip is subject to the coach company\'s conditions of carriage and our <a href="' . self::e($site) . '/terms-and-condition" style="color:' . self::MUTED . '">terms</a> and <a href="' . self::e($site) . '/refund-policy" style="color:' . self::MUTED . '">refund policy</a>. We\'ll remind you the day before you travel.</p>';

        $att = [];
        if (!in_array($d['status'], ['Cancelled', 'Refunded'], true) && array_filter(array_column($d['legs'], 'start'))) {
            $att[] = ['filename' => 'Bus263-Trip-' . $d['ref'] . '.ics', 'content' => self::ics($d), 'type' => 'text/calendar'];
        }
        try {
            $att[] = ['filename' => 'Bus263-E-Ticket-' . $d['ref'] . '.pdf', 'content' => TicketPdf::eticket($d)];
            $att[] = ['filename' => 'Bus263-Conditions-of-Travel.pdf', 'content' => TicketPdf::conditions()];
        } catch (\Throwable $e) {
            log_message('error', 'E-ticket PDF: ' . $e->getMessage());
        }

        return [
            'subject' => 'Your e-ticket ' . $d['mainRef'] . ': ' . self::journey($d) . (!empty($d['cars']) ? ' + car' : '') . (!empty($d['passes']) ? ' + ' . (count(array_filter($d['passes'], fn ($p) => $p['type'] === 'Airport transfer')) ? 'transfer' : 'pass') : ''),
            'html' => self::shell(self::markup($d) . $inner, 'Booking ' . $d['ref'] . ' · ' . implode(' · ', $summary) . '. Show this e-ticket when you board.'),
            'email' => $d['email'],
            'attachments' => $att,
        ];
    }
}
