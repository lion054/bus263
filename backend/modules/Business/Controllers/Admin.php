<?php

namespace Modules\Business\Controllers;

use App\Controllers\BaseController;
use Modules\Business\Libraries\Coach;
use Modules\Mobility\Libraries\AppSettings;
use Modules\Mobility\Libraries\Notify;

/** Admin → Bus263 for Business: coach companies, their payouts and the plans. Behind authGuard. */
class Admin extends BaseController
{
    protected string $vp = 'Modules\Business\Views\\';
    protected Coach $c;
    protected $db;

    public function __construct()
    {
        $this->c = new Coach();
        $this->db = $this->c->db;
    }

    private function guard()
    {
        return (int) session()->get('role_id') === 1 ? null : redirect()->to(base_url('backend/dashboard'))->with('fail', 'Super admins only');
    }

    private function base(array $x): array
    {
        return $x + ['module' => 'Business', 'pending' => $this->db->table('coach_companies')->where('status', 'pending')->where('deleted_at', null)->countAllResults()];
    }

    public function companies()
    {
        if ($r = $this->guard()) return $r;
        $status = (string) $this->request->getGet('status');
        $q = $this->db->table('coach_companies c')->select("c.*, p.name AS plan_name,
            (SELECT COUNT(*) FROM coach_users u WHERE u.company_id = c.id) AS users,
            (SELECT COUNT(*) FROM trips t WHERE t.company_id = c.id AND t.deleted_at IS NULL AND t.status IN ('1','2')) AS trips,
            (SELECT COALESCE(SUM(l.amount),0) FROM coach_ledger l WHERE l.company_id = c.id AND l.available_on <= CURDATE()) AS balance")
            ->join('saas_plans p', 'p.code = c.plan', 'left')->where('c.deleted_at', null);
        if (in_array($status, ['pending', 'active', 'suspended'], true)) $q->where('c.status', $status);
        $rows = $q->orderBy("FIELD(c.status,'pending','active','suspended')", '', false)->orderBy('c.name')->get()->getResult();
        $counts = [];
        foreach ($this->db->query('SELECT status, COUNT(*) n FROM coach_companies WHERE deleted_at IS NULL GROUP BY status')->getResult() as $r) $counts[$r->status] = (int) $r->n;
        $mrr = (float) $this->db->query("SELECT COALESCE(SUM(p.monthly_fee),0) s FROM coach_companies c JOIN saas_plans p ON p.code = c.plan WHERE c.status = 'active' AND c.deleted_at IS NULL AND (c.trial_ends IS NULL OR c.trial_ends < CURDATE())")->getRow()->s;
        $comm = (float) $this->db->query("SELECT COALESCE(SUM(commission),0) s FROM coach_ledger WHERE type = 'sale' AND created_at >= ?", [date('Y-m-01')])->getRow()->s; // booking fees
        return view($this->vp . 'companies', $this->base(compact('rows', 'counts', 'status', 'mrr', 'comm') + ['title' => 'Coach companies', 'pageheading' => 'Bus263 for Business · Coach companies']));
    }

    public function company($id)
    {
        if ($r = $this->guard()) return $r;
        $co = $this->c->company((int) $id);
        if (!$co) return redirect()->to(base_url('modules/backend/business/companies'))->with('fail', 'Not found');
        $users = $this->db->table('coach_users')->where('company_id', $co->id)->get()->getResult();
        $money = $this->c->money($co);
        $routes = $this->c->routes((int) $co->id);
        $plans = $this->c->plans();
        return view($this->vp . 'company', $this->base(compact('co', 'users', 'money', 'routes', 'plans') + ['site' => AppSettings::siteUrl(), 'title' => $co->name, 'pageheading' => $co->name]));
    }

    public function updateCompany($id)
    {
        if ($r = $this->guard()) return $r;
        $co = $this->c->company((int) $id);
        $back = redirect()->to(base_url('modules/backend/business/companies/' . (int) $id));
        if (!$co) return $back->with('fail', 'Not found');
        $act = (string) $this->request->getPost('action');
        $now = date('Y-m-d H:i:s');
        $owner = $this->db->table('coach_users')->where('company_id', $co->id)->where('role', 'owner')->get()->getRow();
        switch ($act) {
            case 'approve':
                $this->db->table('coach_companies')->where('id', $co->id)->update(['status' => 'active', 'approved_at' => $co->approved_at ?: $now, 'updated_at' => $now]);
                $this->c->setLive((int) $co->id, true);
                $msg = "{$co->name} is approved. Your departures are now on sale to passengers on Bus263.";
                if ($owner) Notify::whatsapp($owner->phone, 'admin_alert', [$msg . ' ' . AppSettings::siteUrl() . '/business/app']);
                if ($co->email) Notify::email($co->email, "You're live on Bus263", "You're live, {$co->name}", $msg, [], ['Open your dashboard', AppSettings::siteUrl() . '/business/app'], 'biz_approved');
                return $back->with('message', 'Approved and live');
            case 'suspend':
                $this->db->table('coach_companies')->where('id', $co->id)->update(['status' => 'suspended', 'updated_at' => $now]);
                $this->c->setLive((int) $co->id, false);
                $this->db->query('DELETE t FROM coach_tokens t JOIN coach_users u ON u.id = t.user_id WHERE u.company_id = ?', [$co->id]);
                return $back->with('message', 'Suspended: departures hidden and staff signed out');
            case 'plan':
                $code = (string) $this->request->getPost('plan');
                if (!$this->db->table('saas_plans')->where('code', $code)->countAllResults()) return $back->with('fail', 'Unknown plan');
                $trial = $this->request->getPost('trial_ends');
                $this->db->table('coach_companies')->where('id', $co->id)->update(['plan' => $code, 'trial_ends' => preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $trial) ? $trial : null, 'updated_at' => $now]);
                return $back->with('message', 'Plan saved');
            case 'contract':
                $on = (int) (bool) $this->request->getPost('contracted');
                $this->db->table('coach_companies')->where('id', $co->id)->update(['contracted' => $on, 'updated_at' => $now]);
                return $back->with('message', $on ? 'Contract signed: plan commission and sending fees now apply to new sales and payouts' : 'No contract: full fares are paid out, Bus263 keeps only the booking fee');
            case 'claim':
                $token = bin2hex(random_bytes(32));
                $this->db->table('coach_companies')->where('id', $co->id)->update(['claim_token' => $token, 'updated_at' => $now]);
                return $back->with('message', 'New claim link made. Send it to the owner.');
            case 'note':
                $this->db->table('coach_companies')->where('id', $co->id)->update(['admin_note' => mb_substr(trim((string) $this->request->getPost('admin_note')), 0, 2000),
                    'permit_number' => mb_substr(trim((string) $this->request->getPost('permit_number')), 0, 60) ?: null, 'updated_at' => $now]);
                return $back->with('message', 'Saved');
            case 'adjust':
                $amount = round((float) $this->request->getPost('amount'), 2);
                $note = mb_substr(trim((string) $this->request->getPost('note')), 0, 255);
                if (!$amount || !$note) return $back->with('fail', 'Amount and reason are needed');
                $this->db->table('coach_ledger')->insert(['company_id' => $co->id, 'type' => 'adjust', 'amount' => $amount, 'ref' => 'ADJ-' . strtoupper(bin2hex(random_bytes(4))),
                    'note' => $note, 'available_on' => date('Y-m-d'), 'created_at' => $now]);
                return $back->with('message', 'Adjustment recorded');
        }
        return $back->with('fail', 'Unknown action');
    }

