<?php

namespace Modules\Mobility\Controllers;

use App\Controllers\BaseController;
use Modules\Mobility\Libraries\Mobility as Lib;

/**
 * Admin → Mobility. One config-driven CRUD for cars / trains / passes / partners,
 * plus the booking-request inbox. Behind the authGuard filter (modules/backend/*).
 */
class Admin extends BaseController
{
    protected $Viewpath = 'Modules\Mobility\Views';
    protected Lib $lib;
    protected $db;

    public function __construct()
    {
        $this->lib = new Lib();
        $this->db = \Config\Database::connect();
    }

    /** Field types: text, number, money, select, multiselect, bool, textarea, time, fares, location */
    protected function resources(): array
    {
        $weekdays = ['1' => 'Mon', '2' => 'Tue', '3' => 'Wed', '4' => 'Thu', '5' => 'Fri', '6' => 'Sat', '7' => 'Sun'];
        return [
            'cars' => [
                'table' => 'mobility_cars', 'title' => 'Rental cars', 'singular' => 'car', 'icon' => 'fa-car',
                'help' => 'Self-drive and chauffeur-driven cars. Customers see a live price: days × daily rate (+ chauffeur) + one-way fee.',
                'columns' => ['name' => 'Car', 'company' => 'Company', 'category' => 'Category', 'daily_rate' => '$/day', 'chauffeur_daily_rate' => 'Chauffeur $/day', 'locations' => 'Available at', 'status' => 'Active'],
                'fields' => [
                    'name' => ['Car name', 'text', ['required' => true, 'placeholder' => 'Toyota Corolla 2019']],
                    'company' => ['Hire company', 'text', ['required' => true, 'placeholder' => 'Click Drive']],
                    'company_phone' => ['Company phone', 'text', ['placeholder' => '+263 77 …']],
                    'category' => ['Category', 'select', ['options' => array_combine($c = ['Economy', 'Sedan', 'SUV', 'SUV 4x4', 'Pickup 4x4', 'Minibus', 'Tour bus', 'Executive', 'Luxury', 'Luxury 4x4'], $c)]],
                    'seats' => ['Seats', 'number', ['min' => 1, 'max' => 60]],
                    'bags' => ['Bags (0 = not stated)', 'number', ['min' => 0, 'max' => 30]],
                    'transmission' => ['Transmission', 'select', ['options' => ['Automatic' => 'Automatic', 'Manual' => 'Manual', '' => 'Not stated']]],
                    'daily_rate' => ['Self-drive rate per day (USD)', 'money', ['required' => true]],
                    'chauffeur_daily_rate' => ['Chauffeur per day (USD)', 'money', []],
                    'chauffeur_required' => ['Chauffeur always included', 'bool', []],
                    'one_way_fee' => ['One-way fee (different drop-off)', 'money', []],
                    'deposit' => ['Refundable deposit', 'money', []],
                    'locations' => ['Available at (empty = everywhere)', 'multiselect', ['options' => 'locations']],
                    'features' => ['Features (comma separated)', 'text', ['placeholder' => 'Air conditioning, Bluetooth, 4x4']],
                    'image' => ['Image URL', 'text', ['placeholder' => '/img/cars/photo.webp or https://…']],
                    'sort' => ['Sort order', 'number', []],
                    'status' => ['Active', 'bool', []],
                ],
            ],
            'trains' => [
                'table' => 'mobility_trains', 'title' => 'Train services', 'singular' => 'train', 'icon' => 'fa-train',
                'help' => 'Timetabled services. Customers search by route and date; a service only shows on the weekdays it runs.',
                'columns' => ['service_name' => 'Service', 'operator' => 'Operator', 'departs' => 'Departs', 'arrives' => 'Arrives', 'days' => 'Runs', 'fares' => 'Fares', 'status' => 'Active'],
                'fields' => [
                    'operator' => ['Operator', 'text', ['required' => true, 'placeholder' => 'NRZ']],
                    'service_name' => ['Service name', 'text', ['required' => true, 'placeholder' => 'Harare – Bulawayo night train']],
                    'from_location_id' => ['From', 'location', ['required' => true]],
                    'to_location_id' => ['To', 'location', ['required' => true]],
                    'departs' => ['Departs (24h)', 'time', ['required' => true]],
                    'arrives' => ['Arrives (24h)', 'time', ['required' => true]],
                    'arrive_day_offset' => ['Arrives … days later', 'number', ['min' => 0, 'max' => 3]],
                    'days' => ['Runs on', 'multiselect', ['options' => $weekdays]],
                    'fares' => ['Fares per class (one per line: Class = price)', 'fares', ['required' => true, 'placeholder' => "Economy = 8\nSleeper = 15"]],
                    'notes' => ['Notes', 'text', []],
                    'status' => ['Active', 'bool', []],
                ],
            ],
            'passes' => [
                'table' => 'mobility_passes', 'title' => 'Passes & transfers', 'singular' => 'pass or transfer', 'icon' => 'fa-id-card',
                'help' => 'Commute passes (an operator picks people up at home and takes them to work and back, sold by the week or month; operators usually publish these themselves from their dashboard), city passes for visitors (price per day; the customer picks the days), city bus passes (price per day; the customer picks the days) and transfers (airport, bus station or hotel pick-ups). For a transfer, add group prices so the customer sees the total for their group.',
                'columns' => ['name' => 'Name', 'location_id' => 'City', 'period' => 'Type', 'operator_id' => 'Operator', 'price' => 'From $', 'price_tiers' => 'Group prices', 'status' => 'Active'],
                'fields' => [
                    'location_id' => ['City', 'location', ['required' => true]],
                    'name' => ['Name', 'text', ['required' => true, 'placeholder' => 'Victoria Falls Airport ↔ town or hotel']],
                    'period' => ['Type', 'select', ['options' => ['Commute' => 'Commute pass (home ↔ work, weekly price)', 'Transfer' => 'Transfer (per trip)', 'Daily' => 'City / day pass (per day)', 'Weekly' => 'Weekly pass', 'Monthly' => 'Monthly pass', 'Termly' => 'Termly pass']]],
                    'scope' => ['Covers', 'select', ['options' => [
                        'Airport' => 'Transfer · airport', 'Bus station' => 'Transfer · bus station', 'Town' => 'Transfer · town, hotel or attraction',
                        'Commute' => 'Commute pass', 'City pass' => 'City pass · taxi rides around town',
                        'Town, Falls & lodges' => 'Day pass · town, sights & lodges', 'All city routes' => 'Pass · all city routes', 'One line' => 'Pass · one line',
                    ]]],
                    'operator_id' => ['Operator (commute and city passes)', 'select', ['options' => ['' => '— none (sold by Bus263) —'] + $this->operatorOptions()]],
                    'from_place' => ['Commute: pick-up area', 'text', ['placeholder' => 'Chitungwiza']],
                    'to_place' => ['Commute: drop-off', 'text', ['placeholder' => 'Town CBD']],
                    'depart_time' => ['Commute: morning pick-up', 'time', []],
                    'return_time' => ['Commute: return trip leaves', 'time', []],
                    'weekdays' => ['Commute: runs on', 'multiselect', ['options' => $weekdays]],
                    'seats' => ['Commute: seats on sale', 'number', ['min' => 0, 'max' => 70]],
                    'price_month' => ['Commute: price per month (USD, empty = weekly only)', 'money', []],
                    'price' => ['Price (USD): per trip, per day, per week (commute) or per pass', 'money', ['placeholder' => 'Filled from group prices if left empty']],
                    'price_tiers' => ['Group prices (transfers, optional): one rule per line', 'tiers', ['placeholder' => "1-2 = 30 per trip\n3-8 = 12 per person\n9+ = 9 per person"]],
                    'rides' => ['Passengers or rides', 'text', ['placeholder' => 'Unlimited · Up to 3 people · Any group size']],
                    'description' => ['Description shown to customers', 'textarea', []],
                    'status' => ['Active', 'bool', []],
                ],
            ],
            'kombi' => [
                'table' => 'mobility_city_routes', 'title' => 'Kombi routes', 'singular' => 'kombi route', 'icon' => 'fa-shuttle-van',
                'help' => 'Routes sold as route passes on the Passes page (e.g. Kuwadzana ⇄ Town). Fare = one way. Customers combine up to two routes that share a stop and buy a day, week (Mon–Fri, weekends free) or month (20 working days, weekends free). Pass price = fare × 2 × days per route, plus a flat $1 Bus263 booking fee per pass. Harare $1 a trip: week $10 + $1, month $40 + $1.',
                'columns' => ['from_place' => 'From', 'to_place' => 'To', 'location_id' => 'City', 'fare' => 'Fare one way', 'operator_id' => 'Operator', 'sort' => 'Order', 'status' => 'Active'],
                'fields' => [
                    'location_id' => ['City', 'location', ['required' => true]],
                    'from_place' => ['From (suburb, or Town)', 'text', ['required' => true, 'placeholder' => 'Kuwadzana']],
                    'to_place' => ['To (Town, or a suburb)', 'text', ['required' => true, 'placeholder' => 'Town']],
                    'fare' => ['Fare one way (USD)', 'money', ['required' => true, 'placeholder' => '1.00']],
                    'operator_id' => ['Operator (paid for passes on this route)', 'select', ['options' => ['' => '— none (Bus263 assigns) —'] + $this->operatorOptions()]],
                    'sort' => ['Sort order', 'number', []],
                    'status' => ['Active', 'bool', []],
                ],
            ],
            'operators' => [
                'table' => 'bus_operators', 'title' => 'Bus companies', 'singular' => 'bus company', 'icon' => 'fa-bus',
                'help' => 'Logos shown on bus results, filters, checkout and connections. A trip uses this logo when its company name contains one of the match words.',
                'columns' => ['logo' => 'Logo', 'name' => 'Company', 'match_terms' => 'Matches', 'website' => 'Website', 'sort' => 'Order', 'status' => 'Active'],
                'fields' => [
                    'name' => ['Company name', 'text', ['required' => true, 'placeholder' => 'CAG Travellers Coaches']],
                    'match_terms' => ['Match words (comma separated, as they appear in trip company names)', 'text', ['required' => true, 'placeholder' => 'cag, cag tours']],
                    'logo' => ['Logo (PNG or SVG with a transparent background works best)', 'image', ['dir' => 'operators']],
                    'dark' => ['Logo is white: show it on a dark tile', 'bool', []],
                    'website' => ['Website', 'text', ['placeholder' => 'https://…']],
                    'sort' => ['Sort order', 'number', []],
                    'status' => ['Active', 'bool', []],
                ],
            ],
            'hero' => [
                'table' => 'hero_slides', 'title' => 'Home page photos', 'singular' => 'photo', 'icon' => 'fa-images',
                'help' => 'Background photos behind the home page search. One is picked at random on each visit, then they rotate. Use wide landscape photos (at least 1920 px). Credit the photographer if the licence asks for it (Creative Commons BY / BY-SA).',
                'columns' => ['image' => 'Photo', 'place' => 'Place', 'artist' => 'Photographer', 'license' => 'Licence', 'sort' => 'Order', 'status' => 'Active'],
                'fields' => [
                    'image' => ['Photo (wide landscape JPG or WebP, under 3 MB)', 'image', ['dir' => 'hero', 'required' => true]],
                    'place' => ['Place shown in the caption', 'text', ['required' => true, 'placeholder' => 'Victoria Falls, Zimbabwe']],
                    'artist' => ['Photographer', 'text', ['placeholder' => 'Name, or leave empty for your own photos']],
                    'license' => ['Licence', 'select', ['options' => ['' => 'Own photo / no credit needed', 'CC0' => 'CC0', 'Public domain' => 'Public domain', 'CC BY 2.0' => 'CC BY 2.0', 'CC BY 4.0' => 'CC BY 4.0', 'CC BY-SA 2.0' => 'CC BY-SA 2.0', 'CC BY-SA 3.0' => 'CC BY-SA 3.0', 'CC BY-SA 4.0' => 'CC BY-SA 4.0', 'Unsplash' => 'Unsplash licence']]],
                    'source_url' => ['Link to the original (shown on the credit)', 'text', ['placeholder' => 'https://commons.wikimedia.org/wiki/File:…']],
                    'sort' => ['Sort order', 'number', []],
                    'status' => ['Active', 'bool', []],
                ],
            ],
            'partners' => [
                'table' => 'mobility_partners', 'title' => 'Flight partners', 'singular' => 'partner', 'icon' => 'fa-plane',
                'help' => 'Where the Flights tab sends customers (through /mobility/go/flights, which logs each click). Tokens: {from} {to} = IATA codes, {depart} {return} {/return} = YYYY-MM-DD, {depart_ddmm} {return_ddmm}, {adults}, {aid} = your affiliate ID, {click} = our click id (put it in the partner\'s sub-ID field to match commissions). A plain link without your affiliate ID earns no commission.',
                'columns' => ['name' => 'Partner', 'url_template' => 'URL template', 'affiliate_id' => 'Affiliate ID', 'clicks_30d' => 'Clicks (30 days)', 'is_default' => 'Default', 'status' => 'Active'],
                'fields' => [
                    'kind' => ['Kind', 'select', ['options' => ['flights' => 'Flights']]],
                    'name' => ['Name', 'text', ['required' => true]],
                    'url_template' => ['URL template', 'text', ['required' => true]],
                    'affiliate_id' => ['Affiliate ID', 'text', []],
                    'is_default' => ['Default partner', 'bool', []],
                    'status' => ['Active', 'bool', []],
                ],
            ],
        ];
    }

