<?php

namespace Config;

$routes = Services::routes();

// Bus263 for Business: coach operators (CORS, no CSRF: modules/api/v1/* is exempt)
$routes->group('modules/api/v1/business', ['filter' => 'cors', 'namespace' => '\Modules\Business\Controllers\Api'], function ($routes) {
    $routes->get('plans', 'Hub::plans');
    $routes->get('page/(:segment)', 'Hub::page/$1');
    $routes->post('signup', 'Hub::signup');
    $routes->post('login', 'Hub::login');
    $routes->post('logout', 'Hub::logout');
    $routes->get('invite/(:segment)', 'Hub::invite/$1');
    $routes->post('invite/(:segment)', 'Hub::invite/$1');
    $routes->get('me', 'Hub::me');
    $routes->post('routes', 'Hub::saveRoute');
    $routes->post('routes/remove', 'Hub::removeRoute');
    $routes->post('fleet', 'Hub::saveVehicle');
    $routes->post('fleet/(:num)', 'Hub::saveVehicle/$1');
    $routes->get('departures', 'Hub::departures');
    $routes->get('manifest/(:num)', 'Hub::manifest/$1');
    $routes->get('seats', 'Hub::seats');
    $routes->post('sell', 'Hub::sell');
    $routes->post('board', 'Hub::board');
    $routes->get('staff', 'Hub::staff');
    $routes->post('staff', 'Hub::saveStaff');
    $routes->post('staff/(:num)', 'Hub::saveStaff/$1');
    $routes->get('cashup', 'Hub::cashup');
    $routes->post('cashup', 'Hub::submitCashup');
    $routes->get('cashups', 'Hub::cashups');
    $routes->post('cashups/(:num)', 'Hub::reviewCashup/$1');
    $routes->get('money', 'Hub::money');
    $routes->post('money/payout', 'Hub::payoutDetails');
    $routes->post('money/pay', 'Hub::payDue');
    $routes->post('plan', 'Hub::plan');
    $routes->post('settings', 'Hub::settings');
    $routes->options('(:any)', static fn () => service('response')->setStatusCode(204));
});

// Admin (authGuard applies to modules/backend/*)
$routes->group('modules/backend/business', ['namespace' => '\Modules\Business\Controllers'], function ($routes) {
    $routes->get('companies', 'Admin::companies');
    $routes->get('companies/(:num)', 'Admin::company/$1');
    $routes->post('companies/(:num)', 'Admin::updateCompany/$1');
    $routes->get('payouts', 'Admin::payouts');
    $routes->post('payouts', 'Admin::savePayout');
    $routes->get('plans', 'Admin::plans');
    $routes->post('plans', 'Admin::savePlans');
});

// Public, crawlable route pages + AI access (served at the site root by nginx: /bus, /llms.txt, /sitemap-routes.xml, /mcp)
$routes->get('bus', '\Modules\Business\Controllers\Seo::index');
$routes->get('bus/(:segment)', '\Modules\Business\Controllers\Seo::route/$1');
$routes->get('sitemap-routes.xml', '\Modules\Business\Controllers\Seo::sitemap');
$routes->get('llms.txt', '\Modules\Business\Controllers\Seo::llms');
$routes->match(['get', 'post', 'options'], 'mcp', '\Modules\Business\Controllers\Seo::mcp');
