<?php

namespace Modules\Mobility\Libraries;

/**
 * Wallet passes for bus e-tickets.
 *
 * Google Wallet (transit pass, "Save to Google Wallet" link signed with a service account):
 *   .env  GOOGLE_WALLET_ISSUER_ID = 3388000000012345678      numeric Issuer ID from the Google Pay & Wallet Console
 *         GOOGLE_WALLET_KEY_FILE  = /var/www/keys/wallet.json service account key (Wallet API enabled, account added as a console user)
 *
 * Apple Wallet (bus boarding pass, .pkpass; several trips come as one .pkpasses bundle):
 *   .env  APPLE_PASS_TYPE_ID   = pass.zw.co.bus.ticket
 *         APPLE_TEAM_ID        = ABCDE12345
 *         APPLE_PASS_CERT_FILE = /var/www/keys/pass.p12        Pass Type ID certificate with its private key
 *         APPLE_PASS_CERT_PASSWORD = ...
 *         APPLE_WWDR_FILE      = /var/www/keys/AppleWWDRCAG4.pem   Apple WWDR intermediate certificate
 *
 * Keys live outside the web root and outside git. A wallet that is not set up is simply not offered.
 */
class Wallet
{
    private const BG = '#0b1220';

    public static function googleReady(): bool
    {
        $f = (string) env('GOOGLE_WALLET_KEY_FILE', '');
        return (string) env('GOOGLE_WALLET_ISSUER_ID', '') !== '' && $f !== '' && is_readable($f);
    }

    public static function appleReady(): bool
    {
        foreach (['APPLE_PASS_TYPE_ID', 'APPLE_TEAM_ID', 'APPLE_PASS_CERT_FILE', 'APPLE_WWDR_FILE'] as $k) {
            if ((string) env($k, '') === '') return false;
        }
        return is_readable((string) env('APPLE_PASS_CERT_FILE')) && is_readable((string) env('APPLE_WWDR_FILE')) && class_exists('ZipArchive');
    }

    private static function usable(array $d): bool
    {
        return !in_array($d['status'], ['Cancelled', 'Refunded'], true) && array_filter(array_column($d['legs'], 'start'));
    }

    /** Links the e-ticket shows: ['google' => url|null, 'apple' => url|null]. */
    public static function links(array $d): array
    {
        if (!self::usable($d)) return ['google' => null, 'apple' => null];
        $google = null;
        if (self::googleReady()) {
            try {
                $google = self::googleSaveUrl($d);
            } catch (\Throwable $e) {
                log_message('error', 'Google Wallet: ' . $e->getMessage());
            }
        }
        return ['google' => $google, 'apple' => self::appleReady() ? preg_replace('/\.pdf$/', '.pkpass', $d['pdf']) : null];
    }

    private static function local(int $ts): string
    {
        return (new \DateTime('@' . $ts))->setTimezone(new \DateTimeZone('Africa/Harare'))->format('Y-m-d\TH:i');
    }

    // ------------------------------------------------------------------ Google

    /** "Save to Google Wallet" link: the class and object travel inside a JWT signed by our service account. */
    public static function googleSaveUrl(array $d): string
    {
        $key = json_decode((string) file_get_contents((string) env('GOOGLE_WALLET_KEY_FILE')), true);
        if (empty($key['client_email']) || empty($key['private_key'])) throw new \RuntimeException('Service account key file is not valid');
        $issuer = (string) env('GOOGLE_WALLET_ISSUER_ID');
        $site = rtrim(AppSettings::siteUrl(), '/');
        $str = fn ($s) => ['defaultValue' => ['language' => 'en', 'value' => (string) $s]];
        $classId = $issuer . '.bus263_bus_ticket';
        $class = [
            'id' => $classId,
            'issuerName' => 'Bus263',
            'reviewStatus' => 'UNDER_REVIEW',
            'transitType' => 'BUS',
            'logo' => ['sourceUri' => ['uri' => $site . '/brand/bus263-avatar.png'], 'contentDescription' => $str('Bus263')],
            'hexBackgroundColor' => self::BG,
            'multipleDevicesAndHoldersAllowedStatus' => 'MULTIPLE_HOLDERS',
            'enableSingleLegItinerary' => true,
        ];
        $legs = array_values(array_filter($d['legs'], fn ($l) => $l['start'] !== null));
        $leg = fn ($l) => array_filter([
            'originName' => $str($l['dstand'] ? $l['from'] . ' · ' . $l['dstand'] : $l['from']),
            'destinationName' => $str($l['astand'] ? $l['to'] . ' · ' . $l['astand'] : $l['to']),
            'departureDateTime' => self::local($l['start']),
            'arrivalDateTime' => self::local($l['end']),
            'transitOperatorName' => $str($l['company']),
            'ticketSeat' => $l['seats'] ? ['seat' => $l['seats']] : null,
        ]);
        $return = count($legs) === 2 && ($legs[1]['kind'] ?? '') === 'Return';
        $object = array_filter([
            'id' => $issuer . '.' . preg_replace('/[^A-Za-z0-9._-]/', '_', $d['ref']),
            'classId' => $classId,
            'state' => 'ACTIVE',
            'tripType' => $return ? 'ROUND_TRIP' : 'ONE_WAY',
            'passengerType' => 'SINGLE_PASSENGER',
            'passengerNames' => $d['name'] ?: 'Passenger',
            'ticketNumber' => $d['mainRef'],
            'ticketStatus' => null,
            'tripId' => $d['ref'],
            'ticketLeg' => count($legs) === 1 ? $leg($legs[0]) : null,
            'ticketLegs' => count($legs) > 1 ? array_map($leg, $legs) : null,
            'barcode' => ['type' => 'QR_CODE', 'value' => $d['track'], 'alternateText' => $d['mainRef']],
            'hexBackgroundColor' => self::BG,
            'purchaseDetails' => ['purchaseDateTime' => date('Y-m-d\TH:i:s', $d['purchased']), 'confirmationCode' => $d['ref'], 'ticketCost' => ['faceValue' => ['currencyCode' => 'USD', 'micros' => (int) round($d['total'] * 1e6)]]],
            'textModulesData' => array_values(array_filter([
                ['id' => 'status', 'header' => 'Status', 'body' => $d['status'] . ($d['mainRef'] !== $d['ref'] ? ' · Bus263 ref ' . $d['ref'] : '')],
                ['id' => 'board', 'header' => 'Before you board', 'body' => 'Be at the boarding point 30 minutes early with the ID you booked with.'],
            ])),
            'linksModuleData' => ['uris' => [['uri' => $d['track'], 'description' => 'Your e-ticket', 'id' => 'eticket']]],
        ], fn ($v) => $v !== null);

        $jwt = \Firebase\JWT\JWT::encode([
            'iss' => $key['client_email'],
            'aud' => 'google',
            'typ' => 'savetowallet',
            'iat' => time(),
            'origins' => self::origins($site),
            'payload' => ['transitClasses' => [$class], 'transitObjects' => [$object]],
        ], $key['private_key'], 'RS256');
        return 'https://pay.google.com/gp/v/save/' . $jwt;
    }

