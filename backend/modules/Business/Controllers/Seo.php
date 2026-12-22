<?php

namespace Modules\Business\Controllers;

use App\Controllers\BaseController;
use Modules\Business\Libraries\LiveSeats;
use Modules\Business\Libraries\RouteDirectory;
use Modules\Mobility\Libraries\AppSettings;

/**
 * The public, crawlable face of Bus263's bus network, rendered on the server so search engines and AI crawlers see it
 * without running the React app:
 *   /bus                     every route, by city
 *   /bus/harare-to-bulawayo  one route: timetable, operators, fares, FAQ, schema.org data, Book buttons
 *   /sitemap-routes.xml      the route pages
 *   /llms.txt                what Bus263 is and how AI assistants can use it
 *   /mcp                     MCP server (Streamable HTTP, JSON-RPC): AI assistants search departures and get booking links
 */
class Seo extends BaseController
{
    private RouteDirectory $dir;
    private const MCP_VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'];

    public function __construct()
    {
        $this->dir = new RouteDirectory();
    }

    // ------------------------------------------------------------------ pages

    public function index()
    {
        $site = $this->site();
        $routes = $this->dir->routes();
        $byCity = [];
        foreach ($routes as $r) $byCity[$r['from']['short']][] = $r;
        uksort($byCity, fn ($a, $b) => count($byCity[$b]) <=> count($byCity[$a]) ?: strcmp($a, $b));
        $cities = count(array_unique(array_merge(array_map(fn ($r) => $r['from']['id'], $routes), array_map(fn ($r) => $r['to']['id'], $routes))));
        $ops = $this->operators();

        $body = '<nav class="crumbs"><a href="/">Bus263</a> › Bus routes</nav>'
            . '<h1>Bus routes and timetables</h1>'
            . '<p class="lead">' . count($routes) . ' bus routes between ' . $cities . ' cities and towns in Zimbabwe and South Africa, run by ' . count($ops) . ' coach companies: '
            . self::e(implode(', ', $ops)) . '. Compare departure times and fares, pick your seat and pay online for an instant e-ticket.</p>'
            . $this->searchForm(null, null);
        $popular = array_slice($routes, 0, 12);
        $body .= '<h2>Popular routes</h2><div class="cards">';
        foreach ($popular as $r) $body .= $this->routeCard($r);
        $body .= '</div>';
        foreach ($byCity as $city => $list) {
            $body .= '<h2 id="' . RouteDirectory::slug($city) . '">Buses from ' . self::e($city) . '</h2><ul class="links">';
            usort($list, fn ($a, $b) => strcmp($a['to']['short'], $b['to']['short']));
            foreach ($list as $r) $body .= '<li><a href="/bus/' . $r['slug'] . '">' . self::e($city . ' to ' . $r['to']['short']) . '</a> <span>' . $r['departures'] . ' a day · from $' . self::money($r['min_fare']) . '</span></li>';
            $body .= '</ul>';
        }
        $ld = [
            '@context' => 'https://schema.org', '@graph' => [
                ['@type' => 'BreadcrumbList', 'itemListElement' => [
                    ['@type' => 'ListItem', 'position' => 1, 'name' => 'Bus263', 'item' => "$site/"],
                    ['@type' => 'ListItem', 'position' => 2, 'name' => 'Bus routes', 'item' => "$site/bus"],
                ]],
                ['@type' => 'ItemList', 'name' => 'Bus routes on Bus263', 'numberOfItems' => count($routes), 'itemListElement' => array_map(fn ($r, $i) => [
                    '@type' => 'ListItem', 'position' => $i + 1, 'url' => "$site/bus/{$r['slug']}", 'name' => $r['from']['short'] . ' to ' . $r['to']['short'] . ' bus',
                ], $popular, array_keys($popular))],
            ],
        ];
        return $this->page(
            'Bus routes, timetables & fares in Zimbabwe and South Africa | Bus263',
            'All ' . count($routes) . ' bus routes on Bus263: departure times, fares and coach companies between ' . $cities . ' cities. Book your seat online and get an instant e-ticket.',
            '/bus', $body, $ld
        );
    }

