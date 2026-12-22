<?php

namespace Config;

$routes = Services::routes();

// Public API (CORS, no CSRF: modules/api/v1/* is exempt)
$routes->group('modules/api/v1/mobility', ['filter' => 'cors', 'namespace' => '\Modules\Mobility\Controllers\Api'], function ($routes) {
    $routes->get('config', 'Mobility::config');
    $routes->get('cars', 'Mobility::cars');
    $routes->post('quote', 'Mobility::quote');
    $routes->get('trains', 'Mobility::trains');
    $routes->get('passes', 'Mobility::passes');
    $routes->get('routes', 'Mobility::routes');
    $routes->get('city-routes', 'Mobility::cityRoutes');
    $routes->get('places', 'Mobility::places');
    $routes->post('routes', 'Mobility::createRoute');
    $routes->post('routes/(:num)/want', 'Mobility::wantRoute/$1');
    // operators: sign up, get verified, then publish commute and city passes
    $routes->post('operators/signup', 'Operators::signup');
    $routes->post('operators/login', 'Operators::login');
    $routes->post('operators/logout', 'Operators::logout');
    $routes->get('operators/me', 'Operators::me');
    $routes->post('operators/passes', 'Operators::savePass');
    $routes->post('operators/passes/(:num)', 'Operators::savePass/$1');
    $routes->post('operators/cars', 'Operators::saveCar');
    $routes->post('operators/cars/(:num)', 'Operators::saveCar/$1');
    $routes->post('operators/bookings/(:segment)', 'Operators::bookingAction/$1');
    $routes->post('operators/profile', 'Operators::saveProfile');
    $routes->get('operators', 'Mobility::operators');
    $routes->get('hero', 'Mobility::hero');
    $routes->get('go/(flights)', 'Mobility::go/$1');
    $routes->post('requests', 'Mobility::createRequest');
    $routes->get('requests/(:segment)', 'Mobility::showRequest/$1');
    $routes->post('requests/(:segment)/pay', 'Mobility::payRequest/$1');
    // e-ticket: PDF (anyone with the booking reference, like ticket tracking) and send it to an email address
    $routes->get('eticket/conditions.pdf', 'Mobility::conditionsPdf');
    $routes->get('eticket/(:segment)/contacts', 'Mobility::eticketContacts/$1');
    $routes->get('eticket/(:segment)', 'Mobility::eticketPdf/$1');
    $routes->post('eticket/(:segment)/send', 'Mobility::sendEticket/$1');
    $routes->options('(:any)', static fn () => service('response')->setStatusCode(204));
});

// Admin (authGuard applies to modules/backend/*)
$routes->group('modules/backend/mobility', ['namespace' => '\Modules\Mobility\Controllers'], function ($routes) {
    $routes->get('requests', 'Admin::requests', ['as' => 'mobility-requests']);
    $routes->get('requests/(:num)', 'Admin::request/$1', ['as' => 'mobility-request']);
    $routes->post('requests/(:num)', 'Admin::updateRequest/$1');
    $routes->get('pass-operators', 'Admin::operators');
    $routes->post('pass-operators/(:num)', 'Admin::updateOperator/$1');
    $routes->get('payouts', 'Admin::payouts');
    $routes->post('payouts', 'Admin::savePayout');
    $routes->get('messages', 'Admin::messages');
    $routes->post('messages', 'Admin::saveMessages');
    $routes->get('route-requests', 'Admin::routeRequests');
    $routes->post('route-requests/(:num)', 'Admin::updateRoute/$1');
    $routes->get('confirmations', 'Admin::confirmations');
    $routes->post('confirmations/(:segment)', 'Admin::confirm/$1');
    $routes->get('settings', 'Admin::settings', ['as' => 'mobility-settings']);
    $routes->post('settings', 'Admin::saveSettings');
    $routes->get('stops', 'Admin::stops', ['as' => 'mobility-stops']);
    $routes->get('stops/(:num)', 'Admin::stopForm/$1');
    $routes->post('stops/(:num)', 'Admin::saveStops/$1');
    $routes->get('(cars|trains|passes|kombi|partners|operators|hero)', 'Admin::index/$1');
    $routes->get('(cars|trains|passes|kombi|partners|operators|hero)/new', 'Admin::form/$1');
    $routes->post('(cars|trains|passes|kombi|partners|operators|hero)', 'Admin::save/$1');
    $routes->get('(cars|trains|passes|kombi|partners|operators|hero)/(:num)/edit', 'Admin::form/$1/$2');
    $routes->post('(cars|trains|passes|kombi|partners|operators|hero)/(:num)', 'Admin::save/$1/$2');
    $routes->post('(cars|trains|passes|kombi|partners|operators|hero)/(:num)/delete', 'Admin::delete/$1/$2');
});
