<?php

namespace Modules\Mobility\Controllers\Api;

use App\Controllers\BaseController;
use Modules\Mobility\Libraries\Mobility as Lib;
use Modules\Mobility\Libraries\AppSettings;
use Modules\Mobility\Libraries\Bookings;
use Modules\Mobility\Libraries\Notify;

/**
 * Partners: drivers, transport companies and car hire companies. They sign up, we verify them,
 * then they list (commute routes, city passes, hire cars), customers book and pay online, and
 * partners see each paid sale, fulfil it and are paid out their share.
 *   POST operators/signup            creates a pending account (admin verifies before anything is published)
 *   POST operators/login             phone + password → token (send it as X-Operator-Token)
 *   POST operators/logout
 *   GET  operators/me                account, own passes with seats, bookings, open route requests in the city
 *   POST operators/passes[/{id}]     publish or change a commute pass (a bid on a route request, or an own route) or a city pass
 *   POST operators/cars[/{id}]       list or change a hire car (multipart, optional photo)
 *   POST operators/bookings/{ref}    complete or cancel one of your paid bookings
 *   POST operators/profile           payout details and email
 */
class Operators extends BaseController
{
    protected Lib $lib;
    protected $db;
    private const TOKEN_DAYS = 30;

    public function __construct()
    {
        $this->lib = new Lib();
        $this->db = \Config\Database::connect();
    }

    private function out(int $code, array $body)
    {
        return $this->response->setStatusCode($code)->setJSON($body);
    }

    private function ok($data, int $code = 200)
    {
        return $this->out($code, ['status' => 'success', 'response' => $code, 'data' => $data]);
    }

    private function fail(int $code, string $message, array $errors = [])
    {
        return $this->out($code, ['status' => 'failed', 'response' => $code, 'message' => $message, 'errors' => (object) $errors]);
    }

    private function input(): array
    {
        // multipart (car photos) and forms come as POST fields; everything else as JSON
        $json = str_contains(strtolower($this->request->getHeaderLine('Content-Type')), 'json');
        $in = $json ? (json_decode((string) $this->request->getBody(), true) ?: []) : $this->request->getPost();
        return is_array($in) ? $in : [];
    }

    private function phone($v): string
    {
        return preg_replace('/[^\d+]/', '', (string) $v);
    }

    private function sameNumber(string $a, string $b): bool
    {
        return substr(preg_replace('/\D/', '', $a), -9) === substr(preg_replace('/\D/', '', $b), -9);
    }

    private function findByPhone(string $phone): ?object
    {
        $tail = substr(preg_replace('/\D/', '', $phone), -9);
        if (strlen($tail) < 9) return null;
        return $this->db->table('pass_operators')->like('phone', $tail, 'before')->where('deleted_at', null)->get()->getRow();
    }

    private function issueToken(int $operatorId): string
    {
        $token = bin2hex(random_bytes(32));
        $this->db->table('pass_operator_tokens')->where('expires_at <', date('Y-m-d H:i:s'))->delete();
        $this->db->table('pass_operator_tokens')->insert([
            'operator_id' => $operatorId, 'token_hash' => hash('sha256', $token),
            'expires_at' => date('Y-m-d H:i:s', strtotime('+' . self::TOKEN_DAYS . ' days')), 'created_at' => date('Y-m-d H:i:s'),
        ]);
        return $token;
    }

    /** The signed-in operator, or null. Suspended accounts are signed out. */
    private function operator(): ?object
    {
        $token = trim((string) $this->request->getHeaderLine('X-Operator-Token'));
        if (strlen($token) !== 64) return null;
        $row = $this->db->table('pass_operator_tokens t')->select('o.*')->join('pass_operators o', 'o.id = t.operator_id')
            ->where('t.token_hash', hash('sha256', $token))->where('t.expires_at >', date('Y-m-d H:i:s'))
            ->where('o.deleted_at', null)->get()->getRow();
        return $row && $row->status !== 'suspended' ? $row : null;
    }