    public function route($slug = '')
    {
        $site = $this->site();
        $slug = strtolower((string) $slug);
        $pair = $this->dir->parse($slug);
        $P = $this->dir->places();
        if (!$pair) return $this->notFound();
        [$f, $t] = $pair;
        $from = $P[$f];
        $to = $P[$t];
        $deps = $this->dir->departures($f, $t);
        $A = $from['short'];
        $B = $to['short'];
        $back = $this->dir->departures($t, $f) ? RouteDirectory::routeSlug($to, $from) : null;
        $related = $this->dir->related($f, $t);

        if (!$deps) {
            // a real place pair we don't sell: say so, keep it out of the index, point at what we do have
            $body = '<nav class="crumbs"><a href="/">Bus263</a> › <a href="/bus">Bus routes</a> › ' . self::e("$A to $B") . '</nav>'
                . '<h1>' . self::e("$A to $B bus") . '</h1><p class="lead">There are no buses from ' . self::e($A) . ' to ' . self::e($B) . ' on Bus263 right now. You can ask for this route and coach companies can offer it.</p>'
                . '<p><a class="btn" href="/passes">Request a route</a></p>' . $this->relatedBlock($related);
            return $this->page(self::e("$A to $B bus") . ' | Bus263', "Buses from $A to $B on Bus263.", "/bus/$slug", $body, null, false, 404);
        }

        $ops = array_values(array_unique(array_map(fn ($d) => $d['operator'], $deps)));
        $fares = array_map(fn ($d) => $d['fare'], $deps);
        $mins = array_filter(array_map(fn ($d) => $d['minutes'], $deps));
        $fast = $mins ? min($mins) : null;
        $typical = $mins ? (int) round(array_sum($mins) / count($mins)) : null;
        $first = $deps[0];
        $last = $deps[count($deps) - 1];
        $cheap = $deps[array_search(min($fares), $fares)];
        $date = date('Y-m-d', strtotime('+1 day'));
        $book = fn (string $d) => '/booking?from=' . $f . '&to=' . $t . '&date=' . $d;
        $luggage = array_filter(array_map(fn ($d) => $d['luggage_kg'], $deps));
        $live = array_values(array_filter($ops, fn ($o) => LiveSeats::sourceFor($o)));

        $summary = count($deps) . ' bus' . (count($deps) > 1 ? 'es' : '') . ' a day from ' . $A . ' to ' . $B . ' with ' . self::listing($ops)
            . '. Fares from $' . self::money(min($fares)) . ($fast ? ', journey from ' . RouteDirectory::duration($fast) : '') . '. First bus ' . $first['depart'] . ', last bus ' . $last['depart'] . '.';

        $body = '<nav class="crumbs"><a href="/">Bus263</a> › <a href="/bus">Bus routes</a> › <a href="/bus#' . $from['slug'] . '">' . self::e($A) . '</a> › ' . self::e($B) . '</nav>'
            . '<h1>' . self::e("$A to $B bus tickets") . '</h1>'
            . '<p class="lead">' . self::e($summary) . ' Compare every departure, pick your seat and pay online for an instant e-ticket.</p>'
            . '<div class="facts">'
            . '<div><b>' . count($deps) . '</b><span>buses a day</span></div>'
            . '<div><b>$' . self::money(min($fares)) . '</b><span>cheapest fare</span></div>'
            . ($fast ? '<div><b>' . RouteDirectory::duration($fast) . '</b><span>fastest journey</span></div>' : '')
            . '<div><b>' . count($ops) . '</b><span>coach compan' . (count($ops) > 1 ? 'ies' : 'y') . '</span></div>'
            . '</div>'
            . $this->searchForm($f, $t, $date);

        $body .= '<h2>' . self::e("$A to $B timetable") . '</h2><div class="table"><table><thead><tr><th>Departs</th><th>Arrives</th><th>Journey</th><th>Coach company</th><th>Fare</th><th></th></tr></thead><tbody>';
        foreach ($deps as $d) {
            $op = $d['operator_slug'] ? '<a href="/operator/' . self::e($d['operator_slug']) . '">' . self::e($d['operator']) . '</a>' : self::e($d['operator']);
            $via = $d['via'] ? '<small>via ' . self::e(implode(', ', array_slice($d['via'], 0, 4)) . (count($d['via']) > 4 ? '…' : '')) . '</small>' : '';
            $body .= '<tr><td><b>' . $d['depart'] . '</b></td><td>' . $d['arrive'] . ($d['next_day'] ? ' <small>+1 day</small>' : '') . '</td><td>' . ($d['minutes'] ? RouteDirectory::duration($d['minutes']) : '') . '</td>'
                . '<td>' . $op . $via . '</td><td><b>$' . self::money($d['fare']) . '</b></td><td><a class="btn sm" href="' . $book($date) . '" rel="nofollow">Book</a></td></tr>';
        }
        $body .= '</tbody></table></div><p class="note">Fares are each coach company\'s own ticket price in US dollars; a small booking fee is added at checkout. Times are the published timetable: check the live departure list for your date before you travel.</p>';

        $faq = [
            ["How long is the bus from $A to $B?", $fast ? "The fastest bus takes about " . RouteDirectory::duration($fast) . ($typical && $typical - $fast >= 20 ? ", and most take about " . RouteDirectory::duration($typical) : '') . '.' : "Journey times depend on the coach company."],
            ["What time is the first and last bus from $A to $B?", "The first bus leaves $A at {$first['depart']} ({$first['operator']}) and the last at {$last['depart']} ({$last['operator']})."],
            ["How much is a bus ticket from $A to $B?", 'Fares start at $' . self::money(min($fares)) . " with {$cheap['operator']}" . (max($fares) > min($fares) ? ' and go up to $' . self::money(max($fares)) : '') . '. Children pay less on most coaches.'],
            ["Which bus companies go from $A to $B?", self::listing($ops) . '.'],
            ["Can I choose my seat?", $live ? 'Yes. For ' . self::listing($live) . ' you see the real seat map with seats already taken, and you pick your own seat before you pay.' : 'Yes, you pick your seat on the seat map before you pay.'],
            ["How do I pay and get my ticket?", 'Book on Bus263, pay online at checkout, and your e-ticket is sent to you straight away. Show it on your phone when you board. Online booking closes 2 hours before departure.'],
        ];
        if ($luggage) $faq[] = ["How much luggage can I take?", 'Each passenger can bring up to ' . self::money(min($luggage)) . ' kg free on most buses on this route; extra luggage may be charged by the coach company.'];
        if ($back) $faq[] = ["Is there a bus back from $B to $A?", "Yes, see the $B to $A timetable."];

        $body .= '<h2>Good to know</h2><div class="faq">';
        foreach ($faq as [$q, $a]) {
            $link = str_starts_with($q, 'Is there a bus back') ? ' <a href="/bus/' . $back . '">' . self::e("$B to $A buses") . '</a>' : '';
            $body .= '<details><summary>' . self::e($q) . '</summary><p>' . self::e($a) . $link . '</p></details>';
        }
        $body .= '</div>' . $this->relatedBlock($related);

        $trips = [];
        foreach (array_slice($deps, 0, 40) as $d) {
            $trips[] = [
                '@type' => 'BusTrip', 'name' => "{$d['operator']} {$d['depart']} $A to $B",
                'departureBusStop' => ['@type' => 'BusStation', 'name' => $A], 'arrivalBusStop' => ['@type' => 'BusStation', 'name' => $B],
                'departureTime' => $d['depart'] . ':00', 'arrivalTime' => $d['arrive'] . ':00',
                'provider' => ['@type' => 'Organization', 'name' => $d['operator']],
                'offers' => ['@type' => 'Offer', 'price' => self::money($d['fare']), 'priceCurrency' => 'USD', 'url' => $site . $book($date), 'availability' => 'https://schema.org/InStock'],
            ];
        }
        $ld = ['@context' => 'https://schema.org', '@graph' => [
            ['@type' => 'BreadcrumbList', 'itemListElement' => [
                ['@type' => 'ListItem', 'position' => 1, 'name' => 'Bus263', 'item' => "$site/"],
                ['@type' => 'ListItem', 'position' => 2, 'name' => 'Bus routes', 'item' => "$site/bus"],
                ['@type' => 'ListItem', 'position' => 3, 'name' => "$A to $B", 'item' => "$site/bus/$slug"],
            ]],
            ['@type' => 'FAQPage', 'mainEntity' => array_map(fn ($x) => ['@type' => 'Question', 'name' => $x[0], 'acceptedAnswer' => ['@type' => 'Answer', 'text' => $x[1]]], $faq)],
            ['@type' => 'ItemList', 'name' => "$A to $B bus timetable", 'numberOfItems' => count($trips), 'itemListElement' => array_map(fn ($x, $i) => ['@type' => 'ListItem', 'position' => $i + 1, 'item' => $x], $trips, array_keys($trips))],
        ]];
        return $this->page(
            "$A to $B Bus Tickets: Timetable & Fares from $" . self::money(min($fares)) . ' | Bus263',
            "Book $A to $B bus tickets online. " . count($deps) . " buses a day with " . (count($ops) > 3 ? implode(', ', array_slice($ops, 0, 3)) . ' and ' . (count($ops) - 3) . ' more' : self::listing($ops)) . ", from $" . self::money(min($fares)) . ". First bus {$first['depart']}, last {$last['depart']}. Pick your seat, instant e-ticket.",
            "/bus/$slug", $body, $ld
        );
    }

