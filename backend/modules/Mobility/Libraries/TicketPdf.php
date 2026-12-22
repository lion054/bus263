<?php

namespace Modules\Mobility\Libraries;

use Dompdf\Dompdf;
use Dompdf\Options;

/**
 * PDF documents sent with every bus e-ticket (dompdf, A4):
 *   TicketPdf::eticket($data)   one-page e-ticket receipt from Emails::ticketData()
 *   TicketPdf::conditions()     conditions of travel, built from the site's terms and refund policy pages
 */
class TicketPdf
{
    private const RED = '#e60505';
    private const INK = '#0f172a';
    private const MUTED = '#64748b';
    private const LINE = '#e2e8f0';
    private const NAVY = '#0b1220';

    private static function e($s): string
    {
        return htmlspecialchars((string) $s, ENT_QUOTES, 'UTF-8');
    }

    private static function render(string $html): string
    {
        $o = new Options();
        $o->set('defaultFont', 'DejaVu Sans');
        $o->set('isRemoteEnabled', false);
        $o->set('isPhpEnabled', false);
        $o->set('tempDir', WRITEPATH . 'cache');
        $o->set('fontCache', WRITEPATH . 'cache');
        $pdf = new Dompdf($o);
        $pdf->loadHtml($html, 'UTF-8');
        $pdf->setPaper('A4');
        $pdf->render();
        return (string) $pdf->output();
    }

    /** QR code (PNG data URI) for a link, or '' if it can't be made. */
    private static function qr(string $url): string
    {
        try {
            $o = new \chillerlan\QRCode\QROptions(['outputType' => \chillerlan\QRCode\Output\QROutputInterface::GDIMAGE_PNG, 'scale' => 8, 'quietzoneSize' => 1, 'eccLevel' => \chillerlan\QRCode\Common\EccLevel::M]);
            return (string) (new \chillerlan\QRCode\QRCode($o))->render($url);
        } catch (\Throwable $e) {
            log_message('error', 'E-ticket QR: ' . $e->getMessage());
            return '';
        }
    }

    /** The red logo as a data URI (the PDF never fetches anything from the network). */
    private static function logo(): string
    {
        foreach ([ROOTPATH . '../brand/bus263-logo-web.png', FCPATH . '../../brand/bus263-logo-web.png'] as $p) {
            if (is_file($p)) return 'data:image/png;base64,' . base64_encode((string) file_get_contents($p));
        }
        return '';
    }

    private static function css(): string
    {
        return '@page{margin:28px 34px 40px}body{font-family:"DejaVu Sans",sans-serif;font-size:9.5px;color:' . self::INK . ';line-height:1.45}'
            . 'table{border-collapse:collapse;width:100%}td,th{vertical-align:top}'
            . '.muted{color:' . self::MUTED . '}.red{color:' . self::RED . '}.b{font-weight:bold}'
            . '.lbl{font-size:7.5px;font-weight:bold;letter-spacing:.08em;text-transform:uppercase;color:' . self::MUTED . '}'
            . 'h2{font-size:12px;margin:16px 0 6px;color:' . self::INK . '}'
            . '.grid th{background:' . self::NAVY . ';color:#fff;font-size:8px;text-align:left;padding:7px 8px;text-transform:uppercase;letter-spacing:.05em}'
            . '.grid td{padding:9px 8px;border-bottom:1px solid ' . self::LINE . '}.grid tr.alt td{background:#f8fafc}'
            . '.box{border:1px solid ' . self::LINE . ';border-radius:6px}.box th{background:#f1f5f9;text-align:left;padding:7px 10px;font-size:9px}.box td{padding:5px 10px}'
            . '.foot{position:fixed;bottom:-26px;left:0;right:0;font-size:7.5px;color:#94a3b8;text-align:center}';
    }

    private static function header(string $title, string $right): string
    {
        $logo = self::logo();
        return '<table><tr><td style="width:50%">' . ($logo ? '<img src="' . $logo . '" style="height:42px">' : '<span style="font-size:22px;font-weight:bold;color:' . self::RED . '">BUS263</span>')
            . '<div class="muted" style="font-size:8px;margin-top:2px">Navigate Africa</div></td>'
            . '<td style="width:50%;text-align:right"><div style="font-size:17px;font-weight:bold;letter-spacing:.04em">' . self::e($title) . '</div>' . $right . '</td></tr></table>'
            . '<div style="height:3px;background:' . self::RED . ';margin:10px 0 14px"></div>';
    }

