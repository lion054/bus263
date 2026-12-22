<?php

namespace Modules\Mobility\Controllers\Api;

use App\Controllers\BaseController;
use CodeIgniter\API\ResponseTrait;
use Modules\Mobility\Libraries\Mobility as Lib;
use Modules\Mobility\Libraries\AppSettings;
use Modules\Mobility\Libraries\Bookings;
use Modules\Mobility\Libraries\Notify;

/**
 * Public JSON API for Flights / Trains / Cars / Passes.
 *   GET  mobility/config                     airports, flight partner, car & pass cities
 *   GET  mobility/cars?pickup&dropoff&from&to&chauffeur   cars with a priced quote
 *   GET  mobility/trains?from&to&date
 *   GET  mobility/passes?city
 *   POST mobility/requests                   book (priced server-side); firm prices return a Finivex pay_url
 *   GET  mobility/requests/{ref}?phone=      track a booking
 *   POST mobility/requests/{ref}/pay         new pay link for an unpaid booking (phone checked)
 */
class Mobility extends BaseController
{
    use ResponseTrait;

    protected Lib $lib;

    public function __construct()
    {
        $this->lib = new Lib();
    }

    private function ok($data, array $extra = [])
    {
        return $this->response->setJSON(['status' => 'success', 'response' => 200, 'data' => $data] + $extra);
    }

    private function fail422(string $message, array $errors = [])
    {
        return $this->response->setStatusCode(422)->setJSON(['status' => 'failed', 'response' => 422, 'message' => $message, 'errors' => (object) $errors]);
    }

    private function intVar(string $k): ?int
    {
        $v = $this->request->getGet($k);
        return is_numeric($v) ? (int) $v : null;
    }

    private function ts(?string $v): ?int
    {
        if (!$v) return null;
        $t = strtotime($v);
        return $t ?: null;
    }

    public function config()
    {
        $db = \Config\Database::connect();
        $airports = $db->table('locations')->select('id, name, iata')->where('iata IS NOT NULL')->where('deleted_at', null)
            ->orderBy('name')->get()->getResultArray();
        $partner = $db->table('mobility_partners')->where('kind', 'flights')->where('status', 1)->where('deleted_at', null)
            ->orderBy('is_default', 'DESC')->get()->getRow();

        $carCities = [];
        foreach ($this->lib->cars() as $c) {
            foreach (array_filter(explode(',', (string) $c->locations)) as $l) $carCities[(int) $l] = true;
        }
        $passCities = array_unique(array_map(fn ($p) => (int) $p->location_id, $this->lib->passes()));
        $trainCities = [];
        foreach ($this->lib->trains() as $t) {
            $trainCities[(int) $t->from_location_id] = true;
            $trainCities[(int) $t->to_location_id] = true;
        }

        $this->response->setHeader('Cache-Control', 'public, max-age=300');
        return $this->ok([
            'airports' => array_map(fn ($a) => ['id' => (int) $a['id'], 'name' => $a['name'], 'iata' => $a['iata']], $airports),
            'flights_partner' => $partner ? ['name' => $partner->name] : null,
            'car_locations' => array_keys($carCities),
            'train_locations' => array_keys($trainCities),
            'pass_locations' => array_values($passCities),
            // cars, trains and passes are paid at booking when online payment (Finivex) is set up
            'pay_online' => ($pg = new \Modules\Paymethod\Controllers\Api\Paymentgateway())->onlineAvailable(),
            'pay_fee_pct' => $pg->paymentFeePct(),
            'pass_fee' => AppSettings::passMarkupPerson(), 'car_fee_day' => AppSettings::carMarkupDay(), 'payout_cover_pct' => AppSettings::payoutCoverPct(),
            'hold_minutes' => AppSettings::holdMinutes(),
            'ga_id' => preg_match('/^G-[A-Z0-9]{4,15}$/', AppSettings::get('ga_measurement_id')) ? AppSettings::get('ga_measurement_id') : null,
        ]);
    }

    public function cars()
    {
        $pickup = $this->intVar('pickup');
        $dropoff = $this->intVar('dropoff') ?: $pickup;
        $from = $this->ts($this->request->getGet('from')) ?: strtotime('tomorrow 10:00');
        $to = $this->ts($this->request->getGet('to')) ?: $from + 3 * 86400;
        if ($to <= $from) return $this->fail422('Drop-off must be after pick-up');
        $chauffeur = filter_var($this->request->getGet('chauffeur'), FILTER_VALIDATE_BOOLEAN);

        $bk = new Bookings();
        $bk->expireHolds();
        $out = [];
        foreach ($this->lib->cars($pickup) as $c) {
            $left = max(0, (int) $c->units - $bk->carUnitsTaken((int) $c->id, $from, $to));
            $out[] = $this->lib->carOut($c) + ['quote' => $this->lib->carQuote($c, (int) $pickup, (int) $dropoff, $from, $to, $chauffeur), 'available' => $left > 0, 'units_left' => $left];
        }
        usort($out, fn ($a, $b) => $b['available'] <=> $a['available']);
        return $this->ok($out, ['search' => [
            'pickup' => $pickup, 'pickup_name' => $this->lib->name($pickup), 'dropoff' => $dropoff, 'dropoff_name' => $this->lib->name($dropoff),
            'from' => date(DATE_ATOM, $from), 'to' => date(DATE_ATOM, $to), 'days' => Lib::rentalDays($from, $to), 'chauffeur' => $chauffeur,
        ]]);
    }

    public function trains()
    {
        $date = $this->request->getGet('date');
        $date = $date && strtotime($date) ? date('Y-m-d', strtotime($date)) : null;
        $rows = $this->lib->trains($this->intVar('from'), $this->intVar('to'), $date);
        $out = array_map(fn ($t) => $this->lib->trainOut($t, $date), $rows);

        // nothing that day: tell the client which days this route does run
        $runs = [];
        if (!$out && $this->intVar('from') && $this->intVar('to')) {
            foreach ($this->lib->trains($this->intVar('from'), $this->intVar('to')) as $t) {
                $runs = array_merge($runs, array_map('intval', explode(',', $t->days)));
            }
        }
        return $this->ok($out, ['runs_on' => array_values(array_unique($runs))]);
    }