    private function operatorOptions(): array
    {
        $out = [];
        foreach ($this->db->table('pass_operators')->select('id, name, status')->where('deleted_at', null)->orderBy('name')->get()->getResult() as $o) {
            $out[$o->id] = $o->name . ($o->status === 'verified' ? '' : " ({$o->status})");
        }
        return $out;
    }

    private function res(string $key): array
    {
        $r = $this->resources()[$key] ?? null;
        if (!$r) throw \CodeIgniter\Exceptions\PageNotFoundException::forPageNotFound();
        return $r + ['key' => $key];
    }

    private function base(array $extra = []): array
    {
        return $extra + [
            'module' => 'Mobility',
            'resources' => $this->resources(),
            'newCount' => $this->db->table('mobility_requests')->where('status', 'new')->where('deleted_at', null)->countAllResults(),
            'locations' => $this->lib->locationNames(),
        ];
    }

    // ------------------------------------------------------------------ CRUD

    public function index($key)
    {
        $r = $this->res($key);
        $rows = $this->db->table($r['table'])->where('deleted_at', null)->orderBy('id', 'DESC')->get()->getResult();
        if ($key === 'partners') {
            $since = date('Y-m-d H:i:s', strtotime('-30 days'));
            foreach ($rows as $row) {
                $row->clicks_30d = $this->db->table('mobility_clicks')->where('partner_id', $row->id)->where('created_at >=', $since)->countAllResults();
            }
        }
        return view($this->Viewpath . '\list', $this->base(['r' => $r, 'rows' => $rows, 'title' => $r['title'], 'pageheading' => $r['title']]));
    }