    private static function footer(): string
    {
        $host = parse_url(AppSettings::siteUrl(), PHP_URL_HOST) ?: 'bus.co.zw';
        return '<div class="foot">Bus263 · ' . self::e($host) . ' · Your trip is subject to the coach company\'s conditions of carriage and Bus263\'s conditions of travel (attached).</div>';
    }

    /** One-page e-ticket receipt. $d is Emails::ticketData(). */
    public static function eticket(array $d): string
    {
        $paid = $d['isPaid'];
        $status = [strtoupper($d['status'])] + ['Booked' => [1 => '#dcfce7', '#15803d'], 'Processing' => [1 => '#ffedd5', '#b45309'], 'Cancelled' => [1 => '#fee2e2', '#b91c1c'], 'Refunded' => [1 => '#e0e7ff', '#3730a3']][$d['status']];
        $pill = '<span style="background:' . $status[1] . ';color:' . $status[2] . ';font-weight:bold;font-size:8px;padding:3px 8px;border-radius:9px;letter-spacing:.06em">' . $status[0] . '</span>';

        $html = '<html><head><meta charset="utf-8"><style>' . self::css() . '</style></head><body>' . self::footer()
            . self::header('E-TICKET', '<div class="muted" style="font-size:8px;margin-top:3px">Issued ' . date('D j M Y, H:i') . '</div>');

        // greeting + reference
        $html .= '<table><tr><td style="width:55%"><div style="font-size:11px">Dear <b>' . self::e($d['name'] ?: 'traveller') . '</b>,</div>'
            . '<div class="muted" style="margin-top:3px">Thank you for booking with Bus263.<br>Show this e-ticket (printed or on your phone) with your ID when you board.</div></td>'
            . '<td style="width:45%"><table class="box"><tr><td style="padding:9px 10px"><div class="lbl">' . self::e($d['mainRefLabel']) . '</div><div style="font-family:\'DejaVu Sans Mono\',monospace;font-size:19px;font-weight:bold;letter-spacing:.1em">' . self::e($d['mainRef']) . '</div>'
            . ($d['mainRef'] !== $d['ref'] ? '<div class="muted" style="font-size:8px">Bus263 ref ' . self::e($d['ref']) . '</div>' : '') . '</td>'
            . '<td style="padding:9px 10px;text-align:right"><div class="lbl">Status</div><div style="margin-top:5px">' . $pill . '</div></td></tr>'
            . '<tr><td colspan="2" style="padding:0 10px 9px" class="muted">Purchased ' . date('j M Y', $d['purchased']) . ' · ' . count($d['legs']) . ' trip' . (count($d['legs']) > 1 ? 's' : '') . '</td></tr></table></td></tr></table>';

        // itinerary
        $html .= '<h2>Your journey</h2><table class="grid"><tr><th style="width:22%">Coach / operated by</th><th style="width:25%">Departs</th><th style="width:25%">Arrives</th><th style="width:10%">Seat</th><th style="width:18%">Luggage · status</th></tr>';
        foreach ($d['legs'] as $i => $l) {
            $when = date('D j M Y', $l['day']);
            $arrDay = $l['next'] ? date('D j M Y', $l['day'] + 86400) : $when;
            $html .= '<tr' . ($i % 2 ? ' class="alt"' : '') . '>'
                . '<td>' . ($l['kind'] ? '<div class="red b" style="font-size:7.5px;letter-spacing:.08em;text-transform:uppercase">' . self::e($l['kind']) . '</div>' : '') . '<b>' . self::e($l['company']) . '</b>' . ($l['oref'] ? '<br>Ref <b>' . self::e($l['oref']) . '</b>' : '') . ($l['fleet'] ? '<br><span class="muted">' . self::e($l['fleet']) . '</span>' : '') . ($l['mins'] ? '<br><span class="muted">Journey ' . Emails::dur($l['mins']) . '</span>' : '') . '</td>'
                . '<td><span style="font-size:13px;font-weight:bold">' . self::e(Emails::hm($l['dep'])) . '</span> <b>' . self::e($l['from']) . '</b><br>' . $when . ($l['dstand'] ? '<br><span class="muted">' . self::e($l['dstand']) . '</span>' : '') . '</td>'
                . '<td><span style="font-size:13px;font-weight:bold">' . self::e(Emails::hm($l['arr'])) . '</span> <b>' . self::e($l['to']) . '</b><br>' . $arrDay . ($l['astand'] ? '<br><span class="muted">' . self::e($l['astand']) . '</span>' : '') . '</td>'
                . '<td><b style="font-size:11px">' . self::e($l['seats'] ?: 'Any') . '</b><br><span class="muted">' . $l['pax'] . ' seat' . ($l['pax'] > 1 ? 's' : '') . '</span></td>'
                . '<td>' . ($l['luggage'] ? $l['luggage'] . ' kg free' : 'Coach company allowance') . '<br><b class="' . ($l['booked'] ? '' : 'red') . '">' . (in_array($d['status'], ['Cancelled', 'Refunded'], true) ? $d['status'] : ($l['booked'] ? 'Booked' : 'Processing')) . '</b></td></tr>';
            if (($l['connect'] ?? null) !== null) {
                $nx = $d['legs'][$i + 1];
                $html .= '<tr><td colspan="5" style="background:#fff7ed;color:#9a3412;padding:6px 8px"><b>Change buses in ' . self::e($l['to']) . ' · ' . Emails::dur($l['connect']) . ' to connect.</b> Your ' . self::e($nx['company']) . ' bus leaves at ' . Emails::hm($nx['dep']) . ($nx['dstand'] ? ' from ' . self::e($nx['dstand']) : '') . '. Companies use different stations: allow time to get across.</td></tr>';
            }
        }
        $html .= '</table>';

        // passenger
        $html .= '<h2>Passenger</h2><table class="grid"><tr><th style="width:40%">Name</th><th style="width:30%">Mobile</th><th style="width:30%">Next of kin</th></tr>'
            . '<tr><td><b>' . self::e($d['name'] ?: 'Passenger') . '</b>' . (array_sum(array_column($d['legs'], 'pax')) > count($d['legs']) ? ' <span class="muted">and party</span>' : '') . '</td><td>' . self::e($d['phone'] ?: '-') . '</td><td>' . self::e($d['nok'] ?: '-') . '</td></tr></table>';

        // receipt + QR to the ticket online (contact details for us and the coach company are on the web ticket)
        $money = fn ($v) => 'USD ' . number_format((float) $v, 2);
        $rows = [['Ticket fare', $money($d['fare'])]];
        if ($d['fee'] > 0) $rows[] = ['Booking fee', $money($d['fee'])];
        foreach ($d['cars'] ?? [] as $c) $rows[] = ['Car hire · ' . self::e($c['car']), $money($c['amount'])];
        foreach ($d['passes'] ?? [] as $p) $rows[] = [self::e($p['type']) . ' · ' . self::e($p['name']), $money($p['amount'])];
        $rows[] = ['<b>Total</b>', '<b>' . $money($d['total']) . '</b>'];
        if ($d['method']) $rows[] = ['Payment', self::e($d['method'])];
        $rows[] = ['Date of purchase', date('j M Y', $d['purchased'])];
        $rec = implode('', array_map(fn ($r) => '<tr><td class="muted" style="width:45%">' . $r[0] . '</td><td style="text-align:right">' . $r[1] . '</td></tr>', $rows));
        $qr = self::qr($d['track']);
        $html .= '<table style="margin-top:16px"><tr><td style="width:64%;padding-right:12px"><table class="box"><tr><th colspan="2">Receipt</th></tr>' . $rec . '<tr><td colspan="2" style="height:4px"></td></tr></table></td>'
            . '<td style="width:36%;text-align:center"><table class="box"><tr><td style="padding:10px;text-align:center">'
            . ($qr ? '<img src="' . $qr . '" style="width:112px;height:112px">' : '')
            . '<div class="b" style="margin-top:4px">Scan to open your e-ticket</div><div class="muted" style="font-size:8px">Live status, contacts, print or share</div></td></tr></table></td></tr></table>';

        // notes
        $html .= '<h2>Before you travel</h2><ul style="margin:0;padding-left:14px">' . implode('', array_map(fn ($n) => '<li style="margin-bottom:3px">' . self::e($n) . '</li>', Emails::travelNotes())) . '</ul>';

        // Bus + Car: each car gets its own page, like a hotel voucher in a flight + hotel booking
        foreach ($d['cars'] ?? [] as $c) $html .= self::carPage($d, $c);
        foreach ($d['passes'] ?? [] as $p) $html .= self::passPage($d, $p);

        return self::render($html . '</body></html>');
    }

