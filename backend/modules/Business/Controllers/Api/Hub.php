<?php

namespace Modules\Business\Controllers\Api;

use App\Controllers\BaseController;
use Modules\Business\Libraries\Coach;
use Modules\Mobility\Libraries\AppSettings;
use Modules\Mobility\Libraries\Notify;

/**
 * Bus263 for Business API (modules/api/v1/business). Staff sign in with phone + password and
 * send the token as X-Business-Token. Roles limit what each person can do (Coach::ROLES).
 */
class Hub extends BaseController
{
    private Coach $c;
    private $db;
    private ?object $user = null;
    private ?object $company = null;
    private const TOKEN_DAYS = 30;

    public function __construct()
    {
        $this->c = new Coach();
        $this->db = $this->c->db;
    }

    /* --------------------------------------------------------------- helpers */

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
        $json = str_contains(strtolower($this->request->getHeaderLine('Content-Type')), 'json');
        $in = $json ? (json_decode((string) $this->request->getBody(), true) ?: []) : $this->request->getPost();
        return is_array($in) ? $in : [];
    }

    private static function phone($v): string
    {
        return preg_replace('/[^\d+]/', '', (string) $v);
    }

    private function userByPhone(string $phone): ?object
    {
        $tail = substr(preg_replace('/\D/', '', $phone), -9);
        if (strlen($tail) < 9) return null;
        return $this->db->table('coach_users')->like('phone', $tail, 'before')->get()->getRow();
    }

    private function issueToken(int $userId): string
    {
        $token = bin2hex(random_bytes(32));
        $this->db->table('coach_tokens')->where('expires_at <', date('Y-m-d H:i:s'))->delete();
        $this->db->table('coach_tokens')->insert(['user_id' => $userId, 'token_hash' => hash('sha256', $token),
            'expires_at' => date('Y-m-d H:i:s', strtotime('+' . self::TOKEN_DAYS . ' days')), 'created_at' => date('Y-m-d H:i:s')]);
        $this->db->table('coach_users')->where('id', $userId)->update(['last_login' => date('Y-m-d H:i:s')]);
        return $token;
    }

    /** Signed-in staff member and their company; null response if allowed, else an error response. */
    private function auth($need = null)
    {
        $token = trim((string) $this->request->getHeaderLine('X-Business-Token'));
        if (strlen($token) === 64) {
            $this->user = $this->db->table('coach_tokens t')->select('u.*')->join('coach_users u', 'u.id = t.user_id')
                ->where('t.token_hash', hash('sha256', $token))->where('t.expires_at >', date('Y-m-d H:i:s'))->where('u.status', 'active')->get()->getRow();
        }
        if (!$this->user) return $this->fail(401, 'Please sign in');
        $this->company = $this->c->company((int) $this->user->company_id);
        if (!$this->company) return $this->fail(401, 'Please sign in');
        if ($this->company->status === 'suspended') return $this->fail(403, 'This account is suspended. Please contact Bus263.');
        if ($need) {
            $ok = false;
            foreach ((array) $need as $n) $ok = $ok || Coach::can($this->user, $n);
            if (!$ok) return $this->fail(403, "Your role can't do this. Ask the account owner.");
        }
        return null;
    }

    private function companyOut(object $c): array
    {
        $plan = $this->c->plan($c->plan);
        return [
            'id' => (int) $c->id, 'name' => $c->name, 'slug' => $c->slug, 'logo' => \Modules\Mobility\Libraries\Mobility::mediaUrl($c->logo), 'color' => $c->color,
            'about' => $c->about, 'phone' => $c->phone, 'email' => $c->email, 'status' => $c->status, 'contracted' => !empty($c->contracted),
            // no signed contract: full fare, no plan fee, no sending fee
            'plan' => empty($c->contracted) ? ['commission_pct' => 0.0, 'monthly_fee' => 0.0] + Coach::planOut($plan) : Coach::planOut($plan),
            'trial_ends' => $c->trial_ends, 'in_trial' => $c->trial_ends && $c->trial_ends >= date('Y-m-d'),
            'payout_method' => $c->payout_method, 'payout_account' => $c->payout_account, 'permit_number' => $c->permit_number,
            'page_url' => AppSettings::siteUrl() . '/operator/' . $c->slug,
        ];
    }

    private function userOut(object $u): array
    {
        return ['id' => (int) $u->id, 'name' => $u->name, 'phone' => $u->phone, 'email' => $u->email, 'role' => $u->role,
            'role_label' => Coach::ROLES[$u->role]['label'] ?? $u->role, 'can' => Coach::ROLES[$u->role]['can'] ?? [],
            'commission_pct' => isset($u->commission_pct) && $u->commission_pct !== null ? (float) $u->commission_pct : null, 'office' => $u->office ?? null];
    }

    private function throttle(string $k, int $n): bool
    {
        return service('throttler')->check($k . '_' . md5((string) $this->request->getIPAddress()), $n, MINUTE);
    }

    /* ---------------------------------------------------------------- public */

    public function plans()
    {
        return $this->ok(array_map([Coach::class, 'planOut'], $this->c->plans()));
    }

    /** Public page of an operator: routes, departure times, fares. */
    public function page($slug = null)
    {
        $co = $this->db->table('coach_companies')->where('slug', (string) $slug)->where('status', 'active')->where('deleted_at', null)->get()->getRow();
        if (!$co) return $this->fail(404, 'Operator not found');
        $routes = array_map(fn ($r) => [
            'name' => $r['name'], 'from_id' => $r['stops'][0]['location_id'], 'to_id' => end($r['stops'])['location_id'],
            'stops' => array_map(fn ($s) => ['name' => $s['name'], 'offset_min' => $s['offset_min'], 'point' => $s['point']], $r['stops']),
            'fare' => $r['fare'], 'from_fare' => $r['fares'] ? min($r['fares']) : $r['fare'],
            'times' => array_values(array_map(fn ($d) => ['time' => $d['time'], 'days' => $d['days'], 'bus' => $d['bus']], array_filter($r['departures'], fn ($d) => $d['status'] === 'live'))),
        ], $this->c->routes((int) $co->id));
        $routes = array_values(array_filter($routes, fn ($r) => $r['times']));
        $out = $this->companyOut($co);
        unset($out['payout_method'], $out['payout_account'], $out['permit_number'], $out['trial_ends'], $out['in_trial']);
        $out['plan'] = ['branding' => $out['plan']['branding']];
        $this->response->setHeader('Cache-Control', 'public, max-age=120');
        return $this->ok(['company' => $out, 'routes' => $routes]);
    }

    /* ------------------------------------------------------------------ auth */

    public function signup()
    {
        $in = $this->input();
        if (!empty($in['website'])) return $this->ok(['ok' => true]);
        if (!$this->throttle('bizsignup', 3)) return $this->fail(429, 'Too many sign-ups from this connection. Please wait a minute.');
        $e = [];
        $company = mb_substr(trim((string) ($in['company'] ?? '')), 0, 120);
        $name = mb_substr(trim((string) ($in['name'] ?? '')), 0, 80);
        $phone = self::phone($in['phone'] ?? '');
        $email = trim((string) ($in['email'] ?? ''));
        $pass = (string) ($in['password'] ?? '');
        $plan = $this->db->table('saas_plans')->where('code', (string) ($in['plan'] ?? 'starter'))->where('status', 1)->get()->getRow();
        if (mb_strlen($company) < 2) $e['company'] = 'Your company name as passengers know it';
        elseif ($this->db->table('coach_companies')->where('LOWER(name)', strtolower($company))->where('deleted_at', null)->countAllResults()) {
            $e['company'] = 'This company is already on Bus263. Ask us for its claim link, or sign in.';
        }
        if (mb_strlen($name) < 2) $e['name'] = 'Your full name';
        if (!preg_match('/^\+?\d{9,15}$/', $phone)) $e['phone'] = 'A valid phone number';
        elseif ($this->userByPhone($phone)) $e['phone'] = 'This number already has an account. Sign in instead.';
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) $e['email'] = 'We send statements and payout receipts here';
        if (strlen($pass) < 8) $e['password'] = 'At least 8 characters';
        if (!$plan) $e['plan'] = 'Choose a plan';
        if ($e) return $this->fail(422, 'Please check the highlighted fields', $e);

        $now = date('Y-m-d H:i:s');
        $this->db->transStart();
        $this->db->table('coach_companies')->insert([
            'name' => $company, 'slug' => $this->c->uniqueSlug($company), 'phone' => $phone, 'email' => $email, 'plan' => $plan->code,
            'permit_number' => mb_substr(trim((string) ($in['permit_number'] ?? '')), 0, 60) ?: null, 'city_id' => (int) ($in['city'] ?? 0) ?: null,
            'trial_ends' => (float) $plan->monthly_fee > 0 ? date('Y-m-d', strtotime('+30 days')) : null, 'status' => 'pending',
            'created_at' => $now, 'updated_at' => $now,
        ]);
        $cid = (int) $this->db->insertID();
        $this->db->table('coach_users')->insert(['company_id' => $cid, 'name' => $name, 'phone' => $phone, 'email' => $email,
            'password_hash' => password_hash($pass, PASSWORD_DEFAULT), 'role' => 'owner', 'status' => 'active', 'created_at' => $now, 'updated_at' => $now]);
        $uid = (int) $this->db->insertID();
        $this->db->transComplete();
        Notify::admin("New coach operator: $company", "$company ($name, $phone) signed up on the {$plan->name} plan. Check their operator permit and approve them.", [], null,
            rtrim(base_url(), '/') . '/modules/backend/business/companies');
        Notify::email($email, 'Welcome to Bus263 for Business', "Welcome, {$company}", "Hi " . explode(' ', $name)[0] . ", your account is ready. Add your buses and routes now; we'll call you to check your operator permit, then your departures go live for passengers across Bus263.", [], ['Open your dashboard', AppSettings::siteUrl() . '/business/app'], 'biz_welcome');
        return $this->ok(['token' => $this->issueToken($uid)], 201);
    }

    public function login()
    {
        $in = $this->input();
        if (!$this->throttle('bizlogin', 8)) return $this->fail(429, 'Too many attempts. Please wait a minute.');
        $u = $this->userByPhone(self::phone($in['phone'] ?? ''));
        if (!$u || !$u->password_hash || !password_verify((string) ($in['password'] ?? ''), $u->password_hash)) return $this->fail(401, 'Wrong phone number or password');
        if ($u->status !== 'active') return $this->fail(403, 'This login is switched off. Ask your account owner.');
        return $this->ok(['token' => $this->issueToken((int) $u->id)]);
    }

    public function logout()
    {
        $token = trim((string) $this->request->getHeaderLine('X-Business-Token'));
        if ($token) $this->db->table('coach_tokens')->where('token_hash', hash('sha256', $token))->delete();
        return $this->ok(['signed_out' => true]);
    }

    /** Claim link for an operator already on Bus263, or a staff invite. GET shows who, POST sets the password. */
    public function invite($token = null)
    {
        $token = preg_replace('/[^a-f0-9]/', '', (string) $token);
        if (strlen($token) !== 64) return $this->fail(404, 'This link is not valid');
        $co = $this->db->table('coach_companies')->where('claim_token', $token)->where('deleted_at', null)->get()->getRow();
        $staff = $co ? null : $this->db->table('coach_users')->where('invite_token', $token)->get()->getRow();
        if (!$co && !$staff) return $this->fail(404, 'This link has been used or has expired. Ask for a new one.');
        $company = $co ?: $this->c->company((int) $staff->company_id);
        if (strtolower($this->request->getMethod()) === 'get') {
            return $this->ok(['type' => $co ? 'claim' : 'staff', 'company' => $company->name, 'logo' => \Modules\Mobility\Libraries\Mobility::mediaUrl($company->logo),
                'name' => $staff->name ?? null, 'phone' => $staff->phone ?? null, 'role' => $staff ? (Coach::ROLES[$staff->role]['label'] ?? $staff->role) : 'Owner']);
        }
        $in = $this->input();
        $pass = (string) ($in['password'] ?? '');
        $e = [];
        if (strlen($pass) < 8) $e['password'] = 'At least 8 characters';
        $now = date('Y-m-d H:i:s');
        if ($co) {
            $name = mb_substr(trim((string) ($in['name'] ?? '')), 0, 80);
            $phone = self::phone($in['phone'] ?? '');
            $email = trim((string) ($in['email'] ?? ''));
            if (mb_strlen($name) < 2) $e['name'] = 'Your full name';
            if (!preg_match('/^\+?\d{9,15}$/', $phone)) $e['phone'] = 'A valid phone number';
            elseif ($this->userByPhone($phone)) $e['phone'] = 'This number already has a login';
            if (!filter_var($email, FILTER_VALIDATE_EMAIL)) $e['email'] = 'For statements and payout receipts';
            if ($e) return $this->fail(422, 'Please check the highlighted fields', $e);
            $this->db->table('coach_users')->insert(['company_id' => $co->id, 'name' => $name, 'phone' => $phone, 'email' => $email,
                'password_hash' => password_hash($pass, PASSWORD_DEFAULT), 'role' => 'owner', 'status' => 'active', 'created_at' => $now, 'updated_at' => $now]);
            $uid = (int) $this->db->insertID();
            $this->db->table('coach_companies')->where('id', $co->id)->update(['claim_token' => null, 'phone' => $co->phone ?: $phone, 'email' => $co->email ?: $email, 'updated_at' => $now]);
            Notify::admin("{$co->name} claimed their account", "{$co->name} is now managed by $name ($phone).");
        } else {
            if ($e) return $this->fail(422, 'Please check the highlighted fields', $e);
            $this->db->table('coach_users')->where('id', $staff->id)->update(['password_hash' => password_hash($pass, PASSWORD_DEFAULT), 'invite_token' => null, 'status' => 'active', 'updated_at' => $now]);
            $uid = (int) $staff->id;
        }
        return $this->ok(['token' => $this->issueToken($uid)]);
    }

    /* ------------------------------------------------------------- dashboard */

    public function me()
    {
        if ($r = $this->auth()) return $r;
        $cid = (int) $this->company->id;
        $names = $this->c->locationNames();
        $locations = [];
        foreach ($names as $id => $n) $locations[] = ['id' => $id, 'name' => $n];
        usort($locations, fn ($a, $b) => strcmp($a['name'], $b['name']));
        $vehicles = $this->db->query('SELECT v.id, v.reg_no, v.model_no, v.fleet_id, v.status, f.type AS bus, f.total_seat FROM vehicles v LEFT JOIN fleets f ON f.id = v.fleet_id
            WHERE v.company_id = ? AND v.deleted_at IS NULL ORDER BY v.reg_no', [$cid])->getResultArray();
        $fleets = $this->db->table('fleets')->select('id, type, total_seat')->where('status', 1)->where('deleted_at', null)->orderBy('total_seat')->get()->getResultArray();
        $routes = $this->c->routes($cid);
        $today = $this->c->departures($cid, date('Y-m-d'));
        $staff = $this->db->table('coach_users')->where('company_id', $cid)->countAllResults();
        $money = Coach::can($this->user, 'money.view') ? $this->c->money($this->company) : null;
        if ($money) unset($money['ledger']);
        $checklist = [
            ['key' => 'fleet', 'label' => 'Add your buses', 'done' => count($vehicles) > 0],
            ['key' => 'routes', 'label' => 'Add a route and departure times', 'done' => count($routes) > 0],
            ['key' => 'payout', 'label' => 'Tell us where to pay you', 'done' => (bool) $this->company->payout_method],
            ['key' => 'staff', 'label' => 'Invite your booking clerks', 'done' => $staff > 1],
            ['key' => 'approved', 'label' => 'Get approved by Bus263', 'done' => $this->company->status === 'active'],
        ];
        return $this->ok([
            'user' => $this->userOut($this->user), 'company' => $this->companyOut($this->company),
            'plans' => array_map([Coach::class, 'planOut'], $this->c->plans()), 'roles' => array_map(fn ($k, $v) => ['code' => $k, 'label' => $v['label']], array_keys(Coach::ROLES), Coach::ROLES),
            'locations' => $locations, 'vehicles' => $vehicles, 'fleets' => $fleets, 'routes' => $routes, 'today' => $today, 'money' => $money,
            'trend' => Coach::can($this->user, 'money.view') ? $this->c->trend($cid) : null, 'checklist' => $checklist,
        ]);
    }

    /* ---------------------------------------------------------------- routes */

    public function saveRoute()
    {
        if ($r = $this->auth('routes')) return $r;
        [$ok, $res] = $this->c->saveRoute($this->company, $this->input());
        if (!$ok) return $this->fail(422, 'Please check the route', $res);
        return $this->ok(['key' => $res['key'], 'routes' => $this->c->routes((int) $this->company->id)]);
    }

    public function removeRoute()
    {
        if ($r = $this->auth('routes')) return $r;
        $key = (string) ($this->input()['key'] ?? '');
        foreach ($this->c->routes((int) $this->company->id) as $route) {
            if ($route['key'] !== $key) continue;
            foreach ($route['departures'] as $d) $this->c->removeTrip((int) $this->company->id, $d['trip_id']);
        }
        return $this->ok(['routes' => $this->c->routes((int) $this->company->id)]);
    }

    /* ----------------------------------------------------------------- fleet */

    public function saveVehicle($id = null)
    {
        if ($r = $this->auth('fleet')) return $r;
        $in = $this->input();
        $cid = (int) $this->company->id;
        $row = $id ? $this->db->table('vehicles')->where('id', (int) $id)->where('company_id', $cid)->where('deleted_at', null)->get()->getRow() : null;
        if ($id && !$row) return $this->fail(404, 'Bus not found');
        if ($row && !empty($in['remove'])) {
            $used = $this->db->table('trips')->where('vehicle_id', $row->id)->where('deleted_at', null)->whereIn('status', ['1', '2'])->countAllResults();
            if ($used) return $this->fail(422, "This bus runs $used departure" . ($used > 1 ? 's' : '') . '. Move them to another bus first.');
            $this->db->table('vehicles')->where('id', $row->id)->update(['deleted_at' => date('Y-m-d H:i:s')]);
            return $this->ok(['removed' => true]);
        }
        $reg = strtoupper(preg_replace('/\s+/', ' ', trim((string) ($in['reg_no'] ?? ''))));
        $fleet = $this->db->table('fleets')->where('id', (int) ($in['fleet_id'] ?? 0))->where('status', 1)->get()->getRow();
        $e = [];
        if (mb_strlen($reg) < 4) $e['reg_no'] = 'Number plate';
        elseif ($this->db->table('vehicles')->where('reg_no', $reg)->where('deleted_at', null)->where('id <>', $row->id ?? 0)->countAllResults()) $e['reg_no'] = 'This plate is already on Bus263';
        if (!$fleet) $e['fleet_id'] = 'Choose the seat layout';
        if ($e) return $this->fail(422, 'Please check the highlighted fields', $e);
        $now = date('Y-m-d H:i:s');
        $data = ['company_id' => $cid, 'company' => $this->company->name, 'reg_no' => $reg, 'fleet_id' => $fleet->id, 'model_no' => mb_substr(trim((string) ($in['model_no'] ?? '')), 0, 100),
            'status' => '1', 'assign' => '1', 'updated_at' => $now];
        if ($row) {
            $this->db->table('vehicles')->where('id', $row->id)->update($data);
            $this->db->table('trips')->where('vehicle_id', $row->id)->update(['fleet_id' => $fleet->id]);
        } else {
            $this->db->table('vehicles')->insert($data + ['engine_no' => '', 'chasis_no' => '', 'woner' => $this->company->name, 'woner_mobile' => $this->company->phone ?? '', 'created_at' => $now]);
        }
        return $this->ok(['saved' => true], $row ? 200 : 201);
    }

    /* ------------------------------------------------------------ departures */

    private function date(): string
    {
        $d = (string) $this->request->getGet('date');
        return preg_match('/^\d{4}-\d{2}-\d{2}$/', $d) ? $d : date('Y-m-d');
    }

    public function departures()
    {
        if ($r = $this->auth(['departures', 'sell'])) return $r;
        return $this->ok($this->c->departures((int) $this->company->id, $this->date()));
    }

    public function manifest($tripId = null)
    {
        if ($r = $this->auth('departures')) return $r;
        $trip = $this->c->tripOf((int) $this->company->id, (int) $tripId);
        if (!$trip) return $this->fail(404, 'Departure not found');
        return $this->ok(['passengers' => $this->c->manifest((int) $trip->id, $this->date()), 'date' => $this->date()]);
    }

    public function seats()
    {
        if ($r = $this->auth('sell')) return $r;
        $trip = $this->c->tripOf((int) $this->company->id, (int) $this->request->getGet('trip'));
        if (!$trip) return $this->fail(404, 'Departure not found');
        $leg = $this->c->leg((int) $trip->id, (int) $this->request->getGet('from'), (int) $this->request->getGet('to'));
        if (!$leg) return $this->fail(422, 'This bus does not run between those stops');
        $map = $this->c->seatMap((int) $leg->id, $this->date());
        if (!$map) return $this->fail(500, 'Could not load the seats');
        return $this->ok(['fare' => (float) $leg->adult_fair, 'layout' => $map['seatlayout'], 'total' => (int) $map['totalseat']]);
    }

    public function sell()
    {
        if ($r = $this->auth('sell')) return $r;
        [$booking, $err] = $this->c->counterSale($this->company, $this->user, $this->input());
        return $booking ? $this->ok($booking, 201) : $this->fail(422, $err);
    }

    public function board()
    {
        if ($r = $this->auth('board')) return $r;
        $in = $this->input();
        [$ok, $res] = $this->c->board((int) $this->company->id, (string) ($in['ref'] ?? ''), !empty($in['undo']));
        return $ok ? $this->ok($res) : $this->fail(422, $res);
    }

    /* ----------------------------------------------------------------- staff */

    public function staff()
    {
        if ($r = $this->auth('staff.view')) return $r;
        $rows = $this->db->table('coach_users')->where('company_id', $this->company->id)->orderBy("FIELD(role,'owner','manager','clerk','conductor')", '', false)->orderBy('name')->get()->getResult();
        $sold = [];
        foreach ($this->db->query("SELECT sold_by, COUNT(*) n, SUM(paidamount) s FROM tickets WHERE sold_by IS NOT NULL AND created_at >= ? GROUP BY sold_by", [date('Y-m-01')])->getResult() as $s) $sold[(int) $s->sold_by] = $s;
        return $this->ok(array_map(fn ($u) => $this->userOut($u) + ['status' => $u->status, 'invited' => $u->invite_token !== null, 'last_login' => $u->last_login,
            'month_tickets' => (int) ($sold[(int) $u->id]->n ?? 0), 'month_sales' => round((float) ($sold[(int) $u->id]->s ?? 0), 2)], $rows));
    }

    public function saveStaff($id = null)
    {
        if ($r = $this->auth('staff')) return $r;
        $in = $this->input();
        $cid = (int) $this->company->id;
        $role = array_key_exists($in['role'] ?? '', Coach::ROLES) ? $in['role'] : 'clerk';
        if ($id) {
            $u = $this->db->table('coach_users')->where('id', (int) $id)->where('company_id', $cid)->get()->getRow();
            if (!$u) return $this->fail(404, 'Not found');
            if ((int) $u->id === (int) $this->user->id) return $this->fail(422, "You can't change your own access");
            $data = ['updated_at' => date('Y-m-d H:i:s')];
            if (isset($in['role'])) $data['role'] = $role;
            if (array_key_exists('commission_pct', $in)) $data['commission_pct'] = $in['commission_pct'] === '' || $in['commission_pct'] === null ? null : min(50, max(0, round((float) $in['commission_pct'], 2)));
            if (array_key_exists('office', $in)) $data['office'] = mb_substr(trim((string) $in['office']), 0, 80) ?: null;
            if (isset($in['status'])) $data['status'] = $in['status'] === 'disabled' ? 'disabled' : 'active';
            $this->db->table('coach_users')->where('id', $u->id)->update($data);
            if (($data['status'] ?? '') === 'disabled') $this->db->table('coach_tokens')->where('user_id', $u->id)->delete();
            return $this->ok(['saved' => true]);
        }
        $limit = (int) $this->c->plan($this->company->plan)->staff_limit;
        $count = $this->db->table('coach_users')->where('company_id', $cid)->where('status', 'active')->countAllResults();
        if ($count >= $limit) return $this->fail(422, "Your plan includes $limit logins. Upgrade to add more people.", ['plan' => 'limit']);
        $name = mb_substr(trim((string) ($in['name'] ?? '')), 0, 80);
        $phone = self::phone($in['phone'] ?? '');
        $e = [];
        if (mb_strlen($name) < 2) $e['name'] = 'Full name';
        if (!preg_match('/^\+?\d{9,15}$/', $phone)) $e['phone'] = 'Their phone number';
        elseif ($this->userByPhone($phone)) $e['phone'] = 'This number already has a login on Bus263';
        $pct = $in['commission_pct'] ?? null;
        if ($role === 'agent' && $pct !== null && $pct !== '' && ((float) $pct < 0 || (float) $pct > 50)) $e['commission_pct'] = 'Commission must be between 0 and 50%';
        if ($e) return $this->fail(422, 'Please check the highlighted fields', $e);
        $token = bin2hex(random_bytes(32));
        $now = date('Y-m-d H:i:s');
        $this->db->table('coach_users')->insert(['company_id' => $cid, 'name' => $name, 'phone' => $phone, 'role' => $role, 'status' => 'active',
            'invite_token' => $token, 'commission_pct' => $role === 'agent' ? round((float) ($pct ?: 0), 2) : null,
            'office' => mb_substr(trim((string) ($in['office'] ?? '')), 0, 80) ?: null, 'created_at' => $now, 'updated_at' => $now]);
        $link = AppSettings::siteUrl() . '/business/join/' . $token;
        Notify::whatsapp($phone, 'admin_alert', ["{$this->user->name} added you to {$this->company->name} on Bus263 as " . Coach::ROLES[$role]['label'] . ". Set your password here: $link"]);
        return $this->ok(['invite_link' => $link], 201);
    }

    /* --------------------------------------------------------------- cash-up */

    private function day(): string
    {
        $d = (string) ($this->request->getGet('date') ?: ($this->input()['date'] ?? ''));
        $d = preg_match('/^\d{4}-\d{2}-\d{2}$/', $d) ? $d : date('Y-m-d');
        return min($d, date('Y-m-d'));
    }

    /** Whose cash-up: yourself, or anyone if you manage cash-ups. */
    private function person(?int $id)
    {
        if (!$id || $id === (int) $this->user->id) return $this->user;
        if (!Coach::can($this->user, 'cashups')) return null;
        return $this->db->table('coach_users')->where('id', $id)->where('company_id', $this->company->id)->get()->getRow();
    }

    public function cashup()
    {
        if ($r = $this->auth(['my_cashup', 'cashups'])) return $r;
        $p = $this->person((int) $this->request->getGet('user'));
        if (!$p) return $this->fail(404, 'Not found');
        return $this->ok($this->c->cashupFor($this->company, $p, $this->day()));
    }

    public function cashups()
    {
        if ($r = $this->auth('cashups')) return $r;
        $day = $this->day();
        $list = $this->c->cashups($this->company, $day);
        $sum = ['total' => 0, 'hand_in' => 0, 'declared' => 0, 'variance' => 0, 'open' => 0, 'submitted' => 0, 'confirmed' => 0];
        foreach ($list as $c) {
            $sum['total'] += $c['total'];
            $sum['hand_in'] += $c['hand_in'];
            $sum[$c['state']]++;
            if ($c['record']) { $sum['declared'] += $c['record']['declared_cash']; $sum['variance'] += $c['record']['variance']; }
        }
        return $this->ok(['day' => $day, 'people' => $list, 'summary' => array_map(fn ($v) => is_float($v) ? round($v, 2) : $v, $sum)]);
    }

    public function submitCashup()
    {
        if ($r = $this->auth('my_cashup')) return $r;
        $in = $this->input();
        if (!isset($in['declared_cash']) || $in['declared_cash'] === '' || (float) $in['declared_cash'] < 0) return $this->fail(422, 'Enter the cash you counted', ['declared_cash' => 'Cash counted']);
        [$ok, $res] = $this->c->submitCashup($this->company, $this->user, $this->day(), (float) $in['declared_cash'], (string) ($in['note'] ?? ''));
        if (!$ok) return $this->fail(422, $res);
        if (abs($res['record']['variance']) >= 0.01) {
            $owner = $this->db->table('coach_users')->where('company_id', $this->company->id)->where('role', 'owner')->get()->getRow();
            $v = $res['record']['variance'];
            if ($owner && (int) $owner->id !== (int) $this->user->id) Notify::whatsapp($owner->phone, 'admin_alert', ["Cash-up: {$this->user->name} is " . ($v < 0 ? 'short' : 'over') . ' by $' . number_format(abs($v), 2) . ' on ' . date('j M', strtotime($res['day'])) . '. Expected $' . number_format($res['hand_in'], 2) . ', counted $' . number_format($res['record']['declared_cash'], 2) . '.']);
        }
        return $this->ok($res);
    }

    /** Manager: confirm the cash was received, or reopen so the person can sell or recount. */
    public function reviewCashup($userId = null)
    {
        if ($r = $this->auth('cashups')) return $r;
        $p = $this->person((int) $userId);
        if (!$p) return $this->fail(404, 'Not found');
        $day = $this->day();
        $rec = $this->db->table('coach_cashups')->where('user_id', $p->id)->where('day', $day)->get()->getRow();
        $in = $this->input();
        $now = date('Y-m-d H:i:s');
        if (($in['action'] ?? '') === 'reopen') {
            if (!$rec) return $this->fail(422, 'Nothing to reopen');
            $this->db->table('coach_cashups')->where('id', $rec->id)->delete();
        } else {
            if (!$rec) return $this->fail(422, (int) $p->id === (int) $this->user->id ? 'Count and submit your cash first' : "{$p->name} hasn't counted their cash yet");
            $this->db->table('coach_cashups')->where('id', $rec->id)->update(['status' => 'confirmed', 'confirmed_by' => $this->user->id,
                'confirmed_note' => mb_substr(trim((string) ($in['note'] ?? '')), 0, 255) ?: null, 'confirmed_at' => $now, 'updated_at' => $now]);
        }
        return $this->ok($this->c->cashupFor($this->company, $p, $day));
    }

    /* ----------------------------------------------------------------- money */

    public function money()
    {
        if ($r = $this->auth('money.view')) return $r;
        return $this->ok($this->c->money($this->company) + ['trend' => $this->c->trend((int) $this->company->id, 30)]);
    }

    public function payoutDetails()
    {
        if ($r = $this->auth('money')) return $r;
        $in = $this->input();
        $method = (string) ($in['payout_method'] ?? '');
        $acct = mb_substr(trim((string) ($in['payout_account'] ?? '')), 0, 160);
        $e = [];
        if (!isset(\Modules\Mobility\Libraries\AppSettings::PAYOUT_METHODS[$method])) $e['payout_method'] = 'Choose how we pay you';
        if (mb_strlen($acct) < 5) $e['payout_account'] = $method === 'bank' ? 'Bank, branch, account name and number' : 'The number we send money to';
        if ($e) return $this->fail(422, 'Please check the highlighted fields', $e);
        $this->db->table('coach_companies')->where('id', $this->company->id)->update(['payout_method' => $method, 'payout_account' => $acct, 'updated_at' => date('Y-m-d H:i:s')]);
        return $this->ok(['saved' => true]);
    }

    /** Pay what is due (fees bigger than sales) online. */
    public function payDue()
    {
        if ($r = $this->auth('money')) return $r;
        $m = $this->c->money($this->company);
        if ($m['due'] <= 0) return $this->fail(422, 'Nothing to pay');
        $ref = 'SUB-' . $this->company->id . '-' . strtoupper(bin2hex(random_bytes(3)));
        $res = (new \Modules\Paymethod\Controllers\Api\Paymentgateway())->onlinePayment([
            'total_amount' => $m['due'], 'tran_id' => $ref, 'name' => 'Bus263 for Business ' . $ref, 'description' => $this->company->name . ' account balance',
            'callback_url' => AppSettings::siteUrl() . '/business/app?tab=money', 'cus_name' => $this->user->name, 'cus_email' => $this->company->email, 'cus_phone' => $this->user->phone,
        ]);
        return ($res['status'] ?? '') === 'success' ? $this->ok(['pay_url' => $res['data']['url']]) : $this->fail(503, $res['message'] ?? 'Payments are not available right now');
    }

    public function plan()
    {
        if ($r = $this->auth('plan')) return $r;
        [$ok, $res] = $this->c->changePlan($this->company, (string) ($this->input()['plan'] ?? ''));
        if (!$ok) return $this->fail(422, $res);
        Notify::admin("{$this->company->name} changed plan", "{$this->company->name} is now on {$res->name}.");
        return $this->ok(['plan' => Coach::planOut($res)]);
    }

    /** Profile and branding (multipart for the logo). */
    public function settings()
    {
        if ($r = $this->auth('settings')) return $r;
        $in = $this->input();
        $data = ['updated_at' => date('Y-m-d H:i:s')];
        $e = [];
        if (isset($in['about'])) $data['about'] = mb_substr(trim((string) $in['about']), 0, 1200);
        if (isset($in['phone'])) $data['phone'] = self::phone($in['phone']);
        if (isset($in['email'])) {
            if ($in['email'] !== '' && !filter_var($in['email'], FILTER_VALIDATE_EMAIL)) $e['email'] = 'Valid email';
            else $data['email'] = trim($in['email']);
        }
        if (isset($in['color'])) {
            if (!preg_match('/^#[0-9a-fA-F]{6}$/', (string) $in['color'])) $e['color'] = 'Pick a colour';
            elseif (!$this->c->plan($this->company->plan)->branding) $e['color'] = 'Brand colours come with Growth and Fleet';
            else $data['color'] = strtolower($in['color']);
        }
        $file = $this->request->getFile('logo');
        if ($file && $file->getError() !== UPLOAD_ERR_NO_FILE) {
            $ext = strtolower($file->getClientExtension());
            if (!$file->isValid() || !in_array($ext, ['png', 'jpg', 'jpeg', 'webp'], true) || !preg_match('#^image/(png|jpeg|webp)$#', (string) $file->getMimeType())) $e['logo'] = 'Upload a PNG, JPG or WebP logo';
            elseif ($file->getSize() > 3 * 1024 * 1024) $e['logo'] = 'Logo is larger than 3 MB';
            else {
                if (!is_dir(FCPATH . 'image/operators')) @mkdir(FCPATH . 'image/operators', 0775, true);
                $fn = $file->getRandomName();
                $file->move(FCPATH . 'image/operators', $fn);
                $data['logo'] = 'image/operators/' . $fn;
            }
        }
        if ($e) return $this->fail(422, 'Please check the highlighted fields', $e);
        $this->db->table('coach_companies')->where('id', $this->company->id)->update($data);
        return $this->ok($this->companyOut($this->c->company((int) $this->company->id)));
    }
}