    public function form($key, $id = null)
    {
        $r = $this->res($key);
        $row = $id ? $this->db->table($r['table'])->where('id', (int) $id)->where('deleted_at', null)->get()->getRow() : null;
        if ($id && !$row) throw \CodeIgniter\Exceptions\PageNotFoundException::forPageNotFound();
        $title = ($row ? 'Edit ' : 'Add ') . $r['singular'];
        return view($this->Viewpath . '\form', $this->base(['r' => $r, 'row' => $row, 'title' => $title, 'pageheading' => $title, 'errors' => session('errors') ?? []]));
    }

    public function save($key, $id = null)
    {
        $r = $this->res($key);
        $data = [];
        $errors = [];
        foreach ($r['fields'] as $f => [$label, $type, $opt]) {
            $v = $this->request->getPost($f);
            if ($type === 'image') {
                $file = $this->request->getFile($f);
                $current = $id ? ($this->db->table($r['table'])->select($f)->where('id', (int) $id)->get()->getRow()->$f ?? '') : '';
                if ($file && $file->getError() !== UPLOAD_ERR_NO_FILE && !$file->isValid()) {
                    $errors[$f] = in_array($file->getError(), [UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE], true)
                        ? 'That image is too large for the server (limit ' . ini_get('upload_max_filesize') . '). Use a smaller file.'
                        : 'The upload failed: ' . $file->getErrorString();
                    continue;
                }
                if ($file && $file->isValid() && !$file->hasMoved()) {
                    $ext = strtolower($file->getClientExtension());
                    $mime = $file->getMimeType();
                    if (!in_array($ext, ['jpg', 'jpeg', 'png', 'webp', 'svg'], true) || !preg_match('#^image/(jpeg|png|webp|svg\+xml)$#', (string) $mime)) {
                        $errors[$f] = 'Upload a JPG, PNG, WebP or SVG image'; continue;
                    }
                    if ($file->getSize() > 6 * 1024 * 1024) { $errors[$f] = 'Image is larger than 6 MB'; continue; }
                    $dir = 'image/' . ($opt['dir'] ?? $key);
                    if (!is_dir(FCPATH . $dir)) @mkdir(FCPATH . $dir, 0775, true);
                    $name = $file->getRandomName();
                    $file->move(FCPATH . $dir, $name);
                    $v = $dir . '/' . $name;
                } else {
                    $v = $current;
                }
                if (!empty($opt['required']) && !$v) $errors[$f] = "$label is required";
                $data[$f] = $v;
                continue;
            }
            switch ($type) {
                case 'bool': $v = $v ? 1 : 0; break;
                case 'number': $v = (int) $v; break;
                case 'money': $v = round(max(0, (float) $v), 2); break;
                case 'multiselect': $v = implode(',', array_map('intval', (array) $v)); break;
                case 'location': $v = (int) $v; if (!$this->lib->name($v)) $v = null; break;
                case 'time': $v = preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', (string) $v) ? $v : null; break;
                case 'tiers':
                    $tiers = [];
                    foreach (preg_split('/\r?\n/', (string) $v) as $n => $line) {
                        if (trim($line) === '') continue;
                        if (!preg_match('/^\s*(\d+)\s*(?:(\+)|[-–]\s*(\d+))?\s*(?:people|persons?|pax)?\s*=\s*\$?\s*([\d.]+)\s*(?:\/|per)?\s*(trip|person|pp|each|group|vehicle)?\s*$/i', $line, $m)) {
                            $errors[$f] = 'Line ' . ($n + 1) . ' should look like "3-8 = 12 per person" or "9+ = 9 per person"';
                            continue;
                        }
                        $min = (int) $m[1];
                        $max = !empty($m[2]) ? null : (isset($m[3]) && $m[3] !== '' ? (int) $m[3] : $min);
                        $per = in_array(strtolower($m[5] ?? ''), ['person', 'pp', 'each'], true) ? 'person' : 'trip';
                        if ($max !== null && $max < $min) { $errors[$f] = 'Line ' . ($n + 1) . ': the first number must be the smaller one'; continue; }
                        $tiers[] = ['min' => $min, 'max' => $max, 'price' => (float) $m[4], 'per' => $per];
                    }
                    usort($tiers, fn($a, $b) => $a['min'] <=> $b['min']);
                    for ($k = 1; $k < count($tiers); $k++) {
                        $prevMax = $tiers[$k - 1]['max'];
                        if ($prevMax === null || $tiers[$k]['min'] <= $prevMax) $errors[$f] = 'Group sizes overlap: check the numbers on each line';
                    }
                    $v = $tiers ? json_encode($tiers) : null;
                    break;
                case 'fares':
                    $fares = [];
                    foreach (preg_split('/\r?\n/', (string) $v) as $line) {
                        if (preg_match('/^\s*([^=]+?)\s*=\s*\$?\s*([\d.]+)\s*$/', $line, $m)) $fares[$m[1]] = (float) $m[2];
                    }
                    $v = $fares ? json_encode($fares) : null;
                    break;
                default: $v = trim((string) $v);
            }
            if (!empty($opt['required']) && ($v === null || $v === '' || ($type === 'money' && $v <= 0))) $errors[$f] = "$label is required";
            $data[$f] = $v ?? '';
        }
        // Transfers with group prices: the "from" price is the cheapest first tier when left empty.
        if (array_key_exists('price_tiers', $data) && $data['price_tiers'] && (float) ($data['price'] ?? 0) <= 0) {
            $t = json_decode($data['price_tiers'], true);
            $data['price'] = (float) ($t[0]['price'] ?? 0);
        }
        if (array_key_exists('price_tiers', $data) && (float) ($data['price'] ?? 0) <= 0 && !isset($errors['price_tiers'])) $errors['price'] = 'Add a price or group prices';
        if (array_key_exists('price_tiers', $data) && $data['price_tiers'] === '') $data['price_tiers'] = null;
        if ($key === 'kombi') $data['operator_id'] = (int) ($data['operator_id'] ?? 0) ?: null;
        if ($key === 'passes') {
            $data['operator_id'] = (int) ($data['operator_id'] ?? 0) ?: null;
            if ((float) ($data['price_month'] ?? 0) <= 0) $data['price_month'] = null;
            foreach (['from_place', 'to_place', 'depart_time', 'return_time', 'weekdays'] as $c) if (($data[$c] ?? '') === '') $data[$c] = null;
            if (($data['period'] ?? '') === 'Commute') {
                if (!$data['from_place'] || !$data['to_place']) $errors['from_place'] = 'A commute pass needs a pick-up area and a drop-off';
                if (!$data['depart_time']) $errors['depart_time'] = 'Morning pick-up time';
                if ((int) $data['seats'] < 1) $errors['seats'] = 'How many seats are on sale';
                $data['scope'] = 'Commute';
            }
            if ($errors) return redirect()->back()->withInput()->with('errors', $errors);
        }

        if (($data['is_default'] ?? 0) == 1) $this->db->table($r['table'])->update(['is_default' => 0]);
        $data['updated_at'] = date('Y-m-d H:i:s');
        if ($id) {
            $this->db->table($r['table'])->where('id', (int) $id)->update($data);
        } else {
            $data['created_at'] = $data['updated_at'];
            $this->db->table($r['table'])->insert($data);
        }
        return redirect()->to(base_url("modules/backend/mobility/$key"))->with('success', ucfirst($r['singular']) . ' saved');
    }