    /** Sites allowed to show "Add to Google Wallet" (the same issuer serves Bus263, LuxSav, Tanova and Tsoka Travel). */
    private static function origins(string $site): array
    {
        $hosts = array_filter(array_map('trim', explode(',', (string) env('GOOGLE_WALLET_ORIGINS', 'bus.co.zw,luxsav.com,tanovaapp.com,tsokatravel.com'))));
        $out = [$site];
        foreach ($hosts as $h) {
            $out[] = 'https://' . $h;
            $out[] = 'https://www.' . $h;
        }
        return array_values(array_unique($out));
    }

    // ------------------------------------------------------------------ Apple

    /** Signed .pkpass for one leg, or a .pkpasses bundle when the booking has several. Returns [bytes, filename, mime]. */
    public static function applePass(array $d): array
    {
        $legs = array_values(array_filter($d['legs'], fn ($l) => $l['start'] !== null));
        if (count($legs) === 1) return [self::pkpass($d, $legs[0], 0), 'Bus263-' . $d['ref'] . '.pkpass', 'application/vnd.apple.pkpass'];
        $zip = new \ZipArchive();
        $tmp = tempnam(WRITEPATH . 'cache', 'pkb');
        $zip->open($tmp, \ZipArchive::OVERWRITE);
        foreach ($legs as $i => $l) $zip->addFromString('trip' . ($i + 1) . '.pkpass', self::pkpass($d, $l, $i));
        $zip->close();
        $out = (string) file_get_contents($tmp);
        @unlink($tmp);
        return [$out, 'Bus263-' . $d['ref'] . '.pkpasses', 'application/vnd.apple.pkpasses'];
    }