    public function sitemap()
    {
        $site = $this->site();
        $x = '<?xml version="1.0" encoding="UTF-8"?>' . "\n" . '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' . "\n";
        $x .= "  <url><loc>$site/bus</loc><changefreq>weekly</changefreq><priority>0.9</priority></url>\n";
        foreach ($this->dir->routes() as $i => $r) {
            $p = $i < 30 ? '0.8' : ($r['from']['country'] === 'Zimbabwe' || $r['departures'] > 2 ? '0.6' : '0.5');
            $x .= "  <url><loc>$site/bus/{$r['slug']}</loc><changefreq>weekly</changefreq><priority>$p</priority></url>\n";
        }
        $x .= '</urlset>' . "\n";
        return $this->response->setHeader('Content-Type', 'application/xml; charset=UTF-8')->setHeader('Cache-Control', 'public, max-age=3600')->setBody($x);
    }

    public function llms()
    {
        $site = $this->site();
        $routes = $this->dir->routes();
        $ops = $this->operators();
        $t = "# Bus263\n\n> Bus263 ($site) is a bus ticket booking site for Zimbabwe and Southern Africa. Travellers compare every intercity coach on a route, see real seat maps, "
            . "pick a seat and pay online for an instant e-ticket. It also sells train tickets, car hire with or without a driver, and city commuter passes.\n\n"
            . "- " . count($routes) . " bus routes, coach companies: " . implode(', ', $ops) . "\n"
            . "- Fares are in US dollars and are the coach company's own price; a small booking fee is added at checkout\n"
            . "- Online booking closes 2 hours before departure; e-tickets are shown on a phone when boarding\n"
            . "- Live seat availability for Extra City, CAG, Road Wolf and CityLink comes straight from the coach company\n\n"
            . "## For AI assistants\n\n"
            . "- MCP server (Streamable HTTP, no sign-in): $site/mcp, tools: search_departures, list_routes, list_places\n"
            . "- Route pages with the full timetable: $site/bus/{from}-to-{to}, e.g. $site/bus/harare-to-bulawayo\n"
            . "- Booking link for a route and date: $site/booking?from={place id}&to={place id}&date=YYYY-MM-DD (ids from list_places)\n\n"
            . "## Pages\n\n"
            . "- [All bus routes]($site/bus): every route, by city\n"
            . "- [Trains]($site/trains): NRZ train tickets\n"
            . "- [Car hire]($site/cars): self-drive and chauffeur hire\n"
            . "- [City passes]($site/passes): weekly and monthly commuter passes\n"
            . "- [FAQ]($site/faq)\n- [Refund policy]($site/refund-policy)\n\n"
            . "## Popular bus routes\n\n";
        foreach (array_slice($routes, 0, 60) as $r) {
            $t .= "- [{$r['from']['short']} to {$r['to']['short']}]($site/bus/{$r['slug']}): {$r['departures']} buses a day, from \$" . self::money($r['min_fare']) . "\n";
        }
        return $this->response->setHeader('Content-Type', 'text/plain; charset=UTF-8')->setHeader('Cache-Control', 'public, max-age=3600')->setBody($t);
    }