    public function delete($key, $id)
    {
        $r = $this->res($key);
        $this->db->table($r['table'])->where('id', (int) $id)->update(['deleted_at' => date('Y-m-d H:i:s')]);
        return redirect()->to(base_url("modules/backend/mobility/$key"))->with('success', ucfirst($r['singular']) . ' deleted');
    }

    // ------------------------------------------------------------------ requests inbox

    public function requests()
    {
        $kind = $this->request->getGet('kind');
        $status = $this->request->getGet('status');
        $q = trim((string) $this->request->getGet('q'));
        $b = $this->db->table('mobility_requests')->where('deleted_at', null);
        if (in_array($kind, Lib::KINDS, true)) $b->where('kind', $kind);
        if (in_array($status, Lib::STATUSES, true)) $b->where('status', $status);
        if ($q !== '') $b->groupStart()->like('ref', $q)->orLike('customer_name', $q)->orLike('phone', $q)->orLike('summary', $q)->groupEnd();
        $rows = $b->orderBy('id', 'DESC')->limit(500)->get()->getResult();

        $counts = [];
        foreach ($this->db->table('mobility_requests')->select('status, COUNT(*) n')->where('deleted_at', null)->groupBy('status')->get()->getResult() as $c) $counts[$c->status] = (int) $c->n;
        return view($this->Viewpath . '\requests', $this->base(['rows' => $rows, 'counts' => $counts, 'filter' => compact('kind', 'status', 'q'), 'title' => 'Booking requests', 'pageheading' => 'Booking requests']));
    }