    /** GET mobility/city-routes?city= : kombi routes sold as route passes. */
    public function cityRoutes()
    {
        return $this->ok($this->lib->cityRoutes($this->intVar('city')));
    }

    /**
     * Place search near a city for the passes From / To fields (OpenStreetMap: Photon, falling back to
     * Nominatim). Proxied so customers' networks only talk to us, and cached for a week.
     */
    public function places()
    {
        $q = trim(preg_replace('/\s+/', ' ', (string) $this->request->getGet('q')));
        $lat = (float) $this->request->getGet('lat');
        $lon = (float) $this->request->getGet('lon');
        if (mb_strlen($q) < 3 || mb_strlen($q) > 60 || $lat < -35 || $lat > 5 || $lon < 10 || $lon > 41) return $this->ok([]);
        $lat = round($lat, 2);
        $lon = round($lon, 2);
        $key = 'osm_places_' . md5(mb_strtolower($q) . "|$lat|$lon");
        $cache = cache();
        if (($hit = $cache->get($key)) !== null) return $this->ok($hit);

        $r = 0.35;
        $http = \Config\Services::curlrequest(['timeout' => 5, 'connect_timeout' => 3, 'http_errors' => false]);
        $ua = ['User-Agent' => 'Bus263/1.0 (+https://bus.co.zw)', 'Accept-Language' => 'en'];
        $skip = ['country', 'state', 'region', 'province', 'county'];
        $out = [];
        $add = function (string $name, string $where, string $kind) use (&$out) {
            $k = mb_strtolower("$name|$where");
            if ($name === '' || isset($out[$k])) return;
            $out[$k] = ['name' => $name, 'where' => $where, 'kind' => str_replace('_', ' ', $kind)];
        };
        $ok = false;
        try {
            $res = $http->get('https://photon.komoot.io/api/', ['headers' => $ua, 'query' => [
                'q' => $q, 'limit' => 10, 'lang' => 'en', 'lat' => $lat, 'lon' => $lon,
                'bbox' => implode(',', [$lon - $r, $lat - $r, $lon + $r, $lat + $r]),
            ]]);
            if ($res->getStatusCode() === 200) {
                $ok = true;
                foreach (json_decode($res->getBody(), true)['features'] ?? [] as $f) {
                    $p = $f['properties'] ?? [];
                    if (empty($p['name']) || in_array($p['type'] ?? '', $skip, true) || in_array($p['osm_value'] ?? '', $skip, true)) continue;
                    $where = implode(', ', array_filter([$p['district'] ?? $p['locality'] ?? null, ($p['city'] ?? '') !== $p['name'] ? ($p['city'] ?? null) : null]));
                    $add($p['name'], $where, $p['osm_value'] ?? '');
                }
            }
        } catch (\Throwable $e) {
        }
        if (!$ok) {
            try {
                $res = $http->get('https://nominatim.openstreetmap.org/search', ['headers' => $ua, 'query' => [
                    'q' => $q, 'format' => 'jsonv2', 'addressdetails' => 1, 'limit' => 8, 'bounded' => 1,
                    'viewbox' => implode(',', [$lon - $r, $lat + $r, $lon + $r, $lat - $r]),
                ]]);
                if ($res->getStatusCode() === 200) {
                    $ok = true;
                    foreach (json_decode($res->getBody(), true) ?: [] as $f) {
                        if (in_array($f['addresstype'] ?? '', $skip, true)) continue;
                        $a = $f['address'] ?? [];
                        $where = implode(', ', array_filter([$a['suburb'] ?? $a['neighbourhood'] ?? null, $a['city'] ?? $a['town'] ?? null]));
                        $add((string) ($f['name'] ?: strtok((string) $f['display_name'], ',')), $where, $f['type'] ?? '');
                    }
                }
            } catch (\Throwable $e) {
            }
        }
        $out = array_slice(array_values($out), 0, 6);
        if ($ok) $cache->save($key, $out, 7 * DAY);
        return $this->ok($out);
    }

    public function passes()
    {
        return $this->ok($this->lib->passesOut($this->intVar('city')));
    }

    // ------------------------------------------------------------ route requests

    /** GET mobility/routes?city= : open route requests with demand and operators' bids. */
    public function routes()
    {
        return $this->ok($this->lib->routes($this->intVar('city')));
    }

    private function throttled(string $bucket, int $n)
    {
        if (!service('throttler')->check($bucket . md5((string) $this->request->getIPAddress()), $n, MINUTE)) {
            return $this->response->setStatusCode(429)->setJSON(['status' => 'failed', 'response' => 429, 'message' => 'Too many requests. Please wait a minute.']);
        }
        return null;
    }

    /** Name + phone of the person backing a route (the phone stops double votes). */
    private function voter(array $in, array &$errors): array
    {
        $name = trim((string) ($in['name'] ?? ''));
        $phone = preg_replace('/[^\d+]/', '', (string) ($in['phone'] ?? ''));
        if (mb_strlen($name) < 2 || mb_strlen($name) > 80) $errors['name'] = 'Enter your name';
        if (!preg_match('/^\+?\d{9,15}$/', $phone)) $errors['phone'] = 'Enter a valid phone number';
        return [$name, $phone, mb_substr(trim((string) ($in['pickup_area'] ?? '')), 0, 120)];
    }

    private function addVote(int $routeId, string $name, string $phone, string $area, bool $requester, ?string $depart = null, ?string $return = null): bool
    {
        $db = \Config\Database::connect();
        $tail = substr(preg_replace('/\D/', '', $phone), -9);
        foreach ($db->table('route_votes')->select('phone')->where('route_request_id', $routeId)->get()->getResult() as $v) {
            if (substr(preg_replace('/\D/', '', $v->phone), -9) === $tail) return false; // already counted
        }
        $db->table('route_votes')->insert([
            'route_request_id' => $routeId, 'name' => $name, 'phone' => $phone, 'pickup_area' => $area,
            'depart_time' => $depart, 'return_time' => $return,
            'is_requester' => $requester ? 1 : 0, 'ip' => (string) $this->request->getIPAddress(), 'created_at' => date('Y-m-d H:i:s'),
        ]);
        $db->table('route_requests')->where('id', $routeId)->update(['updated_at' => date('Y-m-d H:i:s')]);
        return true;
    }