    // ------------------------------------------------------------------ MCP

    public function mcp()
    {
        $this->response->setHeader('Access-Control-Allow-Origin', '*')
            ->setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS')
            ->setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version, Authorization')
            ->setHeader('Access-Control-Expose-Headers', 'Mcp-Session-Id');
        $method = strtoupper($this->request->getMethod());
        if ($method === 'OPTIONS') return $this->response->setStatusCode(204);
        if ($method !== 'POST') {
            // no server-sent event stream: Streamable HTTP clients POST, and this answers in JSON
            return $this->response->setStatusCode(405)->setHeader('Allow', 'POST, OPTIONS')->setJSON(['error' => 'POST JSON-RPC messages to this URL. Bus263 MCP server: search bus departures in Zimbabwe and Southern Africa.']);
        }
        if (!$this->rateOk()) return $this->response->setStatusCode(429)->setJSON(self::rpcError(null, -32000, 'Too many requests: slow down a little.'));

        $in = json_decode((string) $this->request->getBody(), true);
        if (!is_array($in)) return $this->response->setStatusCode(400)->setJSON(self::rpcError(null, -32700, 'Parse error'));
        $batch = array_is_list($in) && $in;
        $out = [];
        foreach ($batch ? $in : [$in] as $msg) {
            $res = is_array($msg) ? $this->rpc($msg) : self::rpcError(null, -32600, 'Invalid request');
            if ($res !== null) $out[] = $res;
        }
        if (!$out) return $this->response->setStatusCode(202);
        return $this->response->setContentType('application/json')->setBody(json_encode($batch ? $out : $out[0], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE));
    }

    private function rpc(array $m): ?array
    {
        $id = $m['id'] ?? null;
        $method = (string) ($m['method'] ?? '');
        $p = is_array($m['params'] ?? null) ? $m['params'] : [];
        if (!array_key_exists('id', $m)) return null; // a notification (e.g. notifications/initialized): nothing to answer
        try {
            switch ($method) {
                case 'initialize':
                    $want = (string) ($p['protocolVersion'] ?? '');
                    return self::rpcOk($id, [
                        'protocolVersion' => in_array($want, self::MCP_VERSIONS, true) ? $want : self::MCP_VERSIONS[0],
                        'capabilities' => ['tools' => ['listChanged' => false]],
                        'serverInfo' => ['name' => 'bus263', 'title' => 'Bus263 bus tickets', 'version' => '1.0.0', 'websiteUrl' => $this->site()],
                        'instructions' => 'Bus263 sells intercity bus tickets in Zimbabwe and Southern Africa (also to Johannesburg and Pretoria). Use search_departures to find buses between two places on a date, '
                            . 'with times, fares in USD, the coach company, live seats left where the operator publishes them, and a booking link. Give the traveller the booking link: they pick a seat and pay on Bus263. '
                            . 'Online booking closes 2 hours before departure. Use list_places or list_routes when unsure what is served.',
                    ]);
                case 'ping':
                    return self::rpcOk($id, (object) []);
                case 'tools/list':
                    return self::rpcOk($id, ['tools' => $this->tools()]);
                case 'tools/call':
                    return self::rpcOk($id, $this->call((string) ($p['name'] ?? ''), is_array($p['arguments'] ?? null) ? $p['arguments'] : []));
                case 'resources/list':
                    return self::rpcOk($id, ['resources' => []]);
                case 'prompts/list':
                    return self::rpcOk($id, ['prompts' => []]);
                default:
                    return self::rpcError($id, -32601, "Method not found: $method");
            }
        } catch (\Throwable $e) {
            log_message('error', 'MCP: ' . $e->getMessage());
            return self::rpcError($id, -32603, 'Internal error');
        }
    }