    public function request($id)
    {
        $row = $this->db->table('mobility_requests')->where('id', (int) $id)->where('deleted_at', null)->get()->getRow();
        if (!$row) throw \CodeIgniter\Exceptions\PageNotFoundException::forPageNotFound();
        return view($this->Viewpath . '\request', $this->base(['row' => $row, 'details' => json_decode($row->details, true) ?: [], 'title' => $row->ref, 'pageheading' => 'Request ' . $row->ref]));
    }

    public function updateRequest($id)
    {
        $row = $this->db->table('mobility_requests')->where('id', (int) $id)->where('deleted_at', null)->get()->getRow();
        if (!$row) throw \CodeIgniter\Exceptions\PageNotFoundException::forPageNotFound();
        $bk = new \Modules\Mobility\Libraries\Bookings();
        $back = redirect()->to(base_url('modules/backend/mobility/requests/' . (int) $id));
        $now = date('Y-m-d H:i:s');
        $note = trim((string) $this->request->getPost('admin_note'));
        $action = (string) $this->request->getPost('action');

        switch ($action) {
            case 'send_quote': // price it and send the customer a pay link
                $quote = round((float) $this->request->getPost('quote'), 2);
                if ($quote <= 0) return $back->with('fail', 'Enter the price to charge');
                if ($row->payment_status !== 'unpaid') return $back->with('fail', 'This booking is already paid');
                $this->db->table('mobility_requests')->where('id', $row->id)->update([
                    'quote' => $quote, 'status' => 'quoted', 'admin_note' => $note, 'hold_until' => date('Y-m-d H:i:s', strtotime('+48 hours')), 'updated_at' => $now,
                ]);
                $bk->sendQuote($bk->find($row->ref));
                return $back->with('success', 'Price sent. The customer can pay for 48 hours by the link in their email and WhatsApp.');
            case 'cancel':
                $reason = trim((string) $this->request->getPost('reason'));
                if (mb_strlen($reason) < 4) return $back->with('fail', 'Give the customer a reason');
                $bk->cancel($row, $reason, 'Bus263');
                return $back->with('success', $row->payment_status === 'paid' ? 'Cancelled. Refund the customer, then press "Mark refunded".' : 'Cancelled and the customer was told.');
            case 'refunded':
                if ($row->payment_status !== 'refund_due') return $back->with('fail', 'Nothing to refund');
                $this->db->table('mobility_requests')->where('id', $row->id)->update(['payment_status' => 'refunded', 'admin_note' => trim($note . "\nRefunded $now"), 'updated_at' => $now]);
                return $back->with('success', 'Marked as refunded');
            case 'complete':
                if ($row->status !== 'confirmed') return $back->with('fail', 'Only confirmed bookings can be completed');
                $this->db->table('mobility_requests')->where('id', $row->id)->update(['status' => 'completed', 'updated_at' => $now]);
                return $back->with('success', 'Marked as completed');
            case 'mark_paid': // paid outside Finivex (e.g. cash at our office)
                $amount = round((float) $this->request->getPost('amount'), 2);
                if ($amount <= 0) return $back->with('fail', 'Enter the amount received');
                [$ok, $msg] = $bk->markPaid($row->ref, $amount, ['reference' => 'Manual: ' . mb_substr(trim((string) $this->request->getPost('reference')), 0, 60)]);
                return $back->with($ok ? 'success' : 'fail', $ok ? 'Payment recorded and the booking is confirmed' : $msg);
            case 'resend':
                if ($row->payment_status === 'paid') $bk->notifyPaid($row);
                elseif ($row->status === 'quoted') $bk->sendQuote($row);
                return $back->with('success', 'Messages sent again');
        }
        $this->db->table('mobility_requests')->where('id', $row->id)->update(['admin_note' => $note, 'updated_at' => $now]);
        return $back->with('success', 'Note saved');
    }

    // ------------------------------------------------------------ payouts

    public function payouts()
    {
        $bk = new \Modules\Mobility\Libraries\Bookings();
        $bk->expireHolds();
        $ops = $this->db->table('pass_operators')->where('deleted_at', null)->orderBy('name')->get()->getResult();
        $rows = [];
        foreach ($ops as $o) {
            $m = $bk->partnerMoney((int) $o->id);
            if ($m['sales'] > 0 || $m['paid_out'] > 0) $rows[] = ['op' => $o, 'm' => $m];
        }
        usort($rows, fn ($a, $b) => $b['m']['owed'] <=> $a['m']['owed']);
        $history = $this->db->query('SELECT p.*, o.name FROM partner_payouts p JOIN pass_operators o ON o.id = p.operator_id ORDER BY p.id DESC LIMIT 100')->getResult();
        $platform = $this->db->query("SELECT COALESCE(SUM(paid_amount),0) sales, COALESCE(SUM(commission),0) commission FROM mobility_requests WHERE payment_status = 'paid' AND deleted_at IS NULL")->getRow();
        $refunds = $this->db->table('mobility_requests')->where('payment_status', 'refund_due')->where('deleted_at', null)->get()->getResult();
        return view($this->Viewpath . '\\payouts', $this->base(['rows' => $rows, 'history' => $history, 'platform' => $platform, 'refunds' => $refunds,
            'title' => 'Payouts', 'pageheading' => 'Partner payouts', 'current' => 'payouts']));
    }

