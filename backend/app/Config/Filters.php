<?php

namespace Config;








use CodeIgniter\Filters\SecureHeaders;use CodeIgniter\Filters\PerformanceMetrics;use CodeIgniter\Filters\PageCache;use CodeIgniter\Filters\InvalidChars;use CodeIgniter\Filters\ForceHTTPS;use CodeIgniter\Filters\Cors;use CodeIgniter\Config\Filters as BaseFilters;use CodeIgniter\Config\BaseConfig;
use CodeIgniter\Filters\CSRF;
use CodeIgniter\Filters\DebugToolbar;
use CodeIgniter\Filters\Honeypot;

class Filters extends BaseConfig
{
    /**
     * Configures aliases for Filter classes to
     * make reading things nicer and simpler.
     *
     * @var array
     */
    public $aliases = [
        'csrf'     => CSRF::class,
        'toolbar'  => DebugToolbar::class,
        'honeypot' => Honeypot::class,
        'cors' => \Fluent\Cors\Filters\CorsFilter::class,
        'authGuard' => \App\Filters\AuthGuard::class,
        // required by CodeIgniter 4.5+
        'forcehttps'  => ForceHTTPS::class,
        'pagecache'   => PageCache::class,
        'performance' => PerformanceMetrics::class,
        // 'apiAuth' => \App\Filters\ApiAuth::class,
        // 'permission' => \App\Filters\Permission::class,
    ];

    /**
     * List of filter aliases that are always
     * applied before and after every request.
     *
     * @var array
     */
    public $globals = [
        'before' => [
            'honeypot',
            'csrf' => [
                'except' => [
                    'modules/api/v1/*',
                    'ajax/vehicle/pic/delete',
                    'modules/backend/tickets/seatlayout',
                    'modules/backend/websettings/factory-reset'
                ]
            ],
        ],
        'after'  => [
            'toolbar',
            'honeypot',
        ],
    ];

    /**
     * List of filter aliases that works on a
     * particular HTTP method (GET, POST, etc.).
     *
     * Example:
     * 'post' => ['csrf', 'throttle']
     *
     * @var array
     */
    public $methods = [];

    /**
     * List of filter aliases that should run on any
     * before or after URI patterns.
     *
     * Example:
     * 'isLoggedIn' => ['before' => ['account/*', 'profiles/*']]
     *
     * @var array
     */
    public $filters = [
        'cors' => ['after' => ['modules/api/v1/*']],
        // 'apiAuth' => ['after' => ['modules/api/v1/*']],
        // 'permission' => ['before' => ['modules/backend/*']],
        'authGuard' => ['before' => ['modules/backend/*']],
    ];

    // ---- added for CodeIgniter 4.7 compatibility (framework defaults) ----
    /**
     * List of special required filters.
     *
     * The filters listed here are special. They are applied before and after
     * other kinds of filters, and always applied even if a route does not exist.
     *
     * Filters set by default provide framework functionality. If removed,
     * those functions will no longer work.
     *
     * @see https://codeigniter.com/user_guide/incoming/filters.html#provided-filters
     *
     * @var array{before: list<string>, after: list<string>}
     */
    public array $required = [
        'before' => [
            'forcehttps', // Force Global Secure Requests
            'pagecache',  // Web Page Caching
        ],
        'after' => [
            'pagecache',   // Web Page Caching
            'performance', // Performance Metrics
            'toolbar',     // Debug Toolbar
        ],
    ];

}