    /** Conditions of travel: the site's terms and refund policy, cached until either page changes. */
    /** Car hire voucher page for a car booked with the bus (paid in the same payment). */
    private static function carPage(array $d, array $c): string
    {
        $paid = !empty($c['paid']);
        $pill = '<span style="background:' . ($paid ? '#dcfce7' : '#ffedd5') . ';color:' . ($paid ? '#15803d' : '#b45309') . ';font-weight:bold;font-size:8px;padding:3px 8px;border-radius:9px;letter-spacing:.06em">' . strtoupper($c['status']) . '</span>';
        $when = fn ($t) => $t ? '<span style="font-size:13px;font-weight:bold">' . date('H:i', $t) . '</span><br>' . date('D j M Y', $t) : '-';
        $h = '<div style="page-break-before:always"></div>'
            . self::header('CAR HIRE', '<div class="muted" style="font-size:8px;margin-top:3px">With bus e-ticket ' . self::e($d['mainRef']) . '</div>');
        $h .= '<table><tr><td style="width:55%"><div style="font-size:11px">Dear <b>' . self::e($d['name'] ?: 'traveller') . '</b>,</div>'
            . '<div class="muted" style="margin-top:3px">Your car is waiting when your bus arrives.<br>Show this page and your driver\'s licence and ID at pick-up.</div></td>'
            . '<td style="width:45%"><table class="box"><tr><td style="padding:9px 10px"><div class="lbl">Car hire ref</div><div style="font-family:\'DejaVu Sans Mono\',monospace;font-size:19px;font-weight:bold;letter-spacing:.1em">' . self::e($c['ref']) . '</div>'
            . '<div class="muted" style="font-size:8px">Bus263 ref ' . self::e($d['ref']) . '</div></td>'
            . '<td style="padding:9px 10px;text-align:right"><div class="lbl">Status</div><div style="margin-top:5px">' . $pill . '</div></td></tr></table></td></tr></table>';
        $h .= '<h2>Your car</h2><table class="grid"><tr><th style="width:34%">Car / supplied by</th><th style="width:22%">Pick up</th><th style="width:22%">Return</th><th style="width:22%">Hire</th></tr>'
            . '<tr><td><b style="font-size:11px">' . self::e($c['car']) . '</b>' . ($c['category'] ? '<br><span class="muted">' . self::e($c['category']) . ' or similar</span>' : '') . ($c['company'] ? '<br>' . self::e($c['company']) : '') . '</td>'
            . '<td>' . $when($c['from']) . '<br><b>' . self::e($c['pickup']) . '</b></td>'
            . '<td>' . $when($c['to']) . '<br><b>' . self::e($c['dropoff']) . '</b></td>'
            . '<td><b>' . $c['days'] . ' day' . ($c['days'] === 1 ? '' : 's') . '</b><br>' . ($c['chauffeur'] ? 'With chauffeur' : 'Self-drive') . '</td></tr></table>';
        $h .= '<h2>Driver</h2><table class="grid"><tr><th style="width:50%">Name</th><th style="width:50%">Mobile</th></tr><tr><td><b>' . self::e($d['name'] ?: 'Traveller') . '</b></td><td>' . self::e($d['phone'] ?: '-') . '</td></tr></table>';
        $rows = [['Car hire', 'USD ' . number_format((float) $c['amount'], 2)], ['Payment', $paid ? 'Paid with bus e-ticket ' . self::e($d['mainRef']) . ' (one payment)' : 'Awaiting payment']];
        if ($c['deposit'] > 0) $rows[] = ['Refundable deposit', 'USD ' . number_format((float) $c['deposit'], 2) . ' to the car company at pick-up'];
        $h .= '<table style="margin-top:16px"><tr><td style="width:64%;padding-right:12px"><table class="box"><tr><th colspan="2">Payment</th></tr>'
            . implode('', array_map(fn ($r) => '<tr><td class="muted" style="width:40%">' . $r[0] . '</td><td style="text-align:right">' . $r[1] . '</td></tr>', $rows)) . '<tr><td colspan="2" style="height:4px"></td></tr></table></td>'
            . '<td style="width:36%;text-align:center">' . (($qr = self::qr($d['track'])) ? '<table class="box"><tr><td style="padding:10px;text-align:center"><img src="' . $qr . '" style="width:112px;height:112px"><div class="b" style="margin-top:4px">Scan for your trip</div><div class="muted" style="font-size:8px">Bus and car, live</div></td></tr></table>' : '') . '</td></tr></table>';
        $h .= '<h2>At pick-up</h2><ul style="margin:0;padding-left:14px">' . implode('', array_map(fn ($n) => '<li style="margin-bottom:3px">' . self::e($n) . '</li>', [
            'Bring your driver\'s licence, your ID or passport, and this page.',
            $c['deposit'] > 0 ? 'The car company takes a refundable deposit at pick-up and returns it when the car comes back undamaged.' : 'The car company checks the car with you at pick-up: note any scratches before you drive off.',
            'Return the car with the same fuel level, on time, to the return point above. Late returns may be charged.',
            'If your bus is delayed, the car company will hold the car: WhatsApp us from your e-ticket page.',
        ])) . '</ul>';
        return $h;
    }