    private static function pkpass(array $d, array $l, int $i): string
    {
        $f = fn ($key, $label, $value, array $x = []) => ['key' => $key, 'label' => $label, 'value' => (string) $value] + $x;
        $pass = [
            'formatVersion' => 1,
            'passTypeIdentifier' => (string) env('APPLE_PASS_TYPE_ID'),
            'teamIdentifier' => (string) env('APPLE_TEAM_ID'),
            'serialNumber' => $d['ref'] . '-' . ($i + 1),
            'organizationName' => 'Bus263',
            'description' => 'Bus ticket ' . $l['from'] . ' to ' . $l['to'],
            'logoText' => $l['company'],
            'backgroundColor' => 'rgb(11,18,32)',
            'foregroundColor' => 'rgb(255,255,255)',
            'labelColor' => 'rgb(148,163,184)',
            'relevantDate' => date('c', $l['start']),
            'expirationDate' => date('c', $l['end'] + 6 * 3600),
            'voided' => in_array($d['status'], ['Cancelled', 'Refunded'], true),
            'barcodes' => [['format' => 'PKBarcodeFormatQR', 'message' => $d['track'], 'messageEncoding' => 'iso-8859-1', 'altText' => $d['mainRef']]],
            'boardingPass' => [
                'transitType' => 'PKTransitTypeBus',
                'headerFields' => [$f('date', date('D j M', $l['start']), Emails::hm($l['dep']))],
                'primaryFields' => [$f('from', Emails::hm($l['dep']), $l['from']), $f('to', Emails::hm($l['arr']) . ($l['next'] ? ' +1' : ''), $l['to'])],
                'secondaryFields' => [$f('passenger', 'Passenger', $d['name'] ?: 'Passenger'), $f('seat', 'Seat', $l['seats'] ?: 'Any', ['textAlignment' => 'PKTextAlignmentRight'])],
                'auxiliaryFields' => array_values(array_filter([
                    $f('ref', $l['oref'] ? 'Company ref' : 'Booking ref', $l['oref'] ?: $d['ref']),
                    $f('status', 'Status', $l['booked'] ? 'Booked' : 'Processing'),
                    $l['kind'] ? $f('trip', 'Trip', $l['kind']) : null,
                ])),
                'backFields' => array_values(array_filter([
                    $l['dstand'] ? $f('board', 'Board at', $l['dstand'] . ', ' . $l['from']) : null,
                    $l['astand'] ? $f('alight', 'Get off at', $l['astand'] . ', ' . $l['to']) : null,
                    $f('bus263', 'Bus263 ref', $d['ref']),
                    $f('notes', 'Before you board', implode("\n", Emails::travelNotes())),
                    $f('link', 'Your e-ticket', $d['track']),
                ])),
            ],
        ];

        $files = ['pass.json' => json_encode($pass, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE)] + self::images();
        $manifest = [];
        foreach ($files as $name => $bytes) $manifest[$name] = sha1($bytes);
        $files['manifest.json'] = json_encode($manifest, JSON_UNESCAPED_SLASHES);
        $files['signature'] = self::sign($files['manifest.json']);

        $zip = new \ZipArchive();
        $tmp = tempnam(WRITEPATH . 'cache', 'pkp');
        $zip->open($tmp, \ZipArchive::OVERWRITE);
        foreach ($files as $name => $bytes) $zip->addFromString($name, $bytes);
        $zip->close();
        $out = (string) file_get_contents($tmp);
        @unlink($tmp);
        return $out;
    }

    /** Detached PKCS#7 signature of the manifest with the Pass Type ID certificate (DER). */
    private static function sign(string $manifest): string
    {
        if (!openssl_pkcs12_read((string) file_get_contents((string) env('APPLE_PASS_CERT_FILE')), $p12, (string) env('APPLE_PASS_CERT_PASSWORD', ''))) {
            throw new \RuntimeException('Cannot read the Apple pass certificate: check APPLE_PASS_CERT_PASSWORD');
        }
        $dir = WRITEPATH . 'cache/';
        $in = tempnam($dir, 'man');
        $outFile = tempnam($dir, 'sig');
        file_put_contents($in, $manifest);
        try {
            if (!openssl_pkcs7_sign($in, $outFile, $p12['cert'], $p12['pkey'], [], PKCS7_BINARY | PKCS7_DETACHED, (string) env('APPLE_WWDR_FILE'))) {
                throw new \RuntimeException('Signing the pass failed: ' . openssl_error_string());
            }
            // S/MIME output -> DER: take the base64 body of the signature part
            $smime = (string) file_get_contents($outFile);
            if (!preg_match('/filename="?smime\.p7s"?\s*\R\R(.+?)\R\R/s', $smime, $m)) throw new \RuntimeException('Unexpected signature format');
            return base64_decode(preg_replace('/\s+/', '', $m[1]));
        } finally {
            @unlink($in);
            @unlink($outFile);
        }
    }

    /** icon and logo images in the sizes Wallet asks for, made once from the brand files. */
    private static function images(): array
    {
        $cache = WRITEPATH . 'cache/wallet-images-v1.json';
        if (is_file($cache)) return array_map('base64_decode', json_decode((string) file_get_contents($cache), true));
        $brand = ROOTPATH . '../brand/';
        $fit = function (string $file, int $w, int $h): string {
            $src = imagecreatefrompng($file);
            $sw = imagesx($src);
            $sh = imagesy($src);
            $s = min($w / $sw, $h / $sh);
            $nw = max(1, (int) round($sw * $s));
            $nh = max(1, (int) round($sh * $s));
            $dst = imagecreatetruecolor($nw, $nh);
            imagealphablending($dst, false);
            imagesavealpha($dst, true);
            imagefill($dst, 0, 0, imagecolorallocatealpha($dst, 0, 0, 0, 127));
            imagecopyresampled($dst, $src, 0, 0, 0, 0, $nw, $nh, $sw, $sh);
            ob_start();
            imagepng($dst);
            return (string) ob_get_clean();
        };
        $img = [
            'icon.png' => $fit($brand . 'bus263-avatar.png', 29, 29),
            'icon@2x.png' => $fit($brand . 'bus263-avatar.png', 58, 58),
            'icon@3x.png' => $fit($brand . 'bus263-avatar.png', 87, 87),
            'logo.png' => $fit($brand . 'bus263-logo-white-web.png', 160, 50),
            'logo@2x.png' => $fit($brand . 'bus263-logo-white-web.png', 320, 100),
        ];
        @file_put_contents($cache, json_encode(array_map('base64_encode', $img)));
        return $img;
    }
}