    private function tools(): array
    {
        $ro = ['readOnlyHint' => true, 'destructiveHint' => false, 'idempotentHint' => true, 'openWorldHint' => true];
        return [
            [
                'name' => 'search_departures', 'title' => 'Search bus departures',
                'description' => 'Bus departures between two places on a date: departure and arrival time, journey time, coach company, fare in USD, seats left (live from the operator where available) and a Bus263 booking link. '
                    . 'Places are names like "Harare", "Bulawayo", "Victoria Falls", "Johannesburg".',
                'inputSchema' => ['type' => 'object', 'properties' => [
                    'from' => ['type' => 'string', 'description' => 'Where the traveller boards, e.g. "Harare"'],
                    'to' => ['type' => 'string', 'description' => 'Where they get off, e.g. "Bulawayo"'],
                    'date' => ['type' => 'string', 'description' => 'Travel date YYYY-MM-DD. Defaults to tomorrow.'],
                ], 'required' => ['from', 'to']],
                'annotations' => $ro,
            ],
            [
                'name' => 'list_routes', 'title' => 'List bus routes',
                'description' => 'Bus routes sold on Bus263, optionally only those from and/or to a place, with buses per day, cheapest fare and the route page URL.',
                'inputSchema' => ['type' => 'object', 'properties' => [
                    'from' => ['type' => 'string', 'description' => 'Only routes starting here'],
                    'to' => ['type' => 'string', 'description' => 'Only routes ending here'],
                ]],
                'annotations' => $ro + ['openWorldHint' => false],
            ],
            [
                'name' => 'list_places', 'title' => 'List places served',
                'description' => 'Every city and town Bus263 buses stop at, with country and place id (used in booking links).',
                'inputSchema' => ['type' => 'object', 'properties' => (object) []],
                'annotations' => $ro + ['openWorldHint' => false],
            ],
        ];
    }