    public function savePayout()
    {
        $op = $this->db->table('pass_operators')->where('id', (int) $this->request->getPost('operator_id'))->get()->getRow();
        $amount = round((float) $this->request->getPost('amount'), 2);
        $method = (string) $this->request->getPost('method');
        $ref = mb_substr(trim((string) $this->request->getPost('reference')), 0, 80);
        $back = redirect()->to(base_url('modules/backend/mobility/payouts'));
        if (!$op || $amount <= 0) return $back->with('fail', 'Choose the partner and the amount paid');
        $owed = (new \Modules\Mobility\Libraries\Bookings())->partnerMoney((int) $op->id)['owed'];
        if ($amount > $owed + 0.01) return $back->with('fail', 'That is more than the $' . number_format($owed, 2) . ' owed');
        $method = $method ?: ($op->payout_method ?: 'other');
        // Bus263 pays the transfer: the customer's booking fee already covers it, so the partner gets it all.
        [$fee, $net] = [0.0, $amount];
        $this->db->table('partner_payouts')->insert([
            'operator_id' => $op->id, 'amount' => $amount, 'fee' => $fee, 'method' => $method, 'reference' => $ref,
            'note' => mb_substr(trim((string) $this->request->getPost('note')), 0, 255), 'created_at' => date('Y-m-d H:i:s'),
        ]);
        $first = explode(' ', trim((string) $op->contact_name))[0] ?: $op->name;
        $amt = '$' . number_format($net, 2);
        $label = \Modules\Mobility\Libraries\AppSettings::PAYOUT_METHODS[$method] ?? ucfirst($method);
        \Modules\Mobility\Libraries\Notify::whatsapp($op->phone, 'payout_sent', [$first, $amt, $label, $ref ?: '-'], 'PAYOUT-' . $op->id);
        \Modules\Mobility\Libraries\Notify::email((string) $op->email, "We have paid you $amt", 'Payout sent', "Hi $first, we have paid you $amt.", [['From your balance', '$' . number_format($amount, 2)], ['Sending fee', '$' . number_format($fee, 2)], ['You receive', $amt], ['Method', $label], ['Reference', $ref ?: '-']], null, 'payout_sent');
        return $back->with('success', 'Payout recorded and ' . esc($op->name) . " told. Send them $amt" . ($fee > 0 ? ' ($' . number_format($fee, 2) . ' sending fee kept)' : ''));
    }

    // ------------------------------------------------------------ payments & messages

    public function messages()
    {
        $log = $this->db->table('notification_log')->orderBy('id', 'DESC')->limit(60)->get()->getResult();
        $pg = new \Modules\Paymethod\Controllers\Api\Paymentgateway();
        return view($this->Viewpath . '\\messages', $this->base(['cfg' => \Modules\Mobility\Libraries\AppSettings::all(), 'log' => $log, 'online' => $pg->onlineAvailable(),
            'title' => 'Payments & messages', 'pageheading' => 'Payments & messages', 'current' => 'messages']));
    }

    public function saveMessages()
    {
        $back = redirect()->to(base_url('modules/backend/mobility/messages'));
        $S = '\Modules\Mobility\Libraries\Notify';
        $test = (string) $this->request->getPost('test');
        if ($test === 'email') {
            $to = trim((string) $this->request->getPost('test_to'));
            $ok = $S::email($to, 'Test email from Bus263', 'It works', 'This is a test email from your Bus263 admin. Booking emails will look like this.', [['Sent', date('j M Y H:i')]], null, 'test');
            return $back->with($ok ? 'success' : 'fail', $ok ? "Test email sent to $to" : 'The test email failed. See the log below.');
        }
        if ($test === 'whatsapp') {
            $to = trim((string) $this->request->getPost('test_to'));
            $ok = $S::whatsapp($to, 'admin_alert', ['test message from your Bus263 admin, ' . date('j M H:i')]);
            return $back->with($ok ? 'success' : 'fail', $ok ? "Test WhatsApp sent to $to" : 'The WhatsApp test failed. See the log below.');
        }
        $keys = ['car_markup_day', 'pass_markup_person', 'hold_minutes', 'mailtrap_token', 'mailtrap_inbox_id', 'mail_from_email', 'mail_from_name', 'mail_reply_to',
            'wa_phone_id', 'wa_token', 'wa_tpl_prefix', 'wa_lang', 'wa_version', 'admin_alert_email', 'admin_alert_phone', 'ga_measurement_id', 'mail_bcc'];
        $secret = ['mailtrap_token', 'wa_token'];
        $pairs = [];
        foreach ($keys as $k) {
            $v = trim((string) $this->request->getPost($k));
            if (in_array($k, $secret, true) && $v === '') continue; // empty = keep the saved secret
            $pairs[$k] = $v;
        }
        foreach ($secret as $k) if ($this->request->getPost("clear_$k")) $pairs[$k] = '';
        foreach (['car_markup_day' => 'Car hire fee', 'pass_markup_person' => 'Pass fee'] as $k => $label) {
            $f = (float) ($pairs[$k] ?? 0);
            if ($f < 0 || $f > 50) return $back->with('fail', "$label must be between \$0 and \$50");
            $pairs[$k] = (string) round($f, 2);
        }
        $hm = (int) ($pairs['hold_minutes'] ?? 30);
        if ($hm < 10 || $hm > 180) return $back->with('fail', 'Hold time must be between 10 and 180 minutes');
        if (($pairs['mail_from_email'] ?? '') !== '' && !filter_var($pairs['mail_from_email'], FILTER_VALIDATE_EMAIL)) return $back->with('fail', 'Sender email is not valid');
        \Modules\Mobility\Libraries\AppSettings::set($pairs);
        return $back->with('success', 'Saved');
    }

    // ------------------------------------------------------------ pass operators