    /** Transfer or pass voucher page, paid with the bus ticket. */
    private static function passPage(array $d, array $p): string
    {
        $paid = !empty($p['paid']);
        $transfer = $p['type'] === 'Airport transfer';
        $pill = '<span style="background:' . ($paid ? '#dcfce7' : '#ffedd5') . ';color:' . ($paid ? '#15803d' : '#b45309') . ';font-weight:bold;font-size:8px;padding:3px 8px;border-radius:9px;letter-spacing:.06em">' . strtoupper($p['status']) . '</span>';
        $h = '<div style="page-break-before:always"></div>'
            . self::header(strtoupper($p['type']), '<div class="muted" style="font-size:8px;margin-top:3px">With bus e-ticket ' . self::e($d['mainRef']) . '</div>');
        $h .= '<table><tr><td style="width:55%"><div style="font-size:11px">Dear <b>' . self::e($d['name'] ?: 'traveller') . '</b>,</div>'
            . '<div class="muted" style="margin-top:3px">' . ($transfer ? 'Your driver will meet you as booked.' : 'Ride as often as you like while your pass is valid.') . '<br>Show this page or your e-ticket to the driver.</div></td>'
            . '<td style="width:45%"><table class="box"><tr><td style="padding:9px 10px"><div class="lbl">' . ($transfer ? 'Transfer ref' : 'Pass ref') . '</div><div style="font-family:\'DejaVu Sans Mono\',monospace;font-size:19px;font-weight:bold;letter-spacing:.1em">' . self::e($p['ref']) . '</div>'
            . '<div class="muted" style="font-size:8px">Bus263 ref ' . self::e($d['ref']) . '</div></td>'
            . '<td style="padding:9px 10px;text-align:right"><div class="lbl">Status</div><div style="margin-top:5px">' . $pill . '</div></td></tr></table></td></tr></table>';
        $valid = $p['start'] ? date('D j M Y', $p['start']) . ($p['end'] && $p['end'] !== $p['start'] ? ' to ' . date('D j M Y', $p['end']) : '') : '-';
        $h .= '<h2>' . ($transfer ? 'Your transfer' : 'Your pass') . '</h2><table class="grid"><tr><th style="width:36%">' . ($transfer ? 'Transfer' : 'Pass') . '</th><th style="width:20%">City</th><th style="width:24%">' . ($transfer ? 'Date' : 'Valid') . '</th><th style="width:20%">' . ($transfer ? 'People' : 'Rides') . '</th></tr>'
            . '<tr><td><b style="font-size:11px">' . self::e($p['name']) . '</b>' . ($p['line'] ? '<br><span class="muted">' . self::e($p['line']) . '</span>' : '') . '</td>'
            . '<td><b>' . self::e($p['city']) . '</b></td><td>' . $valid . '</td>'
            . '<td>' . ($transfer ? $p['pax'] . ' ' . ($p['pax'] === 1 ? 'person' : 'people') : 'Unlimited' . ($p['weekends_free'] ? '<br><span class="muted">Weekends free</span>' : '')) . '</td></tr></table>';
        $h .= '<h2>Traveller</h2><table class="grid"><tr><th style="width:50%">Name</th><th style="width:50%">Mobile</th></tr><tr><td><b>' . self::e($d['name'] ?: 'Traveller') . '</b></td><td>' . self::e($d['phone'] ?: '-') . '</td></tr></table>';
        $rows = [[$p['type'], 'USD ' . number_format((float) $p['amount'], 2)], ['Payment', $paid ? 'Paid with bus e-ticket ' . self::e($d['mainRef']) . ' (one payment)' : 'Awaiting payment']];
        $h .= '<table style="margin-top:16px"><tr><td style="width:64%;padding-right:12px"><table class="box"><tr><th colspan="2">Payment</th></tr>'
            . implode('', array_map(fn ($r) => '<tr><td class="muted" style="width:40%">' . $r[0] . '</td><td style="text-align:right">' . $r[1] . '</td></tr>', $rows)) . '<tr><td colspan="2" style="height:4px"></td></tr></table></td>'
            . '<td style="width:36%;text-align:center">' . (($qr = self::qr($d['track'])) ? '<table class="box"><tr><td style="padding:10px;text-align:center"><img src="' . $qr . '" style="width:112px;height:112px"><div class="b" style="margin-top:4px">Scan for your trip</div><div class="muted" style="font-size:8px">Bus and extras, live</div></td></tr></table>' : '') . '</td></tr></table>';
        $h .= '<h2>Good to know</h2><ul style="margin:0;padding-left:14px">' . implode('', array_map(fn ($n) => '<li style="margin-bottom:3px">' . self::e($n) . '</li>', $transfer ? [
            'Your driver contacts you on the mobile number above before pick-up.',
            'If your bus or flight is delayed, WhatsApp us from your e-ticket page and we tell the driver.',
            'The price covers the people listed. Extra luggage or stops may cost more.',
        ] : [
            'Show this page or your e-ticket to the driver each time you board.',
            'The pass is for the named traveller and cannot be shared.',
            $p['weekends_free'] ? 'Weekends ride free on week and month passes.' : 'Valid on the dates shown above.',
        ])) . '</ul>';
        return $h;
    }