    /**
     * POST mobility/routes {city, from, to, depart_time, return_time, weekdays[], name, phone, pickup_area}
     * Lists a route nobody runs yet. If the same route is already requested in that city, the person is added to it instead.
     */
    public function createRoute()
    {
        $in = $this->request->getJSON(true) ?: $this->request->getPost();
        $in = is_array($in) ? $in : [];
        if (!empty($in['website'])) return $this->ok(['id' => 0]);
        if ($t = $this->throttled('route_', 5)) return $t;

        $errors = [];
        $city = (int) ($in['city'] ?? 0);
        $from = mb_substr(trim((string) ($in['from'] ?? '')), 0, 80);
        $to = mb_substr(trim((string) ($in['to'] ?? '')), 0, 80);
        if (!$this->lib->name($city)) $errors['city'] = 'Choose your city';
        if (mb_strlen($from) < 2) $errors['from'] = 'Where should the driver pick you up? (suburb or area)';
        if (mb_strlen($to) < 2) $errors['to'] = 'Where are you going? (e.g. Town CBD)';
        if ($from && $to && Lib::placeKey($from) === Lib::placeKey($to)) $errors['to'] = 'Pick-up and drop-off must be different places';
        $depart = Lib::cleanTime($in['depart_time'] ?? '');
        if (!$depart) $errors['depart_time'] = 'Choose a pick-up time';
        $return = Lib::cleanTime($in['return_time'] ?? '');
        [$name, $phone, $area] = $this->voter($in, $errors);
        if ($errors) return $this->fail422('Please check the highlighted fields', $errors);

        $db = \Config\Database::connect();
        $key = Lib::routeKey($city, $from, $to);
        // same places and a pick-up time within 45 minutes is the same route; 06:00 and 07:30 are two different runs
        $existing = null;
        foreach ($db->table('route_requests')->where('route_key', $key)->where('status', 'open')->where('deleted_at', null)->get()->getResult() as $r) {
            $gap = abs(Lib::minutes($r->depart_time) - Lib::minutes($depart));
            if ($gap <= 45 && (!$existing || $gap < abs(Lib::minutes($existing->depart_time) - Lib::minutes($depart)))) $existing = $r;
        }
        if ($existing) {
            $added = $this->addVote((int) $existing->id, $name, $phone, $area, false, $depart, $return);
            return $this->ok(['route' => $this->lib->routes(null, (int) $existing->id)[0] ?? null, 'merged' => true, 'added' => $added]);
        }
        $now = date('Y-m-d H:i:s');
        $db->table('route_requests')->insert([
            'location_id' => $city, 'from_place' => $from, 'to_place' => $to, 'route_key' => $key,
            'depart_time' => $depart, 'return_time' => $return, 'weekdays' => Lib::cleanWeekdays($in['weekdays'] ?? ''),
            'status' => 'open', 'created_at' => $now, 'updated_at' => $now,
        ]);
        $id = (int) $db->insertID();
        $this->addVote($id, $name, $phone, $area, true, $depart, $return);
        return $this->response->setStatusCode(201)->setJSON(['status' => 'success', 'response' => 201, 'data' => ['route' => $this->lib->routes(null, $id)[0] ?? null, 'merged' => false, 'added' => true]]);
    }

    /** POST mobility/routes/{id}/want {name, phone, pickup_area}: "I want this route too". */
    public function wantRoute($id = null)
    {
        $in = $this->request->getJSON(true) ?: $this->request->getPost();
        $in = is_array($in) ? $in : [];
        if (!empty($in['website'])) return $this->ok(['added' => true]);
        if ($t = $this->throttled('want_', 10)) return $t;
        $route = \Config\Database::connect()->table('route_requests')->where('id', (int) $id)->where('status', 'open')->where('deleted_at', null)->get()->getRow();
        if (!$route) return $this->response->setStatusCode(404)->setJSON(['status' => 'failed', 'response' => 404, 'message' => 'That route request is closed']);
        $errors = [];
        [$name, $phone, $area] = $this->voter($in, $errors);
        if ($errors) return $this->fail422('Please check the highlighted fields', $errors);
        $depart = Lib::cleanTime($in['depart_time'] ?? '') ?: $route->depart_time;
        $return = Lib::cleanTime($in['return_time'] ?? '') ?: $route->return_time;
        if (abs(Lib::minutes($depart) - Lib::minutes($route->depart_time)) > 90) {
            return $this->fail422('That is far from this route\'s pick-up time. Request your own route for that time.', ['depart_time' => 'More than 90 minutes from ' . $route->depart_time]);
        }
        $added = $this->addVote((int) $route->id, $name, $phone, $area, false, $depart, $return);
        return $this->ok(['route' => $this->lib->routes(null, (int) $route->id)[0] ?? null, 'added' => $added]);
    }

    /** Uploaded files live under backend/public/image/…; bundled ones are site paths like /operators/x.png. */
    private function media(?string $path): ?string
    {
        if (!$path) return null;
        if (preg_match('#^(https?:)?//#', $path) || $path[0] === '/') return $path;
        return rtrim(base_url(), '/') . '/public/' . ltrim($path, '/');
    }

    /** Bus company brands: name, words that identify it in a trip's company name, logo. */
    public function operators()
    {
        $rows = \Config\Database::connect()->table('bus_operators')->where('status', 1)->where('deleted_at', null)->orderBy('sort')->orderBy('name')->get()->getResult();
        return $this->ok(array_map(fn ($o) => [
            'name' => $o->name,
            'match' => array_values(array_filter(array_map('trim', explode(',', strtolower((string) $o->match_terms))))),
            'logo' => $this->media($o->logo), 'dark' => (bool) $o->dark, 'url' => $o->website,
        ], $rows));
    }

    /** Home page background photos with their credits. */
    public function hero()
    {
        $rows = \Config\Database::connect()->table('hero_slides')->where('status', 1)->where('deleted_at', null)->orderBy('sort')->orderBy('id')->get()->getResult();
        return $this->ok(array_map(fn ($h) => [
            'id' => (int) $h->id, 'image' => $this->media($h->image), 'place' => $h->place,
            'artist' => $h->artist, 'license' => $h->license, 'source' => $h->source_url,
        ], $rows));
    }