    public function operators()
    {
        $status = $this->request->getGet('status');
        $b = $this->db->table('pass_operators')->where('deleted_at', null);
        if (in_array($status, ['pending', 'verified', 'suspended'], true)) $b->where('status', $status);
        $rows = $b->orderBy("FIELD(status, 'pending', 'verified', 'suspended')", '', false)->orderBy('id', 'DESC')->get()->getResult();
        foreach ($rows as $r) {
            $r->passes = $this->db->table('mobility_passes')->where('operator_id', $r->id)->where('deleted_at', null)->where('status', 1)->countAllResults();
            $r->cars = $this->db->table('mobility_cars')->where('operator_id', $r->id)->where('deleted_at', null)->where('status', 1)->countAllResults();
        }
        $counts = [];
        foreach ($this->db->table('pass_operators')->select('status, COUNT(*) n')->where('deleted_at', null)->groupBy('status')->get()->getResult() as $c) $counts[$c->status] = (int) $c->n;
        return view($this->Viewpath . '\\pass_operators', $this->base(['rows' => $rows, 'counts' => $counts, 'status' => $status, 'title' => 'Partners', 'pageheading' => 'Partners', 'current' => 'pass-operators']));
    }

    public function updateOperator($id)
    {
        $op = $this->db->table('pass_operators')->where('id', (int) $id)->where('deleted_at', null)->get()->getRow();
        if (!$op) throw \CodeIgniter\Exceptions\PageNotFoundException::forPageNotFound();
        $status = $this->request->getPost('status');
        if (!in_array($status, ['pending', 'verified', 'suspended'], true)) $status = $op->status;
        $data = ['status' => $status, 'admin_note' => trim((string) $this->request->getPost('admin_note')), 'updated_at' => date('Y-m-d H:i:s')];
        if ($status === 'verified' && $op->status !== 'verified') $data['verified_at'] = date('Y-m-d H:i:s');
        $this->db->table('pass_operators')->where('id', $op->id)->update($data);
        if ($status === 'suspended') $this->db->table('pass_operator_tokens')->where('operator_id', $op->id)->delete();
        if ($status === 'verified' && $op->status !== 'verified') {
            $first = explode(' ', trim((string) $op->contact_name))[0] ?: $op->name;
            $dash = \Modules\Mobility\Libraries\AppSettings::siteUrl() . '/operators';
            \Modules\Mobility\Libraries\Notify::whatsapp($op->phone, 'partner_verified', [$first, $dash], 'PARTNER-' . $op->id);
            \Modules\Mobility\Libraries\Notify::email((string) $op->email, 'You are verified on Bus263', 'Your account is verified', "Hi $first, you can now list and sell on Bus263. Customers pay online and you see every booking in your dashboard.", [], ['Open your dashboard', $dash], 'partner_verified');
        }
        $word = ['verified' => 'verified: their listings are live and they were told', 'suspended' => 'suspended: their passes are hidden', 'pending' => 'set back to pending'][$status];
        return redirect()->to(base_url('modules/backend/mobility/pass-operators'))->with('success', esc($op->name) . " $word");
    }

    // ------------------------------------------------------------ route requests

    public function routeRequests()
    {
        $routes = $this->lib->routes(null, null, true);
        $voters = [];
        if ($routes) {
            $in = implode(',', array_map(fn ($r) => (int) $r['id'], $routes));
            foreach ($this->db->query("SELECT * FROM route_votes WHERE route_request_id IN ($in) ORDER BY id")->getResult() as $v) $voters[(int) $v->route_request_id][] = $v;
        }
        return view($this->Viewpath . '\\route_requests', $this->base(['routes' => $routes, 'voters' => $voters, 'title' => 'Route requests', 'pageheading' => 'Route requests', 'current' => 'route-requests']));
    }

    public function updateRoute($id)
    {
        $action = $this->request->getPost('action');
        $now = date('Y-m-d H:i:s');
        $b = $this->db->table('route_requests')->where('id', (int) $id);
        if ($action === 'close') $b->update(['status' => 'closed', 'updated_at' => $now]);
        elseif ($action === 'reopen') $b->update(['status' => 'open', 'updated_at' => $now]);
        elseif ($action === 'delete') $b->update(['deleted_at' => $now]);
        return redirect()->to(base_url('modules/backend/mobility/route-requests'))->with('success', 'Route request updated');
    }

    // ------------------------------------------------------------ confirm bus tickets with the coach company

    /** Paid bus tickets still waiting for the coach company's reference (Processing), next departures first. */
    public function confirmations()
    {
        $rows = $this->db->query(
            "SELECT t.booking_id, t.trip_id, DATE(t.journeydata) day, t.pick_location_id, t.drop_location_id, GROUP_CONCAT(t.seatnumber) seats, SUM(t.totalseat) pax,
                    MAX(t.passenger_name) passenger_name, MAX(t.passenger_phone) passenger_phone, MIN(t.created_at) created_at, MAX(t.operator_ref) operator_ref,
                    COALESCE(c.name, tr.company_name) company, MAX(c.contracted) contracted, pl.name pick, dl.name dropname, MAX(u.login_email) email
             FROM tickets t LEFT JOIN trips tr ON tr.id = t.trip_id LEFT JOIN coach_companies c ON c.id = tr.company_id
             LEFT JOIN locations pl ON pl.id = t.pick_location_id LEFT JOIN locations dl ON dl.id = t.drop_location_id LEFT JOIN users u ON u.id = t.passanger_id
             WHERE t.deleted_at IS NULL AND t.payment_status = 'paid' AND t.cancel_status = '0' AND t.refund = '0' AND DATE(t.journeydata) >= CURDATE()
               AND (t.operator_ref IS NULL OR t.operator_ref = '') AND COALESCE(t.channel, '') NOT IN ('counter', 'agent') AND COALESCE(c.contracted, 0) = 0
             GROUP BY t.booking_id, t.trip_id, DATE(t.journeydata), t.pick_location_id, t.drop_location_id
             ORDER BY DATE(t.journeydata), t.booking_id"
        )->getResult();
        return view($this->Viewpath . '\\confirmations', $this->base(['rows' => $rows, 'title' => 'Confirm bookings', 'pageheading' => 'Confirm bookings with coach companies', 'current' => 'confirmations']));
    }