    public static function conditions(): string
    {
        $db = \Config\Database::connect();
        $terms = (string) ($db->table('terms')->where('deleted_at', null)->orderBy('id')->get(1)->getRow()->description ?? '');
        $refund = (string) ($db->table('cookes')->where('deleted_at', null)->orderBy('id')->get(1)->getRow()->description ?? '');
        $file = WRITEPATH . 'cache/conditions-' . md5($terms . $refund . 'v2') . '.pdf';
        if (is_file($file)) return (string) file_get_contents($file);

        $clean = function (string $h): string {
            $h = preg_replace('#<(script|style|iframe)[^>]*>.*?</\1>#is', '', $h);
            $h = strip_tags($h, '<p><h2><h3><h4><ul><ol><li><b><strong><em><br>');
            $h = preg_replace('/\s(on\w+|style|class)="[^"]*"/i', '', $h);
            // the pages say "Bus" where the brand is meant
            return preg_replace('/\bBus(?= is\b| to\b)|(?<=with |using |by )Bus\b/', 'Bus263', $h);
        };
        $c = Emails::contact();
        $html = '<html><head><meta charset="utf-8"><style>' . self::css() . 'body{font-size:9.5px}h3{font-size:10.5px;margin:12px 0 3px}p{margin:0 0 6px}ul{margin:0 0 6px;padding-left:14px}li{margin-bottom:2px}'
            . '.sec{font-size:13px;font-weight:bold;color:' . self::RED . ';margin:16px 0 4px;text-transform:uppercase;letter-spacing:.05em}</style></head><body>' . self::footer()
            . self::header('CONDITIONS OF TRAVEL', '<div class="muted" style="font-size:8px;margin-top:3px">and notice · ' . date('F Y') . '</div>')
            . '<p>Your bus ticket is a contract with the coach company that runs your trip, booked through Bus263. Carriage is subject to that coach company\'s own conditions of carriage, which are available from the company on request, and to the conditions below.</p>'
            . '<div class="sec">On the day</div><ul>' . implode('', array_map(fn ($n) => '<li>' . self::e($n) . '</li>', Emails::travelNotes())) . '</ul>'
            . ($terms ? '<div class="sec">Terms and conditions</div>' . $clean($terms) : '')
            . ($refund ? '<div class="sec">Cancellations and refunds</div>' . $clean($refund) : '')
            . '<div class="sec">Notice</div><p><b>Data protection:</b> we use your name, ID, phone and next of kin only to issue your ticket, share the passenger list with the coach company and contact you about your trip. See our privacy policy at '
            . self::e(preg_replace('#^https?://#', '', AppSettings::siteUrl())) . '/privacy.</p>'
            . '<p><b>Questions:</b> ' . self::e(trim(($c['email'] ?: '') . ($c['phone'] ? ' · WhatsApp ' . $c['phone'] : ''), ' ·')) . '.</p></body></html>';
        $pdf = self::render($html);
        @file_put_contents($file, $pdf);
        return $pdf;
    }
}