    public function payouts()
    {
        if ($r = $this->guard()) return $r;
        $rows = [];
        foreach ($this->db->table('coach_companies')->where('deleted_at', null)->orderBy('name')->get()->getResult() as $co) {
            $m = $this->c->money($co);
            if ($m['available'] != 0 || $m['pending'] != 0 || $m['paid_out'] > 0) $rows[] = ['co' => $co, 'm' => $m, 'plan' => $this->c->plan($co->plan)];
        }
        usort($rows, fn ($a, $b) => $b['m']['available'] <=> $a['m']['available']);
        $history = $this->db->query("SELECT l.*, c.name FROM coach_ledger l JOIN coach_companies c ON c.id = l.company_id WHERE l.type IN ('payout','topup') ORDER BY l.id DESC LIMIT 100")->getResult();
        return view($this->vp . 'payouts', $this->base(compact('rows', 'history') + ['today' => date('D'), 'title' => 'Coach payouts', 'pageheading' => 'Bus263 for Business · Payouts']));
    }

    public function savePayout()
    {
        if ($r = $this->guard()) return $r;
        $co = $this->c->company((int) $this->request->getPost('company_id'));
        $amount = round((float) $this->request->getPost('amount'), 2);
        $ref = mb_substr(trim((string) $this->request->getPost('reference')), 0, 60);
        $back = redirect()->to(base_url('modules/backend/business/payouts'));
        if (!$co || $amount <= 0) return $back->with('fail', 'Choose the company and the amount paid');
        $avail = $this->c->money($co)['available'];
        if ($amount > $avail + 0.01) return $back->with('fail', 'That is more than the $' . number_format($avail, 2) . ' available');
        // The operator pays the cost of sending their money: it comes out of the payout.
        // No signed contract: we send the full amount and pay the sending cost ourselves.
        [$fee, $net] = !empty($co->contracted) ? \Modules\Mobility\Libraries\AppSettings::payoutSplit($amount, $co->payout_method) : [0.0, $amount];
        $label = \Modules\Mobility\Libraries\AppSettings::PAYOUT_METHODS[$co->payout_method] ?? ($co->payout_method ?: 'operator');
        $this->db->table('coach_ledger')->insert(['company_id' => $co->id, 'type' => 'payout', 'amount' => -$amount, 'gross' => $amount, 'commission' => $fee, 'ref' => 'PO-' . ($ref ?: strtoupper(bin2hex(random_bytes(4)))),
            'note' => 'Sent $' . number_format($net, 2) . ' to ' . $label . ($co->payout_account ? ' ' . $co->payout_account : '') . ($fee > 0 ? ' · sending fee $' . number_format($fee, 2) : ''), 'available_on' => date('Y-m-d'), 'created_at' => date('Y-m-d H:i:s')]);
        $owner = $this->db->table('coach_users')->where('company_id', $co->id)->where('role', 'owner')->get()->getRow();
        $txt = 'We sent $' . number_format($net, 2) . " to {$co->name}" . ($co->payout_account ? " ($label {$co->payout_account})" : '') . ($fee > 0 ? ': $' . number_format($amount, 2) . ' from your balance less the $' . number_format($fee, 2) . ' sending fee' : '') . ($ref ? ". Reference $ref" : '') . '.';
        if ($owner) Notify::whatsapp($owner->phone, 'admin_alert', [$txt]);
        if ($co->email) Notify::email($co->email, 'Payout sent: $' . number_format($net, 2), 'Payout sent', $txt, [], ['See your money', AppSettings::siteUrl() . '/business/app?tab=money'], 'biz_payout');
        return $back->with('message', 'Payout recorded and the operator told. Send them $' . number_format($net, 2) . ($fee > 0 ? ' ($' . number_format($fee, 2) . ' sending fee kept)' : ''));
    }

