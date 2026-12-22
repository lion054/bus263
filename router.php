<?php
// Router for PHP's built-in server, mimicking the Apache/.htaccess layout:
//   /backend/*  -> CodeIgniter 4 (backend/index.php), static files only from backend/public
//   /*          -> React build (SPA fallback to index.html)
$root = __DIR__;
$path = preg_replace('#/{2,}#', '/', urldecode(parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH)));

// never expose dotfiles (.env etc.)
if (preg_match('#/\.#', $path)) {
    http_response_code(404);
    exit('Not found');
}

// server-rendered route pages, llms.txt and the MCP endpoint (nginx sends these to CodeIgniter too)
if ($path === '/bus' || str_starts_with($path, '/bus/') || in_array($path, ['/mcp', '/llms.txt', '/sitemap-routes.xml'], true)) {
    $_SERVER['SCRIPT_NAME'] = '/backend/index.php';
    $_SERVER['PHP_SELF'] = '/backend/index.php';
    $_SERVER['SCRIPT_FILENAME'] = $root . '/backend/index.php';
    chdir($root . '/backend');
    require $root . '/backend/index.php';
    return true;
}

if ($path === '/backend' || str_starts_with($path, '/backend/')) {
    $file = $root . $path;
    if (str_starts_with($path, '/backend/public/') && is_file($file) && !str_ends_with($file, '.php')) {
        $mime = mime_content_type($file) ?: 'application/octet-stream';
        if (str_ends_with($file, '.css')) $mime = 'text/css';
        if (str_ends_with($file, '.js')) $mime = 'application/javascript';
        if (str_ends_with($file, '.svg')) $mime = 'image/svg+xml';
        header('Content-Type: ' . $mime);
        header('Cache-Control: public, max-age=86400');
        readfile($file);
        return true; // static asset (served manually so // in URLs works)
    }
    $front = $root . '/backend/index.php';
    $_SERVER['SCRIPT_NAME']     = '/backend/index.php';
    $_SERVER['PHP_SELF']        = '/backend/index.php';
    $_SERVER['SCRIPT_FILENAME'] = $front;
    chdir($root . '/backend');
    require $front;
    return true;
}

// Same site on two domains: bus.co.zw (local) and bus263.com (regional). Files are written for
// bus.co.zw; when served on bus263.com, point canonical/OG/sitemap URLs at bus263.com instead.
$serveForHost = function (string $file, string $type) {
    $host = strtolower(preg_replace('/^www\./', '', explode(':', $_SERVER['HTTP_HOST'] ?? '')[0]));
    $body = file_get_contents($file);
    if ($host === 'bus263.com') {
        $body = str_replace('https://bus.co.zw', 'https://bus263.com', $body);
        // the local-version alternate and the sameAs link must keep naming bus.co.zw
        $body = str_replace('hreflang="en-zw" href="https://bus263.com', 'hreflang="en-zw" href="https://bus.co.zw', $body);
        $body = preg_replace('#("sameAs":\s*\[\s*)"https://bus263\.com/"#', '$1"https://bus.co.zw/"', $body);
        // regional site: not Zimbabwe-specific
        $body = str_replace(['<html lang="en-ZW">', '<meta name="geo.region" content="ZW"/>', '<meta name="geo.region" content="ZW" />'], ['<html lang="en">', '', ''], $body);
    }
    header('Content-Type: ' . $type);
    echo $body;
    return true;
};

if ($path === '/robots.txt') return $serveForHost($root . '/robots.txt', 'text/plain; charset=UTF-8');
if ($path === '/sitemap.xml') return $serveForHost($root . '/sitemap.xml', 'application/xml; charset=UTF-8');

if ($path !== '/' && $path !== '/index.html' && is_file($root . $path)) {
    return false; // React static file
}

return $serveForHost($root . '/index.html', 'text/html; charset=UTF-8');