    private function call(string $name, array $a): array
    {
        $str = fn ($k) => mb_substr(trim((string) ($a[$k] ?? '')), 0, 80);
        $site = $this->site();
        if ($name === 'list_places') {
            $used = [];
            foreach ($this->dir->routes() as $r) { $used[$r['from']['id']] = true; $used[$r['to']['id']] = true; }
            $list = array_values(array_map(fn ($p) => ['id' => $p['id'], 'name' => $p['short'], 'country' => $p['country']], array_intersect_key($this->dir->places(), $used)));
            usort($list, fn ($x, $y) => [$x['country'] !== 'Zimbabwe', $x['name']] <=> [$y['country'] !== 'Zimbabwe', $y['name']]);
            return self::toolResult(['places' => $list], count($list) . ' places: ' . implode(', ', array_map(fn ($p) => $p['name'] . ($p['country'] !== 'Zimbabwe' ? " ({$p['country']})" : ''), $list)));
        }
        if ($name === 'list_routes') {
            $from = $str('from') !== '' ? $this->dir->find($str('from')) : null;
            $to = $str('to') !== '' ? $this->dir->find($str('to')) : null;
            if (($str('from') !== '' && !$from) || ($str('to') !== '' && !$to)) return self::toolError('Unknown place "' . ($from ? $str('to') : $str('from')) . '". Call list_places to see where buses go.');
            $list = [];
            foreach ($this->dir->routes() as $r) {
                if (($from && $r['from']['id'] !== $from['id']) || ($to && $r['to']['id'] !== $to['id'])) continue;
                $list[] = ['from' => $r['from']['short'], 'to' => $r['to']['short'], 'buses_per_day' => $r['departures'], 'coach_companies' => $r['operators'], 'cheapest_fare_usd' => $r['min_fare'], 'url' => "$site/bus/{$r['slug']}"];
            }
            $list = array_slice($list, 0, 150);
            $txt = $list ? implode("\n", array_map(fn ($r) => "{$r['from']} → {$r['to']}: {$r['buses_per_day']} a day from \${$r['cheapest_fare_usd']} ({$r['url']})", $list)) : 'No routes match.';
            return self::toolResult(['routes' => $list], $txt);
        }
        if ($name !== 'search_departures') return self::toolError("Unknown tool: $name");

        $from = $this->dir->find($str('from'));
        $to = $this->dir->find($str('to'));
        if (!$from || !$to) return self::toolError('Unknown place "' . (!$from ? $str('from') : $str('to')) . '". Call list_places to see where buses go.');
        $date = $str('date') !== '' ? $str('date') : date('Y-m-d', strtotime('+1 day'));
        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $date) || !strtotime($date)) return self::toolError('date must be YYYY-MM-DD');
        if ($date < date('Y-m-d')) return self::toolError("$date is in the past.");
        if ($date > date('Y-m-d', strtotime('+180 days'))) return self::toolError('Bookings open up to 180 days ahead.');
        $deps = $this->dir->departures($from['id'], $to['id']);
        $link = "$site/booking?from={$from['id']}&to={$to['id']}&date=$date";
        if (!$deps) {
            $alt = array_slice(array_map(fn ($r) => $r['to']['short'], array_filter($this->dir->routes(), fn ($r) => $r['from']['id'] === $from['id'])), 0, 15);
            return self::toolResult(['from' => $from['short'], 'to' => $to['short'], 'date' => $date, 'departures' => []],
                "No buses from {$from['short']} to {$to['short']} on Bus263." . ($alt ? " From {$from['short']} buses go to: " . implode(', ', $alt) . '.' : ''));
        }
        $live = new LiveSeats();
        $cutoff = $date === date('Y-m-d') ? (int) date('H') * 60 + (int) date('i') + 120 : -1;
        $list = [];
        $checked = 0;
        foreach ($deps as $d) {
            if ($cutoff >= 0 && LiveSeats::minutes($d['depart']) < $cutoff) continue;
            $seats = null;
            if ($checked < 25 && LiveSeats::sourceFor($d['operator'])) {
                $checked++;
                try {
                    $s = $live->availableFor($d['operator'], $from['name'], $to['name'], $date, $d['depart']);
                    if ($s) $seats = (int) $s['available'];
                } catch (\Throwable $e) {
                }
            }
            if ($seats !== null && $seats < \Modules\Mobility\Libraries\AppSettings::FULLY_BOOKED_BELOW) continue; // fully booked (under 5 seats left)
            $list[] = [
                'departs' => $d['depart'], 'arrives' => $d['arrive'] . ($d['next_day'] ? ' (+1 day)' : ''), 'journey' => $d['minutes'] ? RouteDirectory::duration($d['minutes']) : null,
                'coach_company' => $d['operator'], 'fare_usd' => $d['fare'], 'child_fare_usd' => $d['child_fare'], 'seats_left' => $seats, 'via' => $d['via'], 'book_url' => $link,
            ];
        }
        $lines = array_map(fn ($x) => "{$x['departs']} → {$x['arrives']} · {$x['coach_company']} · \${$x['fare_usd']}" . ($x['journey'] ? " · {$x['journey']}" : '') . ($x['seats_left'] !== null ? ($x['seats_left'] > 0 ? " · {$x['seats_left']} seats left" : ' · FULL') : ''), $list);
        $txt = "Buses {$from['short']} → {$to['short']} on $date (fares in USD, booking fee added at checkout):\n" . ($lines ? implode("\n", $lines) : 'No more departures that can still be booked on this date (booking closes 2 hours before departure).')
            . "\nBook (pick a seat and pay): $link\nTimetable: $site/bus/" . RouteDirectory::routeSlug($from, $to);
        return self::toolResult(['from' => $from['short'], 'to' => $to['short'], 'date' => $date, 'book_url' => $link, 'departures' => $list], $txt);
    }

    private static function toolResult(array $data, string $text): array
    {
        return ['content' => [['type' => 'text', 'text' => $text]], 'structuredContent' => $data, 'isError' => false];
    }

    private static function toolError(string $msg): array
    {
        return ['content' => [['type' => 'text', 'text' => $msg]], 'isError' => true];
    }

    private static function rpcOk($id, $result): array
    {
        return ['jsonrpc' => '2.0', 'id' => $id, 'result' => $result];
    }

    private static function rpcError($id, int $code, string $msg): array
    {
        return ['jsonrpc' => '2.0', 'id' => $id, 'error' => ['code' => $code, 'message' => $msg]];
    }

    /** 120 MCP calls a minute per IP. */
    private function rateOk(): bool
    {
        $k = 'mcp_rate_' . md5((string) $this->request->getIPAddress()) . '_' . date('YmdHi');
        $n = (int) cache()->get($k) + 1;
        cache()->save($k, $n, 90);
        return $n <= 120;
    }

    // ------------------------------------------------------------------ rendering

    private function site(): string
    {
        $host = strtolower(preg_replace('/^www\./', '', explode(':', (string) ($_SERVER['HTTP_HOST'] ?? ''))[0]));
        return $host === 'bus263.com' ? 'https://bus263.com' : AppSettings::siteUrl();
    }

    private function operators(): array
    {
        return array_values(array_unique(array_map(fn ($r) => $r->n, \Config\Database::connect()->query(
            'SELECT COALESCE(c.name, t.company_name) n, COUNT(*) k FROM trips t LEFT JOIN coach_companies c ON c.id = t.company_id WHERE t.status = 1 AND t.deleted_at IS NULL GROUP BY n ORDER BY k DESC'
        )->getResult())));
    }

    private function searchForm(?int $from, ?int $to, ?string $date = null): string
    {
        $P = $this->dir->places();
        $used = [];
        foreach ($this->dir->routes() as $r) { $used[$r['from']['id']] = true; $used[$r['to']['id']] = true; }
        $opts = array_intersect_key($P, $used);
        uasort($opts, fn ($a, $b) => [$a['country'] !== 'Zimbabwe', $a['short']] <=> [$b['country'] !== 'Zimbabwe', $b['short']]);
        $sel = function (?int $pick) use ($opts) {
            $h = '';
            foreach ($opts as $p) $h .= '<option value="' . $p['id'] . '"' . ($pick === $p['id'] ? ' selected' : '') . '>' . self::e($p['short'] . ($p['country'] !== 'Zimbabwe' ? ' (SA)' : '')) . '</option>';
            return $h;
        };
        $date = $date ?: date('Y-m-d', strtotime('+1 day'));
        return '<form class="search" action="/booking" method="get">'
            . '<label>From<select name="from" required>' . ($from ? '' : '<option value="">Leaving from</option>') . $sel($from) . '</select></label>'
            . '<label>To<select name="to" required>' . ($to ? '' : '<option value="">Going to</option>') . $sel($to) . '</select></label>'
            . '<label>Date<input type="date" name="date" value="' . $date . '" min="' . date('Y-m-d') . '" required></label>'
            . '<button class="btn" type="submit">Search buses</button></form>';
    }

    private function routeCard(array $r): string
    {
        return '<a class="card" href="/bus/' . $r['slug'] . '"><b>' . self::e($r['from']['short']) . ' → ' . self::e($r['to']['short']) . '</b><span>' . $r['departures'] . ' buses a day · ' . $r['operators'] . ' compan' . ($r['operators'] > 1 ? 'ies' : 'y') . '</span><em>from $' . self::money($r['min_fare']) . '</em></a>';
    }

    private function relatedBlock(array $related): string
    {
        if (!$related) return '';
        $h = '<h2>More bus routes</h2><div class="cards">';
        foreach ($related as $r) $h .= $this->routeCard($r);
        return $h . '</div><p><a href="/bus">All bus routes →</a></p>';
    }

    private function notFound()
    {
        $body = '<nav class="crumbs"><a href="/">Bus263</a> › <a href="/bus">Bus routes</a></nav><h1>Route not found</h1><p class="lead">We could not find that bus route.</p>' . $this->searchForm(null, null)
            . '<p><a href="/bus">See all bus routes →</a></p>';
        return $this->page('Route not found | Bus263', 'Bus routes on Bus263.', '/bus', $body, null, false, 404);
    }

    private function page(string $title, string $desc, string $path, string $body, ?array $ld, bool $index = true, int $status = 200)
    {
        $site = $this->site();
        $url = $site . $path;
        $ga = preg_match('/^G-[A-Z0-9]{4,15}$/', AppSettings::get('ga_measurement_id')) ? AppSettings::get('ga_measurement_id') : '';
        $html = '<!DOCTYPE html><html lang="' . ($site === 'https://bus263.com' ? 'en' : 'en-ZW') . '"><head><meta charset="utf-8">'
            . '<meta name="viewport" content="width=device-width, initial-scale=1">'
            . '<title>' . self::e($title) . '</title><meta name="description" content="' . self::e($desc) . '">'
            . '<link rel="canonical" href="' . self::e($url) . '">'
            . ($index ? '<meta name="robots" content="index, follow, max-image-preview:large">' : '<meta name="robots" content="noindex, follow">')
            . '<link rel="alternate" hreflang="en-zw" href="https://bus.co.zw' . self::e($path) . '"><link rel="alternate" hreflang="en" href="https://bus263.com' . self::e($path) . '"><link rel="alternate" hreflang="x-default" href="https://bus263.com' . self::e($path) . '">'
            . '<meta property="og:type" content="website"><meta property="og:site_name" content="Bus263"><meta property="og:title" content="' . self::e($title) . '"><meta property="og:description" content="' . self::e($desc) . '">'
            . '<meta property="og:url" content="' . self::e($url) . '"><meta property="og:image" content="' . $site . '/og.jpg"><meta name="twitter:card" content="summary_large_image">'
            . '<link rel="icon" href="/favicon.ico"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><meta name="theme-color" content="#e60505">'
            . '<link rel="preload" href="/fonts/inter-latin.woff2" as="font" type="font/woff2" crossorigin>'
            . '<style>' . self::CSS . '</style>'
            . ($ld ? '<script type="application/ld+json">' . json_encode($ld, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG) . '</script>' : '')
            . ($ga ? '<script async src="https://www.googletagmanager.com/gtag/js?id=' . $ga . '"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag("js",new Date());gtag("config","' . $ga . '");</script>' : '')
            . '</head><body>'
            . '<header><div class="wrap"><a href="/" class="logo"><img src="/brand/bus263-logo-web.png" alt="Bus263" width="132" height="36"></a>'
            . '<nav><a href="/bus">Buses</a><a href="/trains">Trains</a><a href="/cars">Car hire</a><a href="/passes">Passes</a><a href="/ticket-tracking">My ticket</a></nav></div></header>'
            . '<main class="wrap">' . $body . '</main>'
            . '<footer><div class="wrap"><p><b>Bus263</b>: bus tickets, trains, car hire and city passes in Zimbabwe and Southern Africa.</p>'
            . '<p><a href="/bus">All bus routes</a> · <a href="/faq">FAQ</a> · <a href="/about">About</a> · <a href="/refund-policy">Refunds</a> · <a href="/terms-and-condition">Terms</a> · <a href="/privacy">Privacy</a></p></div></footer>'
            . '</body></html>';
        return $this->response->setStatusCode($status)->setHeader('Content-Type', 'text/html; charset=UTF-8')->setHeader('Cache-Control', 'public, max-age=900')->setBody($html);
    }

    private const CSS = '@font-face{font-family:Inter;src:url(/fonts/inter-latin.woff2) format("woff2");font-weight:100 900;font-display:swap}'
        . ':root{--a:#e60505;--ink:#0f172a;--ink2:#334155;--mut:#64748b;--line:#e2e8f0;--bg2:#f8fafc}*{box-sizing:border-box}'
        . 'body{margin:0;font-family:Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:var(--ink);line-height:1.55;background:#fff}'
        . 'a{color:var(--a);text-decoration:none}a:hover{text-decoration:underline}.wrap{max-width:1100px;margin:0 auto;padding:0 20px}'
        . 'header{border-bottom:1px solid var(--line);background:#fff;position:sticky;top:0;z-index:5}header .wrap{display:flex;align-items:center;justify-content:space-between;height:64px;gap:16px}'
        . 'header img{height:36px;width:auto;display:block}header nav{display:flex;gap:18px;flex-wrap:wrap}header nav a{color:var(--ink2);font-weight:500;font-size:15px}'
        . 'main{padding:24px 20px 56px}.crumbs{font-size:13px;color:var(--mut);margin-bottom:10px}.crumbs a{color:var(--mut)}'
        . 'h1{font-size:clamp(28px,4vw,40px);line-height:1.15;margin:4px 0 12px;letter-spacing:-.02em}h2{font-size:22px;margin:40px 0 14px;letter-spacing:-.01em}'
        . '.lead{font-size:17px;color:var(--ink2);max-width:780px}.note{font-size:13px;color:var(--mut)}'
        . '.facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin:22px 0}.facts div{background:var(--bg2);border:1px solid var(--line);border-radius:14px;padding:14px 16px}'
        . '.facts b{display:block;font-size:24px}.facts span{color:var(--mut);font-size:13px}'
        . '.search{display:grid;grid-template-columns:1fr 1fr 1fr auto;gap:10px;align-items:end;background:#fff;border:1px solid var(--line);border-radius:16px;padding:14px;box-shadow:0 12px 32px -12px rgb(15 23 42/.18);margin:18px 0}'
        . '.search label{display:flex;flex-direction:column;font-size:12px;font-weight:600;color:var(--mut);gap:4px}'
        . '.search select,.search input{font:inherit;font-size:15px;color:var(--ink);padding:10px 12px;border:1px solid var(--line);border-radius:10px;background:#fff;min-width:0}'
        . '.btn{display:inline-block;background:var(--a);color:#fff;border:0;border-radius:10px;padding:11px 18px;font:inherit;font-weight:600;cursor:pointer;text-align:center}.btn:hover{background:#c40404;text-decoration:none}.btn.sm{padding:7px 14px;font-size:14px}'
        . '.table{overflow-x:auto;border:1px solid var(--line);border-radius:14px}table{border-collapse:collapse;width:100%;font-size:15px}th,td{padding:11px 14px;text-align:left;border-bottom:1px solid var(--line);vertical-align:middle}'
        . 'th{background:var(--bg2);font-size:12px;text-transform:uppercase;letter-spacing:.04em;color:var(--mut)}tr:last-child td{border-bottom:0}td small{display:block;color:var(--mut);font-size:12px}'
        . '.faq details{border:1px solid var(--line);border-radius:12px;padding:12px 16px;margin-bottom:8px}.faq summary{font-weight:600;cursor:pointer}.faq p{margin:8px 0 0;color:var(--ink2)}'
        . '.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px}.card{display:flex;flex-direction:column;border:1px solid var(--line);border-radius:14px;padding:14px 16px;color:var(--ink)}'
        . '.card:hover{border-color:var(--a);text-decoration:none}.card span{font-size:13px;color:var(--mut)}.card em{font-style:normal;color:var(--a);font-weight:600;font-size:14px;margin-top:4px}'
        . '.links{columns:3 240px;padding-left:18px}.links li{margin:3px 0;break-inside:avoid}.links span{color:var(--mut);font-size:13px}'
        . 'footer{background:#020617;color:#cbd5e1;padding:28px 0;font-size:14px}footer a{color:#fff}'
        . '@media(max-width:720px){.search{grid-template-columns:1fr 1fr}.search .btn{grid-column:1/-1}header nav{gap:12px;font-size:14px}header nav a:nth-child(n+4){display:none}th:nth-child(3),td:nth-child(3){display:none}}';

    private static function e(string $s): string
    {
        return htmlspecialchars($s, ENT_QUOTES | ENT_HTML5, 'UTF-8');
    }

    private static function money(float $x): string
    {
        return rtrim(rtrim(number_format($x, 2, '.', ''), '0'), '.');
    }

    private static function listing(array $items): string
    {
        if (count($items) < 2) return (string) ($items[0] ?? '');
        $last = array_pop($items);
        return implode(', ', $items) . ' and ' . $last;
    }
}
