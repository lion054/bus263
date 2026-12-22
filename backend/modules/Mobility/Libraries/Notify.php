<?php

namespace Modules\Mobility\Libraries;

/**
 * Sends booking messages by email (Mailtrap Email API) and WhatsApp (Meta Cloud API).
 *
 * Every message is logged in notification_log. Nothing here throws: a failed message
 * never breaks a booking or a payment.
 *
 * WhatsApp: messages a business starts must use templates Meta has approved. The
 * texts to submit are in TEMPLATES (also shown in admin). Until a template is approved
 * we try a plain text message, which only arrives if the person wrote to us in the
 * last 24 hours.
 */
class Notify
{
    /** name => [body with {{n}} placeholders, what it is for] */
    public const TEMPLATES = [
        'booking_confirmed' => ['Hi {{1}}, your booking {{2}} is paid and confirmed: {{3}}. Amount paid: {{4}}. See it any time at {{5}}', 'Customer, after payment'],
        'payment_request'   => ['Hi {{1}}, your booking {{2}} is ready: {{3}}. Pay {{4}} securely to confirm it: {{5}}', 'Customer, when admin sends a price'],
        'booking_cancelled' => ['Hi {{1}}, booking {{2}} has been cancelled. Reason: {{3}}. {{4}}', 'Customer, when a booking is cancelled'],
        'partner_new_sale'  => ['New paid booking {{1}}: {{2}}. Customer: {{3}}, {{4}}. Your share: {{5}}. Open your dashboard: {{6}}', 'Partner, for each paid booking'],
        'partner_verified'  => ['Hi {{1}}, your Bus263 partner account is verified. You can now list and sell: {{2}}', 'Partner, when admin verifies them'],
        'payout_sent'       => ['Hi {{1}}, we have paid you {{2}} by {{3}}, reference {{4}}. Thank you for driving with Bus263.', 'Partner, when a payout is recorded'],
        'bus_ticket_paid'   => ['Hi {{1}}, your bus ticket {{2}} is paid: {{3}}. Show your e-ticket or this message when boarding. Ticket: {{4}}', 'Customer, after a bus ticket payment'],
        'route_running'     => ['Good news {{1}}: a verified driver now runs {{2}} at {{3}}. Book your seat before it fills: {{4}}', 'Riders who asked for a route, when a driver takes seats'],
        'trip_reminder'     => ['Hi {{1}}, a reminder: your {{2}} is on {{3}}. Be at {{4}} 30 minutes early with your ID. Your booking: {{5}}', 'Customer, the day before they travel'],
        'trip_boarding'     => ['Hi {{1}}, your {{2}} bus to {{3}} leaves at {{4}} from {{5}}. Please be there 30 minutes early with your ID. E-ticket: {{6}}', 'Customer, 3 hours before their bus leaves'],
        'admin_alert'       => ['Bus263 alert: {{1}}', 'Admin, new paid bookings and partner sign-ups'],
    ];

    /* ------------------------------------------------------------------ email */

    public static function emailReady(): bool
    {
        return AppSettings::get('mailtrap_token') !== '';
    }

    /** @param array $lines [[label, value], ...] */
    public static function email(string $to, string $subject, string $title, string $intro, array $lines = [], ?array $button = null, string $event = 'email', ?string $ref = null): bool
    {
        $to = trim($to);
        if ($to === '' || !filter_var($to, FILTER_VALIDATE_EMAIL)) return false;
        return self::rawEmail($to, $subject, self::layout($title, $intro, $lines, $button), $event, $ref);
    }

    public static function rawEmail(string $to, string $subject, string $html, string $event = 'email', ?string $ref = null): bool
    {
        $token = AppSettings::get('mailtrap_token');
        if ($token === '') return self::log('email', $to, $event, $ref, 'skipped', 'Mailtrap is not set up');

        $inbox = AppSettings::get('mailtrap_inbox_id');
        $url = $inbox !== '' ? 'https://sandbox.api.mailtrap.io/api/send/' . rawurlencode($inbox) : 'https://send.api.mailtrap.io/api/send';
        $body = [
            'from'     => ['email' => AppSettings::get('mail_from_email', 'bookings@bus.co.zw'), 'name' => AppSettings::get('mail_from_name', 'Bus263')],
            'to'       => [['email' => $to]],
            'subject'  => $subject,
            'html'     => $html,
            'text'     => trim(html_entity_decode(strip_tags(preg_replace('#<(br|/p|/tr|/h1|/div)[^>]*>#i', "\n", $html)))),
            'category' => $event,
        ];
        if ($reply = AppSettings::get('mail_reply_to')) $body['reply_to'] = ['email' => $reply];

        [$code, $res, $err] = self::http('POST', $url, ['Authorization: Bearer ' . $token], $body);
        $ok = $code >= 200 && $code < 300 && !empty($res['success']);
        return self::log('email', $to, $event, $ref, $ok ? 'sent' : 'failed', $ok ? null : ($err ?: self::errText($res, $code)));
    }