    /** Save the coach company's reference for one trip of a booking; once every trip has one, email the Booked e-ticket. */
    public function confirm($bookingId)
    {
        $ref = strtoupper(trim((string) $this->request->getPost('operator_ref')));
        $tripId = (int) $this->request->getPost('trip_id');
        $day = (string) $this->request->getPost('day');
        if ($ref === '' || strlen($ref) > 40 || !preg_match('/^[A-Z0-9 \\/._-]+$/', $ref)) {
            return redirect()->back()->with('fail', 'Enter the coach company\'s booking reference (letters, numbers, - / . _).');
        }
        $this->db->table('tickets')->where('booking_id', $bookingId)->where('trip_id', $tripId)->where('DATE(journeydata)', $day)->where('deleted_at', null)
            ->update(['operator_ref' => $ref, 'operator_booked_at' => date('Y-m-d H:i:s'), 'updated_at' => date('Y-m-d H:i:s')]);
        $msg = "Saved $ref for $bookingId.";
        $d = \Modules\Mobility\Libraries\Emails::ticketData((string) $bookingId);
        if ($d && $d['status'] === 'Booked') {
            $to = $d['email'];
            $sent = false;
            if (filter_var($to, FILTER_VALIDATE_EMAIL)) {
                $t = \Modules\Mobility\Libraries\Emails::ticketEmail($d);
                $sent = \Modules\Mobility\Libraries\Notify::rawEmail($to, $t['subject'], $t['html'], 'bus_ticket_booked', (string) $bookingId, $t['attachments'] ?? []);
            }
            $msg .= $sent ? " Booked: the e-ticket went to $to." : ' Booked. No email on the booking, so send the e-ticket from the tracking page (WhatsApp or email).';
        }
        return redirect()->to(base_url('modules/backend/mobility/confirmations'))->with('success', $msg);
    }

    // ------------------------------------------------------------ booking rules

    public function settings()
    {
        $ws = $this->db->table('websettings')->get()->getRow();
        return view($this->Viewpath . '\settings', $this->base(['ws' => $ws, 'title' => 'Booking rules', 'pageheading' => 'Booking rules', 'current' => 'settings']));
    }

    public function saveSettings()
    {
        $cut = round((float) $this->request->getPost('booking_cutoff_hours'), 1);
        $lay = (int) $this->request->getPost('min_layover_minutes');
        if ($cut < 0 || $cut > 72) return redirect()->back()->with('fail', 'Booking cut-off must be between 0 and 72 hours');
        if ($lay < 30 || $lay > 1440) return redirect()->back()->with('fail', 'Minimum self-transfer time must be between 30 minutes and 24 hours');
        $this->db->table('websettings')->update(['booking_cutoff_hours' => $cut, 'min_layover_minutes' => $lay]);
        return redirect()->to(base_url('modules/backend/mobility/settings'))->with('success', 'Booking rules saved');
    }

    // ------------------------------------------------------------ bus stop times

    public function stops()
    {
        $trips = $this->db->query("SELECT t.id, t.company_name, t.stoppage, t.journey_hour, s.start_time, t.status,
                (SELECT COUNT(*) FROM trip_stop_times x WHERE x.trip_id = t.id) AS timed
            FROM trips t LEFT JOIN schedules s ON s.id = t.schedule_id
            WHERE t.deleted_at IS NULL ORDER BY t.company_name, t.id")->getResult();
        $names = $this->lib->locationNames();
        foreach ($trips as $t) {
            $ids = array_values(array_filter(explode(',', (string) $t->stoppage)));
            $t->route = ($names[$ids[0] ?? 0] ?? '?') . ' → ' . ($names[end($ids) ?: 0] ?? '?');
            $t->stops = count($ids);
        }
        return view($this->Viewpath . '\stops', $this->base(['trips' => $trips, 'title' => 'Bus stop times', 'pageheading' => 'Bus stop times', 'current' => 'stops']));
    }

    public function stopForm($id)
    {
        $trip = $this->db->query('SELECT t.*, s.start_time FROM trips t LEFT JOIN schedules s ON s.id = t.schedule_id WHERE t.id = ? AND t.deleted_at IS NULL', [(int) $id])->getRow();
        if (!$trip) throw \CodeIgniter\Exceptions\PageNotFoundException::forPageNotFound();
        $offsets = [];
        foreach ($this->db->table('trip_stop_times')->where('trip_id', $trip->id)->get()->getResult() as $r) $offsets[$r->location_id] = (int) $r->offset_min;
        $ids = array_values(array_filter(explode(',', (string) $trip->stoppage)));
        return view($this->Viewpath . '\stop_form', $this->base(['trip' => $trip, 'ids' => $ids, 'offsets' => $offsets, 'title' => 'Stop times', 'pageheading' => 'Stop times · ' . $trip->company_name, 'current' => 'stops']));
    }

    public function saveStops($id)
    {
        $trip = $this->db->table('trips')->where('id', (int) $id)->where('deleted_at', null)->get()->getRow();
        if (!$trip) throw \CodeIgniter\Exceptions\PageNotFoundException::forPageNotFound();
        $ids = array_values(array_filter(explode(',', (string) $trip->stoppage)));
        $in = (array) $this->request->getPost('offset');
        $rows = []; $prev = -1;
        foreach ($ids as $seq => $loc) {
            $v = $seq === 0 ? 0 : (int) ($in[$loc] ?? -1);
            if ($v <= $prev && $seq > 0) {
                return redirect()->back()->withInput()->with('fail', 'Each stop must come after the one before it (check stop ' . ($seq + 1) . ')');
            }
            $rows[] = ['trip_id' => $trip->id, 'location_id' => (int) $loc, 'seq' => $seq, 'offset_min' => $v];
            $prev = $v;
        }
        $this->db->transStart();
        $this->db->table('trip_stop_times')->where('trip_id', $trip->id)->delete();
        $this->db->table('trip_stop_times')->insertBatch($rows);
        $this->db->table('trips')->where('id', $trip->id)->update(['journey_hour' => round(end($rows)['offset_min'] / 60, 1)]);
        $this->db->transComplete();
        return redirect()->to(base_url('modules/backend/mobility/stops'))->with('success', 'Stop times saved for ' . $trip->company_name);
    }
}