    public function createRequest()
    {
        $in = $this->request->getJSON(true) ?: $this->request->getPost();
        $in = is_array($in) ? $in : [];

        // bots fill hidden fields; humans don't
        if (!empty($in['website'])) return $this->ok(['ref' => 'OK']);

        $throttler = service('throttler');
        if (!$throttler->check('mob_' . md5((string) $this->request->getIPAddress()), 6, MINUTE)) {
            return $this->response->setStatusCode(429)->setJSON(['status' => 'failed', 'response' => 429, 'message' => 'Too many requests. Please wait a minute.']);
        }

        $kind = (string) ($in['kind'] ?? '');
        $name = trim((string) ($in['name'] ?? ''));
        $phone = preg_replace('/[^\d+]/', '', (string) ($in['phone'] ?? ''));
        $email = trim((string) ($in['email'] ?? ''));
        $errors = [];
        if (!in_array($kind, Lib::KINDS, true)) $errors['kind'] = 'Unknown request type';
        if (mb_strlen($name) < 2 || mb_strlen($name) > 80) $errors['name'] = 'Enter your full name';
        if (!preg_match('/^\+?\d{9,15}$/', $phone)) $errors['phone'] = 'Enter a valid phone number';
        if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) $errors['email'] = 'Enter a valid email or leave it empty';
        if ($errors) return $this->fail422('Please check the highlighted fields', $errors);

        $bk = new Bookings();
        $bk->expireHolds();
        $d = is_array($in['details'] ?? null) ? $in['details'] : [];
        [$details, $summary, $estimate, $err] = $this->priceRequest($kind, $d);
        if ($err) return $this->fail422($err);

        // Firm price and online payments on: hold the car/seat and pay now. Otherwise we price it and send a pay link.
        $pg = new \Modules\Paymethod\Controllers\Api\Paymentgateway();
        $instant = $kind !== 'flight' && $estimate > 0 && empty($details['on_request']) && $pg->onlineAvailable();
        $ref = $this->lib->newRef($kind);
        $db = \Config\Database::connect();
        $db->table('mobility_requests')->insert([
            'ref' => $ref, 'kind' => $kind, 'status' => $instant ? 'pending' : 'new', 'payment_status' => 'unpaid',
            'hold_until' => $instant ? date('Y-m-d H:i:s', time() + 60 * AppSettings::holdMinutes()) : null,
            'customer_name' => $name, 'phone' => $phone, 'email' => $email,
            'summary' => mb_substr($summary, 0, 255), 'details' => json_encode($details), 'estimate' => $estimate, 'currency' => 'USD',
            'ip' => (string) $this->request->getIPAddress(), 'user_agent' => mb_substr((string) $this->request->getUserAgent(), 0, 255),
            'created_at' => date('Y-m-d H:i:s'),
        ]);
        $row = $bk->find($ref);
        $row->provider_id = $bk->providerFor($row);
        if ($row->provider_id) $db->table('mobility_requests')->where('id', $row->id)->update(['provider_id' => $row->provider_id]);

        $payUrl = null; $payError = null;
        if ($instant) {
            [$payUrl, $payError] = $bk->checkout($row, $this->callbackUrl($in['callback_url'] ?? null, $ref));
        } else {
            \Modules\Mobility\Libraries\Notify::admin("New request $ref needs a price", "$ref from $name ($phone): $summary", [], $ref,
                rtrim(base_url(), '/') . '/modules/backend/mobility/requests/' . $row->id);
        }