    /* --------------------------------------------------------------- whatsapp */

    public static function whatsappReady(): bool
    {
        return AppSettings::get('wa_phone_id') !== '' && AppSettings::get('wa_token') !== '';
    }

    /** International digits for WhatsApp, assuming Zimbabwe for local numbers (07x… → 2637x…). */
    public static function waNumber(string $phone): ?string
    {
        $d = preg_replace('/\D/', '', $phone);
        if ($d === '') return null;
        if (str_starts_with($d, '00')) $d = substr($d, 2);
        if (str_starts_with($d, '0') && strlen($d) === 10) $d = '263' . substr($d, 1);
        if (strlen($d) === 9 && $d[0] === '7') $d = '263' . $d;
        return strlen($d) >= 10 && strlen($d) <= 15 ? $d : null;
    }

    public static function whatsapp(string $phone, string $template, array $params, ?string $ref = null): bool
    {
        $to = self::waNumber($phone);
        if (!$to) return self::log('whatsapp', $phone, $template, $ref, 'skipped', 'Not a valid phone number');
        if (!self::whatsappReady()) return self::log('whatsapp', $to, $template, $ref, 'skipped', 'WhatsApp is not set up');

        // Meta refuses newlines, tabs and long runs of spaces inside template parameters.
        $params = array_map(fn ($p) => mb_substr(trim(preg_replace('/\s+/', ' ', (string) $p)) ?: '-', 0, 900), array_values($params));
        $url = 'https://graph.facebook.com/' . AppSettings::get('wa_version', 'v21.0') . '/' . rawurlencode(AppSettings::get('wa_phone_id')) . '/messages';
        $auth = ['Authorization: Bearer ' . AppSettings::get('wa_token')];

        $name = AppSettings::get('wa_tpl_prefix') . $template;
        [$code, $res, $err] = self::http('POST', $url, $auth, [
            'messaging_product' => 'whatsapp',
            'to'                => $to,
            'type'              => 'template',
            'template'          => [
                'name'       => $name,
                'language'   => ['code' => AppSettings::get('wa_lang', 'en')],
                'components' => [['type' => 'body', 'parameters' => array_map(fn ($p) => ['type' => 'text', 'text' => $p], $params)]],
            ],
        ]);
        if ($code >= 200 && $code < 300 && !empty($res['messages'])) return self::log('whatsapp', $to, $template, $ref, 'sent');

        // Template missing or not approved yet: send the same words as text (arrives inside a 24h chat window).
        $tplError = $err ?: self::errText($res, $code);
        $text = self::fill(self::TEMPLATES[$template][0] ?? '{{1}}', $params);
        [$code2, $res2, $err2] = self::http('POST', $url, $auth, [
            'messaging_product' => 'whatsapp', 'to' => $to, 'type' => 'text', 'text' => ['body' => $text, 'preview_url' => true],
        ]);
        $ok = $code2 >= 200 && $code2 < 300 && !empty($res2['messages']);
        return self::log('whatsapp', $to, $template, $ref, $ok ? 'sent' : 'failed', $ok ? 'as text (template: ' . mb_substr($tplError, 0, 120) . ')' : ($err2 ?: self::errText($res2, $code2)));
    }

    public static function fill(string $body, array $params): string
    {
        return preg_replace_callback('/\{\{(\d+)\}\}/', fn ($m) => (string) ($params[(int) $m[1] - 1] ?? ''), $body);
    }

