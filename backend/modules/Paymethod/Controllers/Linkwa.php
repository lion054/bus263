<?php

namespace Modules\Paymethod\Controllers;

use App\Controllers\BaseController;
use Modules\Paymethod\Models\LinkwaModel;

/** Admin settings for LinkWa: keys are write-only (blank keeps the saved value). */
class Linkwa extends BaseController
{
    protected $Viewpath = "Modules\Paymethod\Views";
    protected $linkwaModel;

    public function __construct()
    {
        $this->linkwaModel = new LinkwaModel();
    }

    public function new()
    {
        $data['module']      = lang("Localize.payment_gateway");
        $data['title']       = 'LinkWa';
        $data['pageheading'] = 'LinkWa';
        $data['linkwa']      = $this->linkwaModel->first();
        $data['webhookUrl']  = base_url(route_to('linkwa-webhook'));
        echo view($this->Viewpath . '\linkwa/edit', $data);
    }

    public function save()
    {
        $row = $this->linkwaModel->first();
        $env = $this->request->getPost('environment') === '1' ? 1 : 0;
        $data = ['environment' => $env];

        foreach (['sandbox_key' => '/^sk_sandbox_[A-Za-z0-9_\-]+$/', 'live_key' => '/^sk_live_[A-Za-z0-9_\-]+$/', 'webhook_secret' => '/^\S{8,255}$/'] as $field => $pattern) {
            $value = trim((string) $this->request->getPost($field));
            if ($this->request->getPost('clear_' . $field)) {
                $data[$field] = null;
            } elseif ($value !== '') {
                if (!preg_match($pattern, $value)) {
                    $labels = ['sandbox_key' => 'Sandbox API key (starts with sk_sandbox_)', 'live_key' => 'Live API key (starts with sk_live_)', 'webhook_secret' => 'Webhook signing secret'];
                    return redirect()->route('new-linkwa')->with('fail', 'Please check the ' . $labels[$field] . '.');
                }
                $data[$field] = $value;
            }
        }

        $key = $env ? ($data['live_key'] ?? $row->live_key ?? null) : ($data['sandbox_key'] ?? $row->sandbox_key ?? null);
        if (empty($key)) {
            return redirect()->route('new-linkwa')->with('fail', 'Add the ' . ($env ? 'live' : 'sandbox') . ' API key before switching to ' . ($env ? 'Live' : 'Sandbox') . '.');
        }

        $row ? $this->linkwaModel->update($row->id, $data) : $this->linkwaModel->insert($data);
        return redirect()->route('new-linkwa')->with('success', 'LinkWa settings saved');
    }
}