    private function account(object $o): array
    {
        return [
            'id' => (int) $o->id, 'name' => $o->name, 'contact_name' => $o->contact_name, 'phone' => $o->phone, 'email' => $o->email,
            'city_id' => (int) $o->location_id, 'city' => $this->lib->name($o->location_id), 'vehicle' => $o->vehicle,
            'vehicle_reg' => $o->vehicle_reg, 'seats' => (int) $o->seats, 'status' => $o->status,
            'services' => array_values(array_filter(explode(',', (string) $o->services))),
            'payout_method' => $o->payout_method ?? null, 'payout_account' => $o->payout_account ?? null,
            'commission_pct' => AppSettings::commissionPct(),
        ];
    }

    public function signup()
    {
        $in = $this->input();
        if (!empty($in['website'])) return $this->ok(['status' => 'pending']);
        if (!service('throttler')->check('opsignup_' . md5((string) $this->request->getIPAddress()), 3, MINUTE)) {
            return $this->fail(429, 'Too many sign-ups from this connection. Please wait a minute.');
        }
        $e = [];
        $name = trim((string) ($in['name'] ?? ''));
        $contact = trim((string) ($in['contact_name'] ?? ''));
        $phone = $this->phone($in['phone'] ?? '');
        $email = trim((string) ($in['email'] ?? ''));
        $pass = (string) ($in['password'] ?? '');
        $city = (int) ($in['city'] ?? 0);
        $seats = (int) ($in['seats'] ?? 0);
        $services = array_values(array_intersect((array) ($in['services'] ?? ['commute']), ['commute', 'city', 'cars']));
        $drives = (bool) array_intersect($services, ['commute', 'city']);
        if (mb_strlen($name) < 2 || mb_strlen($name) > 120) $e['name'] = 'Enter your business name, or your own name if you drive yourself';
        if (mb_strlen($contact) < 2 || mb_strlen($contact) > 80) $e['contact_name'] = 'Enter the full name of the person we should call';
        if (!preg_match('/^\+?\d{9,15}$/', $phone)) $e['phone'] = 'Enter a valid phone number';
        elseif ($this->findByPhone($phone)) $e['phone'] = 'This number already has an account. Sign in instead.';
        if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) $e['email'] = 'Enter a valid email or leave it empty';
        if (strlen($pass) < 8) $e['password'] = 'Use at least 8 characters';
        if (!$this->lib->name($city)) $e['city'] = 'Choose the city you work in';
        if (mb_strlen(trim((string) ($in['id_number'] ?? ''))) < 5) $e['id_number'] = 'Enter your national ID or passport number';
        if ($drives) {
            if (mb_strlen(trim((string) ($in['licence_number'] ?? ''))) < 4) $e['licence_number'] = "Enter the driver's licence number";
            if (mb_strlen(trim((string) ($in['vehicle'] ?? ''))) < 2) $e['vehicle'] = 'Enter the vehicle, e.g. Toyota Quantum';
            if (mb_strlen(trim((string) ($in['vehicle_reg'] ?? ''))) < 4) $e['vehicle_reg'] = 'Enter the number plate';
            if ($seats < 1 || $seats > 70) $e['seats'] = 'Passenger seats, not counting the driver';
        }
        if (!$services) $e['services'] = 'Choose at least one service';
        if ($e) return $this->fail(422, 'Please check the highlighted fields', $e);