    /** Tell the people who run the site (email and WhatsApp in settings). */
    public static function admin(string $subject, string $text, array $lines = [], ?string $ref = null, ?string $link = null): void
    {
        if ($e = AppSettings::get('admin_alert_email')) {
            self::email($e, $subject, $subject, $text, $lines, $link ? ['Open in admin', $link] : null, 'admin_alert', $ref);
        }
        if ($p = AppSettings::get('admin_alert_phone')) self::whatsapp($p, 'admin_alert', [$text], $ref);
    }

    /* ---------------------------------------------------------------- helpers */

    private static function errText(?array $res, int $code): string
    {
        $m = $res['error']['message'] ?? (is_array($res['errors'] ?? null) ? implode('; ', $res['errors']) : ($res['message'] ?? null));
        return mb_substr('HTTP ' . $code . ($m ? ': ' . $m : ''), 0, 250);
    }

    /** @return array{0:int,1:?array,2:?string} */
    private static function http(string $method, string $url, array $headers, array $body): array
    {
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_CUSTOMREQUEST  => $method,
            CURLOPT_HTTPHEADER     => array_merge($headers, ['Content-Type: application/json', 'Accept: application/json']),
            CURLOPT_POSTFIELDS     => json_encode($body),
            CURLOPT_TIMEOUT        => 12,
            CURLOPT_CONNECTTIMEOUT => 6,
        ]);
        $raw = curl_exec($ch);
        $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $err = $raw === false ? curl_error($ch) : null;
        curl_close($ch);
        return [$code, $raw === false ? null : json_decode((string) $raw, true), $err];
    }

    private static function log(string $channel, string $to, string $event, ?string $ref, string $status, ?string $error = null): bool
    {
        try {
            \Config\Database::connect()->table('notification_log')->insert([
                'channel' => $channel, 'recipient' => mb_substr($to, 0, 120), 'event' => mb_substr($event, 0, 40), 'ref' => $ref,
                'status' => $status, 'error' => $error ? mb_substr($error, 0, 255) : null, 'created_at' => date('Y-m-d H:i:s'),
            ]);
        } catch (\Throwable $e) {
            log_message('error', 'notification_log: ' . $e->getMessage());
        }
        if ($status === 'failed') log_message('error', "Notify $channel $event to $to failed: $error");
        return $status === 'sent';
    }

    /** Simple branded email that reads well on phones. */
    public static function layout(string $title, string $intro, array $lines = [], ?array $button = null): string
    {
        $e = fn ($s) => htmlspecialchars((string) $s, ENT_QUOTES, 'UTF-8');
        $rows = '';
        foreach ($lines as [$k, $v]) {
            $rows .= '<tr><td style="padding:8px 0;color:#6b7280;font-size:14px;width:40%;vertical-align:top">' . $e($k) . '</td>'
                . '<td style="padding:8px 0;color:#111827;font-size:14px;font-weight:600">' . $e($v) . '</td></tr>';
        }
        $btn = $button ? '<p style="margin:28px 0 8px"><a href="' . $e($button[1]) . '" style="background:#e50914;color:#fff;text-decoration:none;font-weight:700;padding:13px 22px;border-radius:10px;display:inline-block">' . $e($button[0]) . '</a></p>' : '';
        $site = AppSettings::siteUrl();
        return '<!doctype html><html><body style="margin:0;background:#f3f4f6;font-family:Inter,Segoe UI,Arial,sans-serif">'
            . '<div style="max-width:560px;margin:0 auto;padding:24px 16px">'
            . '<div style="font-size:22px;font-weight:800;color:#e50914;letter-spacing:-.5px;margin-bottom:16px">BUS263</div>'
            . '<div style="background:#fff;border-radius:16px;padding:28px 24px;border:1px solid #e5e7eb">'
            . '<h1 style="margin:0 0 10px;font-size:22px;color:#111827">' . $e($title) . '</h1>'
            . '<p style="margin:0 0 18px;color:#374151;font-size:15px;line-height:1.55">' . nl2br($e($intro)) . '</p>'
            . ($rows ? '<table style="width:100%;border-collapse:collapse;border-top:1px solid #e5e7eb">' . $rows . '</table>' : '')
            . $btn . '</div>'
            . '<p style="color:#9ca3af;font-size:12px;text-align:center;margin-top:18px">Bus263 · <a href="' . $e($site) . '" style="color:#9ca3af">' . $e(parse_url($site, PHP_URL_HOST) ?: $site) . '</a> · Reply to this email for help</p>'
            . '</div></body></html>';
    }
}