        return $this->response->setStatusCode(201)->setJSON(['status' => 'success', 'response' => 201, 'data' => [
            'ref' => $ref, 'kind' => $kind, 'summary' => $summary, 'estimate' => $estimate, 'status' => $row->status,
            'pay_url' => $payUrl, 'pay_error' => $payError, 'hold_until' => $row->hold_until,
        ]]);
    }

    /**
     * Bus + Car: hold a car that is paid together with bus booking $busRef (one Finivex payment).
     * Returns [ref, amount, summary, error]. Price-on-request cars cannot be bundled.
     */
    public function holdBundledCar(array $d, string $name, string $phone, string $email, string $busRef, string $ip = '', string $ua = ''): array
    {
        return $this->holdBundled('car', $d, $name, $phone, $email, $busRef, $ip, $ua);
    }

    /** Extras chosen after the seat (car, airport transfer, day or route pass), held and paid with the bus booking. */
    public const BUNDLE_KINDS = ['car', 'pass'];

    public function holdBundled(string $kind, array $d, string $name, string $phone, string $email, string $busRef, string $ip = '', string $ua = ''): array
    {
        if (!in_array($kind, self::BUNDLE_KINDS, true)) return [null, 0, '', 'This extra cannot be added to a bus booking'];
        $bk = new Bookings();
        $bk->expireHolds();
        [$details, $summary, $estimate, $err] = $this->priceRequest($kind, $d);
        if ($err) return [null, 0, '', $err];
        if (!empty($details['on_request']) || $estimate <= 0) return [null, 0, '', 'This is priced on request, so it cannot be paid with the bus.'];
        $details['bundle'] = $busRef;
        $ref = $this->lib->newRef($kind);
        $db = \Config\Database::connect();
        $db->table('mobility_requests')->insert([
            'ref' => $ref, 'kind' => $kind, 'status' => 'pending', 'payment_status' => 'unpaid',
            'hold_until' => date('Y-m-d H:i:s', time() + 60 * max(30, AppSettings::holdMinutes())),
            'customer_name' => mb_substr($name, 0, 80) ?: 'Bus263 traveller', 'phone' => preg_replace('/[^\d+]/', '', $phone), 'email' => $email,
            'summary' => mb_substr($summary, 0, 255), 'details' => json_encode($details), 'estimate' => $estimate, 'currency' => 'USD',
            'admin_note' => "Added to bus booking $busRef (paid together)", 'ip' => $ip, 'user_agent' => mb_substr($ua, 0, 255), 'created_at' => date('Y-m-d H:i:s'),
        ]);
        $row = $bk->find($ref);
        $pid = $bk->providerFor($row);
        if ($pid) $db->table('mobility_requests')->where('id', $row->id)->update(['provider_id' => $pid]);
        return [$ref, round((float) $estimate, 2), $summary, null];
    }

    /** POST quote {kind: car|pass, details}: the exact price an extra will cost with a bus booking. */
    public function quote()
    {
        if (!service('throttler')->check('quote_' . md5((string) $this->request->getIPAddress()), 60, MINUTE)) {
            return $this->response->setStatusCode(429)->setJSON(['status' => 'failed', 'response' => 429, 'message' => 'Too many requests. Please wait a minute.']);
        }
        $in = $this->request->getJSON(true) ?: $this->request->getPost();
        $kind = (string) ($in['kind'] ?? '');
        if (!in_array($kind, self::BUNDLE_KINDS, true)) return $this->fail422('Unknown extra');
        $d = is_array($in['details'] ?? null) ? $in['details'] : [];
        [$details, $summary, $estimate, $err] = $this->priceRequest($kind, $d);
        if ($err) return $this->fail422($err);
        if (!empty($details['on_request']) || $estimate <= 0) return $this->fail422('This is priced on request, so it cannot be paid with the bus.');
        return $this->ok(['kind' => $kind, 'summary' => $summary, 'amount' => round((float) $estimate, 2), 'deposit' => (float) ($details['deposit'] ?? 0)]);
    }

    /** Where Finivex sends the customer back: our tracking page for this booking. */
    private function callbackUrl(?string $wanted, string $ref): string
    {
        $host = strtolower((string) parse_url((string) $wanted, PHP_URL_HOST));
        $base = in_array($host, ['localhost', '127.0.0.1', 'bus.co.zw', 'www.bus.co.zw', 'bus263.com', 'www.bus263.com'], true)
            ? preg_replace('#^(https?://[^/]+).*$#', '$1', (string) $wanted) : AppSettings::siteUrl();
        return $base . '/confirmation?ref=' . rawurlencode($ref);
    }

    /** POST requests/{ref}/pay {phone, callback_url}: a fresh Finivex link for an unpaid booking. */
    public function payRequest($ref = null)
    {
        $in = $this->request->getJSON(true) ?: $this->request->getPost();
        $in = is_array($in) ? $in : [];
        $bk = new Bookings();
        $bk->expireHolds();
        $row = $bk->find((string) $ref);
        $phone = preg_replace('/\D/', '', (string) ($in['phone'] ?? ''));
        if (!$row || !$phone || substr(preg_replace('/\D/', '', $row->phone), -9) !== substr($phone, -9)) {
            return $this->response->setStatusCode(404)->setJSON(['status' => 'failed', 'response' => 404, 'message' => 'No booking found with that reference and phone']);
        }
        if (!service('throttler')->check('pay_' . md5((string) $this->request->getIPAddress()), 10, MINUTE)) {
            return $this->response->setStatusCode(429)->setJSON(['status' => 'failed', 'response' => 429, 'message' => 'Too many tries. Please wait a minute.']);
        }
        [$url, $err] = $bk->checkout($row, $this->callbackUrl($in['callback_url'] ?? null, $row->ref));
        return $url ? $this->ok(['pay_url' => $url]) : $this->fail422($err);
    }

    /** Re-price from the catalogue; never trust a client price. */
    private function priceRequest(string $kind, array $d): array
    {
        $db = \Config\Database::connect();
        switch ($kind) {
            case 'car':
                $car = $db->table('mobility_cars')->where('id', (int) ($d['car_id'] ?? 0))->where('status', 1)->where('deleted_at', null)->get()->getRow();
                $from = $this->ts($d['from'] ?? null); $to = $this->ts($d['to'] ?? null);
                $pick = (int) ($d['pickup'] ?? 0); $drop = (int) ($d['dropoff'] ?? 0) ?: $pick;
                if (!$car || !$from || !$to || $to <= $from || !$this->lib->name($pick) || !$this->lib->name($drop)) return [[], '', 0, 'Choose a car, pick-up and drop-off'];
                if ($from < time() - 3600) return [[], '', 0, 'Pick-up must be in the future'];
                if ((int) $car->units - (new Bookings())->carUnitsTaken((int) $car->id, $from, $to) <= 0) {
                    return [[], '', 0, 'This car is already booked for those dates. Please choose other dates or another car.'];
                }
                $q = $this->lib->carQuote($car, $pick, $drop, $from, $to, !empty($d['chauffeur']));
                $details = ['car_id' => (int) $car->id, 'car' => $car->name, 'category' => $car->category, 'pickup' => $pick, 'pickup_name' => $this->lib->name($pick),
                    'dropoff' => $drop, 'dropoff_name' => $this->lib->name($drop), 'from' => date('Y-m-d H:i', $from), 'to' => date('Y-m-d H:i', $to),
                    'chauffeur' => $q['chauffeur'], 'days' => $q['days'], 'lines' => $q['lines'], 'deposit' => $q['deposit'],
                    'on_request' => (bool) array_filter($q['lines'], fn ($l) => !empty($l['on_request'])), 'company' => $car->company, 'markup' => $q['markup']];
                $summary = sprintf('%s%s · %s %s → %s %s', $car->category, $q['chauffeur'] ? ' with chauffeur' : '', explode(',', $details['pickup_name'])[0], date('j M H:i', $from), explode(',', $details['dropoff_name'])[0], date('j M H:i', $to));
                return [$details, $summary, $q['total'], null];

            case 'train':
                $t = $db->table('mobility_trains')->where('id', (int) ($d['train_id'] ?? 0))->where('status', 1)->where('deleted_at', null)->get()->getRow();
                $date = $this->ts($d['date'] ?? null); $class = (string) ($d['class'] ?? ''); $pax = max(1, min(9, (int) ($d['passengers'] ?? 1)));
                $fares = $t ? (json_decode($t->fares, true) ?: []) : [];
                if (!$t || !$date || !isset($fares[$class])) return [[], '', 0, 'Choose a train, date and class'];
                if (!in_array(date('N', $date), explode(',', $t->days), true)) return [[], '', 0, 'This train does not run on that day'];
                $details = ['train_id' => (int) $t->id, 'service' => $t->service_name, 'operator' => $t->operator, 'date' => date('Y-m-d', $date),
                    'departs' => $t->departs, 'class' => $class, 'passengers' => $pax, 'fare' => (float) $fares[$class]];
                return [$details, sprintf('%s · %s · %s %s · %d × %s', $t->operator, $t->service_name, date('j M', $date), $t->departs, $pax, $class), $pax * (float) $fares[$class], null];

            case 'pass':
                if (!empty($d['routes'])) return $this->priceRoutePass($d);
                $p = null;
                foreach ($this->lib->passes() as $x) if ((int) $x->id === (int) ($d['pass_id'] ?? 0)) $p = $x;
                $start = $this->ts($d['start'] ?? null);
                if (!$p || !$start) return [[], '', 0, 'Choose a pass and start date'];
                if ($start < strtotime('today')) return [[], '', 0, 'The start date has passed'];
                $line = mb_substr(trim((string) ($d['line'] ?? '')), 0, 120);
                if ($p->period === 'Commute') return $this->priceCommute($p, $d, $start, $line);
                if ($p->scope === 'One line' && $line === '') return [[], '', 0, 'Tell us which line or route'];
                if ($p->period === 'Transfer' && $line === '') return [[], '', 0, "Tell us your pick-up time and place, and where you're going"];
                $details = ['pass_id' => (int) $p->id, 'pass' => $p->name, 'city' => $this->lib->name($p->location_id), 'period' => $p->period,
                    'scope' => $p->scope, 'line' => $line, 'start' => date('Y-m-d', $start)];
                $when = $p->period === 'Transfer' ? 'on' : 'from';
                $pax = max(1, min(60, (int) ($d['pax'] ?? 1)));
                $price = (float) $p->price;
                if ($p->period === 'Daily') {
                    $endTs = $this->ts($d['end'] ?? null) ?: $start;
                    if ($endTs < $start) return [[], '', 0, 'The last day must be on or after the first day'];
                    $days = (int) round(($endTs - $start) / 86400) + 1;
                    if ($days > 60) return [[], '', 0, 'Daily passes cover up to 60 days. Choose a monthly pass instead.'];
                    $details['end'] = date('Y-m-d', $endTs);
                    $details['days'] = $days;
                    $price = round($days * (float) $p->price, 2);
                    $when = 'from';
                    $line = $line . ($line ? ' · ' : '') . $days . ' day' . ($days > 1 ? 's' : '') . ' to ' . date('j M', $endTs);
                }
                if ($p->period === 'Transfer') {
                    $details['pax'] = $pax;
                    $price = \Modules\Mobility\Libraries\Mobility::tierPrice($p, $pax);
                }
                $details['markup'] = round(\Modules\Mobility\Libraries\AppSettings::passMarkupPerson() * ($p->period === 'Transfer' ? $pax : 1) + $price * \Modules\Mobility\Libraries\AppSettings::payoutCoverPct() / 100, 2);
                $price = round($price + $details['markup'], 2);
                $who = $p->period === 'Transfer' ? sprintf(' · %d %s', $pax, $pax === 1 ? 'person' : 'people') : '';
                return [$details, sprintf('%s%s%s · %s %s', $p->name, $who, $line ? " ($line)" : '', $when, date('j M Y', $start)), $price, null];

            case 'flight':
                $from = (int) ($d['from'] ?? 0); $to = (int) ($d['to'] ?? 0); $date = $this->ts($d['depart'] ?? null);
                if (!$this->lib->name($from) || !$this->lib->name($to) || !$date) return [[], '', 0, 'Choose where and when you fly'];
                $ret = $this->ts($d['return'] ?? null); $pax = max(1, min(9, (int) ($d['adults'] ?? 1)));
                $details = ['from' => $from, 'from_name' => $this->lib->name($from), 'to' => $to, 'to_name' => $this->lib->name($to),
                    'depart' => date('Y-m-d', $date), 'return' => $ret ? date('Y-m-d', $ret) : null, 'adults' => $pax];
                return [$details, sprintf('Flight %s → %s · %s%s · %d adult%s', explode(',', $details['from_name'])[0], explode(',', $details['to_name'])[0], date('j M', $date), $ret ? ' – ' . date('j M', $ret) : '', $pax, $pax > 1 ? 's' : ''), 0, null];
        }
        return [[], '', 0, 'Unknown request type'];
    }

    /** Route pass: one or two kombi routes for a day, week or month (weekends free on week/month). */
    private function priceRoutePass(array $d): array
    {
        $ids = array_slice(array_values(array_unique(array_map('intval', (array) $d['routes']))), 0, 2);
        $rows = $ids ? \Config\Database::connect()->table('mobility_city_routes')->whereIn('id', $ids)->where('status', 1)->where('deleted_at', null)->get()->getResult() : [];
        $period = in_array($d['period'] ?? '', ['day', 'week', 'month'], true) ? $d['period'] : 'week';
        $start = $this->ts($d['start'] ?? null);
        if (!$rows || count($rows) !== count($ids)) return [[], '', 0, 'Choose your route'];
        if (count(array_unique(array_column($rows, 'location_id'))) > 1) return [[], '', 0, 'Both routes must be in the same city'];
        if (!$start || $start < strtotime('today')) return [[], '', 0, 'Choose a start date from today'];
        [$operator, $markup, $total] = \Modules\Mobility\Libraries\Mobility::routePassPrice(array_map(fn ($r) => (float) $r->fare, $rows), $period);
        $end = $period === 'day' ? $start : ($period === 'week' ? strtotime('+6 days', $start) : strtotime('+1 month -1 day', $start));
        $names = array_map(fn ($r) => "{$r->from_place} ⇄ {$r->to_place}", $rows);
        $label = \Modules\Mobility\Libraries\Mobility::ROUTE_PASS_LABEL[$period];
        $details = ['route_pass' => true, 'routes' => $ids, 'route_names' => $names, 'city' => $this->lib->name((int) $rows[0]->location_id), 'period' => ucfirst($period),
            'scope' => count($rows) > 1 ? 'Combo' : 'Route', 'line' => implode(' + ', $names), 'start' => date('Y-m-d', $start), 'end' => date('Y-m-d', $end),
            'weekends_free' => $period !== 'day', 'markup' => $markup];
        $summary = sprintf('%s · %s · %s%s', $label, implode(' + ', $names), date('j M', $start), $period === 'day' ? '' : ' – ' . date('j M Y', $end));
        return [$details, $summary, $total, null];
    }

    /** Commute pass: a week or a month on one operator's route, picked up at home. */
    private function priceCommute(object $p, array $d, int $start, string $pickup): array
    {
        $plan = ($d['plan'] ?? 'week') === 'month' ? 'month' : 'week';
        if ($plan === 'month' && (float) $p->price_month <= 0) return [[], '', 0, 'This pass is sold by the week only'];
        if ($pickup === '') return [[], '', 0, 'Tell the driver where to pick you up (street and suburb)'];
        $left = (int) $p->seats - ($this->lib->seatsTaken([(int) $p->id])[(int) $p->id] ?? 0);
        if ($left <= 0) return [[], '', 0, 'This pass is full. Back the route request and we will tell you when seats open.'];
        $end = $plan === 'month' ? strtotime('+1 month -1 day', $start) : strtotime('+6 days', $start);
        $price = $plan === 'month' ? (float) $p->price_month : (float) $p->price;
        $details = ['pass_id' => (int) $p->id, 'pass' => $p->name, 'city' => $this->lib->name($p->location_id), 'period' => 'Commute',
            'scope' => $p->scope, 'operator_id' => (int) $p->operator_id, 'operator' => $p->operator_name ?? '',
            'route' => "{$p->from_place} → {$p->to_place}", 'depart_time' => $p->depart_time, 'return_time' => $p->return_time,
            'plan' => $plan, 'pickup' => $pickup, 'line' => $pickup, 'start' => date('Y-m-d', $start), 'end' => date('Y-m-d', $end)];
        $details['markup'] = round(\Modules\Mobility\Libraries\AppSettings::passMarkupPerson() + $price * \Modules\Mobility\Libraries\AppSettings::payoutCoverPct() / 100, 2);
        $price = round($price + $details['markup'], 2);
        $summary = sprintf('Commute pass %s → %s · %s · 1 %s from %s · pick-up %s (%s)', $p->from_place, $p->to_place, $p->operator_name ?? '', $plan, date('j M Y', $start), $p->depart_time, $pickup);
        return [$details, $summary, $price, null];
    }

    /**
     * GET mobility/go/flights?from=HRE&to=VFA&depart=YYYY-MM-DD&return=&adults=1
     * Builds the partner link server-side (affiliate ID never leaves the server config), logs the click
     * with a click id the partner can echo back ({click} token / subid), then 302-redirects.
     */
    public function go($kind = 'flights')
    {
        $db = \Config\Database::connect();
        $p = $db->table('mobility_partners')->where('kind', $kind)->where('status', 1)->where('deleted_at', null)
            ->orderBy('is_default', 'DESC')->get()->getRow();
        $iata = fn ($v) => preg_match('/^[A-Z]{3}$/', strtoupper((string) $v)) ? strtoupper($v) : null;
        $date = fn ($v) => $v && preg_match('/^\d{4}-\d{2}-\d{2}$/', $v) && strtotime($v) ? $v : null;
        $from = $iata($this->request->getGet('from'));
        $to = $iata($this->request->getGet('to'));
        $dep = $date($this->request->getGet('depart'));
        $ret = $date($this->request->getGet('return'));
        $adults = max(1, min(9, (int) $this->request->getGet('adults')));
        if (!$p || !$from || !$to || !$dep) return redirect()->to(rtrim((string) env('app.siteURL', '/'), '/') . '/');

        $click = bin2hex(random_bytes(8));
        $url = strtr($p->url_template, [
            '{from}' => $from, '{to}' => $to, '{depart}' => $dep, '{/return}' => $ret ? "/$ret" : '', '{return}' => $ret ?? '',
            '{adults}' => (string) $adults, '{aid}' => rawurlencode((string) $p->affiliate_id), '{click}' => $click,
            // compact date tokens used by some partners (e.g. DDMM)
            '{depart_ddmm}' => date('dm', strtotime($dep)), '{return_ddmm}' => $ret ? date('dm', strtotime($ret)) : '',
        ]);
        if (!preg_match('#^https://#i', $url)) return $this->fail422('Partner link is not configured');

        $db->table('mobility_clicks')->insert([
            'partner_id' => (int) $p->id, 'kind' => $kind, 'click_id' => $click, 'route' => "$from-$to", 'depart' => $dep, 'return' => $ret,
            'adults' => $adults, 'ip_hash' => sha1((string) $this->request->getIPAddress() . date('Y-m-d')),
            'referer' => mb_substr((string) $this->request->getHeaderLine('Referer'), 0, 255), 'created_at' => date('Y-m-d H:i:s'),
        ]);
        return redirect()->to($url, 302);
    }

    public function showRequest($ref = null)
    {
        $phone = preg_replace('/\D/', '', (string) $this->request->getGet('phone'));
        $row = \Config\Database::connect()->table('mobility_requests')->where('ref', strtoupper((string) $ref))->where('deleted_at', null)->get()->getRow();
        // the phone number acts as the password for tracking
        if (!$row || !$phone || substr(preg_replace('/\D/', '', $row->phone), -9) !== substr($phone, -9)) {
            return $this->response->setStatusCode(404)->setJSON(['status' => 'failed', 'response' => 404, 'message' => 'No request found with that reference and phone']);
        }
        $d = json_decode((string) $row->details, true) ?: [];
        $partner = null;
        if ($row->provider_id && in_array($row->payment_status, ['paid'], true)) {
            $p = \Config\Database::connect()->table('pass_operators')->select('name, contact_name, phone, vehicle, vehicle_reg')->where('id', $row->provider_id)->get()->getRow();
            if ($p) $partner = ['name' => $p->name, 'contact' => $p->contact_name, 'phone' => $p->phone, 'vehicle' => $row->kind === 'car' ? ($d['car'] ?? null) : trim($p->vehicle . ' ' . $p->vehicle_reg)];
        }
        return $this->ok([
            'ref' => $row->ref, 'kind' => $row->kind, 'status' => $row->status, 'summary' => $row->summary,
            'estimate' => (float) $row->estimate, 'quote' => $row->quote !== null ? (float) $row->quote : null,
            'due' => Bookings::due($row), 'payable' => Bookings::payable($row), 'payment_status' => $row->payment_status,
            'paid_amount' => $row->paid_amount !== null ? (float) $row->paid_amount : null, 'paid_at' => $row->paid_at,
            'hold_until' => $row->hold_until, 'cancel_reason' => $row->cancel_reason, 'partner' => $partner,
            'deposit' => $row->kind === 'car' ? (float) ($d['deposit'] ?? 0) : null, 'company' => $d['company'] ?? ($d['operator'] ?? null),
            'pickup' => $row->kind === 'pass' ? ($d['pickup'] ?? null) : null,
            'created_at' => $row->created_at, 'updated_at' => $row->updated_at,
        ]);
    }

    // ------------------------------------------------------------------ e-ticket

    private function pdfResponse(string $bytes, string $name)
    {
        $how = $this->request->getGet('download') ? 'attachment' : 'inline';
        return $this->response->setContentType('application/pdf')->setHeader('Content-Disposition', $how . '; filename="' . $name . '"')
            ->setHeader('Cache-Control', 'private, max-age=300')->setHeader('X-Robots-Tag', 'noindex')->setBody($bytes);
    }

    private static function ref(?string $ref): ?string
    {
        $ref = strtoupper(preg_replace('/\.(pdf|ics|pkpass)$/i', '', (string) $ref));
        return preg_match('/^[A-Z0-9]{6,20}$/', $ref) ? $ref : null;
    }

    /** GET eticket/REF.pdf: the PDF e-ticket (?download=1 to save instead of open). */
    public function eticketPdf($ref = null)
    {
        if ($r = $this->throttled('eticket_pdf_', 30)) return $r;
        $ics = (bool) preg_match('/\.ics$/i', (string) $ref);
        $pkpass = (bool) preg_match('/\.pkpass$/i', (string) $ref);
        $ref = self::ref($ref);
        $d = $ref ? \Modules\Mobility\Libraries\Emails::ticketData($ref) : null;
        if (!$d) return $this->response->setStatusCode(404)->setJSON(['status' => 'failed', 'response' => 404, 'message' => 'No booking with that reference.']);
        if ($pkpass) {
            if (!\Modules\Mobility\Libraries\Wallet::appleReady()) return $this->response->setStatusCode(404)->setJSON(['status' => 'failed', 'response' => 404, 'message' => 'Apple Wallet passes are not available yet.']);
            [$bytes, $name, $mime] = \Modules\Mobility\Libraries\Wallet::applePass($d);
            return $this->response->setContentType($mime)->setHeader('Content-Disposition', 'attachment; filename="' . $name . '"')->setHeader('Cache-Control', 'no-store')->setBody($bytes);
        }
        if ($ics) {
            return $this->response->setContentType('text/calendar')->setHeader('Content-Disposition', 'attachment; filename="Bus263-Trip-' . $ref . '.ics"')
                ->setHeader('X-Robots-Tag', 'noindex')->setBody(\Modules\Mobility\Libraries\Emails::ics($d));
        }
        return $this->pdfResponse(\Modules\Mobility\Libraries\TicketPdf::eticket($d), 'Bus263-E-Ticket-' . $ref . '.pdf');
    }

    /** GET eticket/REF/contacts: who to call about this trip (the coach company, then Bus263). */
    public function eticketContacts($ref = null)
    {
        if ($r = $this->throttled('eticket_pdf_', 30)) return $r;
        $ref = self::ref($ref);
        $d = $ref ? \Modules\Mobility\Libraries\Emails::ticketData($ref) : null;
        if (!$d) return $this->response->setStatusCode(404)->setJSON(['status' => 'failed', 'response' => 404, 'message' => 'No booking with that reference.']);
        $coaches = [];
        foreach ($d['legs'] as $l) {
            if ($l['company'] !== '' && !isset($coaches[$l['company']])) $coaches[$l['company']] = ['name' => $l['company'], 'phone' => $l['company_phone'], 'email' => $l['company_email']];
        }
        $c = \Modules\Mobility\Libraries\Emails::contact();
        $refs = array_values(array_filter(array_map(fn ($l) => $l['oref'] ? ['company' => $l['company'], 'ref' => $l['oref']] : null, $d['legs'])));
        $refs = array_values(array_unique($refs, SORT_REGULAR));
        $gcal = array_values(array_filter(array_map(fn ($l) => \Modules\Mobility\Libraries\Emails::gcal($d, $l) ?: null, $d['legs'])));
        return $this->ok(['status' => $d['status'], 'ref' => $d['ref'], 'mainRef' => $d['mainRef'], 'mainRefLabel' => $d['mainRefLabel'], 'operatorRefs' => $refs, 'gcal' => $gcal, 'wallet' => \Modules\Mobility\Libraries\Wallet::links($d), 'coaches' => array_values($coaches), 'cars' => $d['cars'] ?? [], 'passes' => $d['passes'] ?? [], 'support' => ['phone' => $c['phone'], 'whatsapp' => preg_replace('/\D/', '', $c['phone']), 'email' => $c['email'], 'hours' => $c['hours']]]);
    }

    public function conditionsPdf()
    {
        return $this->pdfResponse(\Modules\Mobility\Libraries\TicketPdf::conditions(), 'Bus263-Conditions-of-Travel.pdf');
    }

    /** POST eticket/REF/send {email}: email the e-ticket with its PDFs. Limited per visitor and per booking. */
    public function sendEticket($ref = null)
    {
        if ($r = $this->throttled('eticket_send_', 3)) return $r;
        $ref = self::ref($ref);
        $in = $this->request->getJSON(true) ?: $this->request->getPost();
        $to = trim((string) ($in['email'] ?? ''));
        if (!filter_var($to, FILTER_VALIDATE_EMAIL)) return $this->fail422('Enter a valid email address.', ['email' => 'Enter a valid email address.']);
        $key = 'eticket_sends_' . md5((string) $ref);
        $n = (int) cache()->get($key);
        if ($n >= 10) return $this->fail422('This e-ticket has been sent many times today. Please try again tomorrow or contact us.');
        $t = $ref ? \Modules\Mobility\Libraries\Emails::busTicket($ref) : null;
        if (!$t) return $this->response->setStatusCode(404)->setJSON(['status' => 'failed', 'response' => 404, 'message' => 'No booking with that reference.']);
        if (!Notify::emailReady()) return $this->fail422('Email is not available right now. Please download the PDF instead.');
        cache()->save($key, $n + 1, DAY);
        $ok = Notify::rawEmail($to, $t['subject'], $t['html'], 'eticket_resend', $ref, $t['attachments'] ?? []);
        return $ok ? $this->ok(['sent' => true, 'email' => $to]) : $this->fail422('We could not send the email. Please try again or download the PDF.');
    }
}