    public function plans()
    {
        if ($r = $this->guard()) return $r;
        $plans = $this->db->table('saas_plans')->orderBy('sort')->get()->getResult();
        return view($this->vp . 'plans', $this->base(compact('plans') + ['title' => 'Plans', 'pageheading' => 'Bus263 for Business · Plans']));
    }

    public function savePlans()
    {
        if ($r = $this->guard()) return $r;
        foreach ((array) $this->request->getPost('plans') as $id => $p) {
            $this->db->table('saas_plans')->where('id', (int) $id)->update([
                'name' => mb_substr(trim((string) ($p['name'] ?? '')), 0, 40), 'tagline' => mb_substr(trim((string) ($p['tagline'] ?? '')), 0, 160),
                'monthly_fee' => max(0, round((float) ($p['monthly_fee'] ?? 0), 2)), 'booking_fee' => min(20, max(\Modules\Business\Libraries\Coach::MIN_FEE_SEAT, round((float) ($p['booking_fee'] ?? 0), 2))),
                'commission_pct' => min(30, max(0, round((float) ($p['commission_pct'] ?? 0), 2))),
                'staff_limit' => max(1, (int) ($p['staff_limit'] ?? 1)), 'status' => !empty($p['status']) ? 1 : 0,
            ]);
        }
        return redirect()->to(base_url('modules/backend/business/plans'))->with('message', 'Plans saved. New prices apply from the next charge.');
    }
}