        $now = date('Y-m-d H:i:s');
        $this->db->table('pass_operators')->insert([
            'name' => $name, 'contact_name' => $contact, 'phone' => $phone, 'email' => $email,
            'password_hash' => password_hash($pass, PASSWORD_DEFAULT), 'id_number' => mb_substr(trim($in['id_number']), 0, 40),
            'licence_number' => mb_substr(trim((string) ($in['licence_number'] ?? '')), 0, 40) ?: null, 'location_id' => $city,
            'vehicle' => mb_substr(trim((string) ($in['vehicle'] ?? '')), 0, 80) ?: ($drives ? '' : 'Hire cars'), 'vehicle_reg' => strtoupper(mb_substr(trim((string) ($in['vehicle_reg'] ?? '')), 0, 20)),
            'seats' => max(0, $seats), 'services' => implode(',', $services), 'status' => 'pending', 'created_at' => $now, 'updated_at' => $now,
        ]);
        $id = (int) $this->db->insertID();
        $o = $this->db->table('pass_operators')->where('id', $id)->get()->getRow();
        Notify::admin("New partner to verify: $name", "$name ($contact, $phone) signed up for " . implode(', ', $services) . ' in ' . $this->lib->name($city) . '. Call them to verify.', [], null,
            rtrim(base_url(), '/') . '/modules/backend/mobility/pass-operators?status=pending');
        return $this->ok(['token' => $this->issueToken($id), 'operator' => $this->account($o)], 201);
    }

    public function login()
    {
        $in = $this->input();
        if (!service('throttler')->check('oplogin_' . md5((string) $this->request->getIPAddress()), 8, MINUTE)) {
            return $this->fail(429, 'Too many attempts. Please wait a minute.');
        }
        $o = $this->findByPhone($this->phone($in['phone'] ?? ''));
        if (!$o || !password_verify((string) ($in['password'] ?? ''), $o->password_hash)) return $this->fail(401, 'Wrong phone number or password');
        if ($o->status === 'suspended') return $this->fail(403, 'This account is suspended. Please contact us.');
        return $this->ok(['token' => $this->issueToken((int) $o->id), 'operator' => $this->account($o)]);
    }

    public function logout()
    {
        $token = trim((string) $this->request->getHeaderLine('X-Operator-Token'));
        if ($token) $this->db->table('pass_operator_tokens')->where('token_hash', hash('sha256', $token))->delete();
        return $this->ok(['signed_out' => true]);
    }

    public function me()
    {
        $o = $this->operator();
        if (!$o) return $this->fail(401, 'Please sign in');

        $rows = $this->db->table('mobility_passes')->where('operator_id', $o->id)->where('deleted_at', null)->orderBy('id', 'DESC')->get()->getResult();
        foreach ($rows as $r) $r->operator_name = $o->name;
        $taken = $this->lib->seatsTaken(array_map(fn ($p) => (int) $p->id, $rows));
        $passes = array_map(fn ($p) => $this->lib->passOut($p, $taken[(int) $p->id] ?? 0) + ['active' => (bool) $p->status], $rows);

        // Paid sales of this partner (cars and passes). Contact details show once paid.
        (new Bookings())->expireHolds();
        $bookings = [];
        $reqs = $this->db->query("SELECT * FROM mobility_requests WHERE provider_id = ? AND deleted_at IS NULL
            AND (payment_status <> 'unpaid' OR status IN ('pending','quoted')) ORDER BY id DESC LIMIT 400", [$o->id])->getResult();
        foreach ($reqs as $q) {
            $d = json_decode($q->details, true) ?: [];
            $paid = $q->payment_status !== 'unpaid';
            $bookings[] = [
                'ref' => $q->ref, 'kind' => $q->kind, 'status' => $q->status, 'payment_status' => $q->payment_status, 'summary' => $q->summary,
                'pass_id' => (int) ($d['pass_id'] ?? 0), 'pass' => $d['pass'] ?? ($d['car'] ?? ''), 'car_id' => (int) ($d['car_id'] ?? 0),
                'name' => $paid ? $q->customer_name : explode(' ', trim($q->customer_name))[0],
                'phone' => $paid ? $q->phone : null, 'email' => $paid ? $q->email : null,
                'pickup' => $q->kind === 'pass' ? ($d['pickup'] ?? ($d['line'] ?? '')) : ($d['pickup_name'] ?? ''),
                'plan' => $d['plan'] ?? ($d['period'] ?? ''), 'start' => $d['start'] ?? ($d['from'] ?? null), 'end' => $d['end'] ?? ($d['to'] ?? null),
                'amount' => (float) ($q->paid_amount ?? Bookings::due($q)), 'share' => $q->provider_share !== null ? (float) $q->provider_share : null,
                'cancel_reason' => $q->cancel_reason,
            ];
        }
        $cars = array_map(fn ($c) => $this->lib->carOut($c) + ['active' => (bool) $c->status, 'locations' => array_values(array_filter(array_map('intval', explode(',', (string) $c->locations))))],
            $this->db->table('mobility_cars')->where('operator_id', $o->id)->where('deleted_at', null)->orderBy('id', 'DESC')->get()->getResult());
        $payouts = $this->db->table('partner_payouts')->where('operator_id', $o->id)->orderBy('id', 'DESC')->limit(50)->get()->getResultArray();

        // where people are waiting: open requests in the operator's city, with the pick-up areas of those waiting
        $routes = $this->lib->routes((int) $o->location_id);
        if ($routes) {
            $areas = [];
            $in = implode(',', array_map(fn ($r) => (int) $r['id'], $routes));
            foreach ($this->db->query("SELECT route_request_id rid, pickup_area FROM route_votes WHERE route_request_id IN ($in) AND pickup_area <> ''")->getResult() as $v) {
                $areas[(int) $v->rid][] = $v->pickup_area;
            }
            foreach ($routes as &$r) {
                $r['pickup_areas'] = array_values(array_unique($areas[$r['id']] ?? []));
                $r['mine'] = (bool) array_filter($r['bids'], fn ($b) => in_array($b['id'], array_column($passes, 'id'), true));
            }
            unset($r);
        }

        return $this->ok(['operator' => $this->account($o), 'passes' => $passes, 'bookings' => $bookings, 'routes' => $routes,
            'cars' => $cars, 'money' => (new Bookings())->partnerMoney((int) $o->id), 'payouts' => $payouts]);
    }

    /**
     * Publish or update a pass.
     * Commute: {type:'commute', route_request_id?, from, to, depart_time, return_time, weekdays[], seats, price_week, price_month?}
     * City:    {type:'city', name, description, price_day}
     * Any:     {active: bool}  (pause / resume an existing pass)
     */
    public function savePass($id = null)
    {
        $o = $this->operator();
        if (!$o) return $this->fail(401, 'Please sign in');
        if ($o->status !== 'verified') return $this->fail(403, 'Your account is waiting for verification. We will call you, usually within a working day.');
        $in = $this->input();
        $now = date('Y-m-d H:i:s');

        $row = null;
        if ($id) {
            $row = $this->db->table('mobility_passes')->where('id', (int) $id)->where('operator_id', $o->id)->where('deleted_at', null)->get()->getRow();
            if (!$row) return $this->fail(404, 'Pass not found');
            if (array_keys($in) === ['active']) {
                $this->db->table('mobility_passes')->where('id', $row->id)->update(['status' => !empty($in['active']) ? 1 : 0, 'updated_at' => $now]);
                return $this->ok(['id' => (int) $row->id, 'active' => !empty($in['active'])]);
            }
        }

        $type = $row ? ($row->period === 'Commute' ? 'commute' : 'city') : (($in['type'] ?? 'commute') === 'city' ? 'city' : 'commute');
        $e = [];
        if ($type === 'city') {
            $name = mb_substr(trim((string) ($in['name'] ?? '')), 0, 120);
            $price = round((float) ($in['price_day'] ?? 0), 2);
            if (mb_strlen($name) < 3) $e['name'] = 'Name the pass, e.g. Victoria Falls taxi pass';
            if ($price < 1 || $price > 1000) $e['price_day'] = 'Price per day in USD';
            if ($e) return $this->fail(422, 'Please check the highlighted fields', $e);
            $data = [
                'location_id' => (int) $o->location_id, 'name' => $name, 'period' => 'Daily', 'scope' => 'City pass', 'price' => $price,
                'rides' => 'Unlimited rides in town', 'description' => mb_substr(trim((string) ($in['description'] ?? '')), 0, 600),
                'vehicle' => $o->vehicle, 'seats' => (int) $o->seats, 'operator_id' => (int) $o->id,
            ];
        } else {
            $route = null;
            $rid = (int) ($in['route_request_id'] ?? ($row->route_request_id ?? 0));
            if ($rid) {
                $route = $this->db->table('route_requests')->where('id', $rid)->where('deleted_at', null)->get()->getRow();
                if (!$route || (int) $route->location_id !== (int) $o->location_id) return $this->fail(422, 'That route request is not in your city');
                if (!$row && $route->status !== 'open') return $this->fail(422, 'That route request is closed');
            }
            $from = mb_substr(trim((string) ($in['from'] ?? ($route->from_place ?? ''))), 0, 80);
            $to = mb_substr(trim((string) ($in['to'] ?? ($route->to_place ?? ''))), 0, 80);
            $depart = Lib::cleanTime($in['depart_time'] ?? ($route->depart_time ?? ''));
            $return = Lib::cleanTime($in['return_time'] ?? ($route->return_time ?? ''));
            $seats = (int) ($in['seats'] ?? 0);
            $week = round((float) ($in['price_week'] ?? 0), 2);
            $month = ($in['price_month'] ?? '') === '' || $in['price_month'] === null ? null : round((float) $in['price_month'], 2);
            if (mb_strlen($from) < 2) $e['from'] = 'Where you pick people up';
            if (mb_strlen($to) < 2) $e['to'] = 'Where you drop them';
            if (!$depart) $e['depart_time'] = 'Morning pick-up time';
            if ($seats < 1 || $seats > (int) $o->seats) $e['seats'] = 'Between 1 and ' . (int) $o->seats . ' (your vehicle)';
            if ($week < 1 || $week > 500) $e['price_week'] = 'Price per person per week, in USD';
            if ($month !== null && ($month < $week || $month > 2000)) $e['price_month'] = 'A month should cost at least one week';
            if ($e) return $this->fail(422, 'Please check the highlighted fields', $e);
            $data = [
                'location_id' => (int) $o->location_id, 'name' => "$from → $to", 'period' => 'Commute', 'scope' => 'Commute',
                'price' => $week, 'price_month' => $month, 'rides' => 'Home pick-up, there and back', 'description' => mb_substr(trim((string) ($in['description'] ?? '')), 0, 600),
                'from_place' => $from, 'to_place' => $to, 'depart_time' => $depart, 'return_time' => $return,
                'weekdays' => Lib::cleanWeekdays($in['weekdays'] ?? ($route->weekdays ?? '')), 'seats' => $seats,
                'vehicle' => $o->vehicle, 'operator_id' => (int) $o->id, 'route_request_id' => $route ? (int) $route->id : null,
            ];
        }
        $data['updated_at'] = $now;
        if (array_key_exists('active', $in)) $data['status'] = !empty($in['active']) ? 1 : 0;
        if ($row) {
            $this->db->table('mobility_passes')->where('id', $row->id)->update($data);
            $pid = (int) $row->id;
        } else {
            $data += ['status' => 1, 'created_at' => $now];
            $this->db->table('mobility_passes')->insert($data);
            $pid = (int) $this->db->insertID();
            if (!empty($data['route_request_id'])) $this->tellRiders((int) $data['route_request_id'], $data);
        }
        return $this->ok(['id' => $pid], $row ? 200 : 201);
    }

    /** A driver took seats on a requested route: WhatsApp everyone who asked for it. */
    private function tellRiders(int $routeId, array $pass): void
    {
        $url = AppSettings::siteUrl() . '/passes?route=' . $routeId;
        $votes = $this->db->table('route_votes')->where('route_request_id', $routeId)->get()->getResult();
        foreach (array_slice($votes, 0, 60) as $v) {
            Notify::whatsapp($v->phone, 'route_running', [explode(' ', trim($v->name))[0] ?: 'there', "{$pass['from_place']} → {$pass['to_place']}", $pass['depart_time'] . ($pass['return_time'] ? ', back ' . $pass['return_time'] : ''), $url], 'ROUTE-' . $routeId);
        }
    }

    /**
     * List or change a hire car. Multipart or JSON:
     * name, category, seats, bags, transmission, daily_rate, chauffeur_daily_rate, chauffeur_required,
     * one_way_fee, deposit, units, locations[] (city ids), features (comma text), active, image (file)
     */
    public function saveCar($id = null)
    {
        $o = $this->operator();
        if (!$o) return $this->fail(401, 'Please sign in');
        if ($o->status !== 'verified') return $this->fail(403, 'Your account is waiting for verification. We will call you, usually within a working day.');
        $in = $this->input();
        $now = date('Y-m-d H:i:s');
        $row = null;
        if ($id) {
            $row = $this->db->table('mobility_cars')->where('id', (int) $id)->where('operator_id', $o->id)->where('deleted_at', null)->get()->getRow();
            if (!$row) return $this->fail(404, 'Car not found');
            if (array_keys($in) === ['active']) {
                $this->db->table('mobility_cars')->where('id', $row->id)->update(['status' => filter_var($in['active'], FILTER_VALIDATE_BOOLEAN) ? 1 : 0, 'updated_at' => $now]);
                return $this->ok(['id' => (int) $row->id]);
            }
            if (array_keys($in) === ['delete']) {
                $this->db->table('mobility_cars')->where('id', $row->id)->update(['deleted_at' => $now, 'status' => 0]);
                return $this->ok(['id' => (int) $row->id, 'deleted' => true]);
            }
        }
        $num = fn ($k, $max) => round(max(0, min($max, (float) ($in[$k] ?? 0))), 2);
        $e = [];
        $name = mb_substr(trim((string) ($in['name'] ?? '')), 0, 120);
        $category = mb_substr(trim((string) ($in['category'] ?? '')), 0, 40);
        $rate = $num('daily_rate', 2000);
        $seats = (int) ($in['seats'] ?? 0);
        $units = (int) ($in['units'] ?? 1);
        $locs = array_values(array_filter(array_map('intval', is_array($in['locations'] ?? null) ? $in['locations'] : explode(',', (string) ($in['locations'] ?? ''))), fn ($l) => $this->lib->name($l)));
        if (mb_strlen($name) < 3) $e['name'] = 'Make, model and year, e.g. Toyota Fortuner 2021';
        if (mb_strlen($category) < 2) $e['category'] = 'e.g. SUV, Sedan, 4x4, Minibus';
        if ($rate < 5) $e['daily_rate'] = 'Price per day in USD';
        if ($seats < 2 || $seats > 70) $e['seats'] = 'Seats including the driver';
        if ($units < 1 || $units > 50) $e['units'] = 'How many of this car you have (1–50)';
        if (!$locs) $e['locations'] = 'Choose where customers can collect it';

        $image = $row->image ?? null;
        $file = $this->request->getFile('image');
        if ($file && $file->getError() !== UPLOAD_ERR_NO_FILE) {
            $ext = strtolower($file->getClientExtension());
            if (!$file->isValid()) $e['image'] = 'The photo did not upload. Try a smaller file.';
            elseif (!in_array($ext, ['jpg', 'jpeg', 'png', 'webp'], true) || !preg_match('#^image/(jpeg|png|webp)$#', (string) $file->getMimeType())) $e['image'] = 'Upload a JPG, PNG or WebP photo';
            elseif ($file->getSize() > 6 * 1024 * 1024) $e['image'] = 'Photo is larger than 6 MB';
            else {
                if (!is_dir(FCPATH . 'image/cars')) @mkdir(FCPATH . 'image/cars', 0775, true);
                $fn = $file->getRandomName();
                $file->move(FCPATH . 'image/cars', $fn);
                $image = 'image/cars/' . $fn;
            }
        }
        if ($e) return $this->fail(422, 'Please check the highlighted fields', $e);

        $trans = ($in['transmission'] ?? 'Manual') === 'Automatic' ? 'Automatic' : 'Manual';
        $data = [
            'operator_id' => (int) $o->id, 'name' => $name, 'company' => $o->name, 'company_phone' => $o->phone, 'category' => $category,
            'seats' => $seats, 'units' => $units, 'bags' => max(0, min(20, (int) ($in['bags'] ?? 2))), 'transmission' => $trans, 'image' => $image,
            'daily_rate' => $rate, 'chauffeur_daily_rate' => $num('chauffeur_daily_rate', 1000),
            'chauffeur_required' => filter_var($in['chauffeur_required'] ?? false, FILTER_VALIDATE_BOOLEAN) ? 1 : 0,
            'one_way_fee' => $num('one_way_fee', 2000), 'deposit' => max(200, $num('deposit', 5000)), // every car carries at least a $200 refundable deposit 'locations' => implode(',', $locs),
            'features' => mb_substr(trim((string) ($in['features'] ?? '')), 0, 255), 'updated_at' => $now,
        ];
        if (array_key_exists('active', $in)) $data['status'] = filter_var($in['active'], FILTER_VALIDATE_BOOLEAN) ? 1 : 0;
        if ($row) {
            $this->db->table('mobility_cars')->where('id', $row->id)->update($data);
            return $this->ok(['id' => (int) $row->id]);
        }
        $data += ['status' => 1, 'sort' => 50, 'created_at' => $now];
        $this->db->table('mobility_cars')->insert($data);
        return $this->ok(['id' => (int) $this->db->insertID()], 201);
    }

    /** {action: complete|cancel, reason?} on one of the partner's own paid bookings. */
    public function bookingAction($ref = null)
    {
        $o = $this->operator();
        if (!$o) return $this->fail(401, 'Please sign in');
        $bk = new Bookings();
        $r = $bk->find((string) $ref);
        if (!$r || (int) $r->provider_id !== (int) $o->id) return $this->fail(404, 'Booking not found');
        $in = $this->input();
        $action = (string) ($in['action'] ?? '');
        if ($r->payment_status !== 'paid' || !in_array($r->status, ['confirmed'], true)) return $this->fail(422, 'Only paid, upcoming bookings can be changed');
        if ($action === 'complete') {
            $this->db->table('mobility_requests')->where('id', $r->id)->update(['status' => 'completed', 'updated_at' => date('Y-m-d H:i:s')]);
            return $this->ok(['ref' => $r->ref, 'status' => 'completed']);
        }
        if ($action === 'cancel') {
            $reason = trim((string) ($in['reason'] ?? ''));
            if (mb_strlen($reason) < 5) return $this->fail(422, 'Tell the customer why you cannot do this booking', ['reason' => 'Give a short reason']);
            $bk->cancel($r, $reason, $o->name);
            return $this->ok(['ref' => $r->ref, 'status' => 'cancelled']);
        }
        return $this->fail(422, 'Unknown action');
    }

    /** {payout_method: smilecash|ecocash|onemoney|innbucks|bank, payout_account, email} */
    public function saveProfile()
    {
        $o = $this->operator();
        if (!$o) return $this->fail(401, 'Please sign in');
        $in = $this->input();
        $method = (string) ($in['payout_method'] ?? '');
        $acct = mb_substr(trim((string) ($in['payout_account'] ?? '')), 0, 120);
        $email = trim((string) ($in['email'] ?? $o->email));
        $e = [];
        if (!isset(\Modules\Mobility\Libraries\AppSettings::PAYOUT_METHODS[$method])) $e['payout_method'] = 'Choose how we pay you';
        if (mb_strlen($acct) < 5) $e['payout_account'] = $method === 'bank' ? 'Bank, branch and account number' : 'The number we send money to';
        if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) $e['email'] = 'Enter a valid email';
        if ($e) return $this->fail(422, 'Please check the highlighted fields', $e);
        $this->db->table('pass_operators')->where('id', $o->id)->update(['payout_method' => $method, 'payout_account' => $acct, 'email' => $email, 'updated_at' => date('Y-m-d H:i:s')]);
        return $this->ok($this->account($this->db->table('pass_operators')->where('id', $o->id)->get()->getRow()));
    }
}
