<?php echo $this->extend('template/admin/main') ?>
<?php echo $this->section('content') ?>
<?php echo $this->include('common/message') ?>
<?= view('Modules\Business\Views\_nav', ['current' => 'companies', 'pending' => $pending]) ?>
<?php
$m = fn ($v) => '$' . number_format((float) $v, 2);
$post = base_url('modules/backend/business/companies/' . $co->id);
$owner = array_values(array_filter($users, fn ($u) => $u->role === 'owner'))[0] ?? null;
$claim = $co->claim_token ? $site . '/business/join/' . $co->claim_token : null;
?>
<div class="row g-3">
    <div class="col-lg-8">
        <div class="card mb-3"><div class="card-body">
            <div class="d-flex flex-wrap justify-content-between gap-2 align-items-start">
                <div>
                    <h4 class="mb-1"><?= esc($co->name) ?> <span class="badge bg-<?= ['pending' => 'warning', 'active' => 'success'][$co->status] ?? 'secondary' ?> align-middle"><?= $co->status === 'active' ? 'Live' : ucfirst($co->status) ?></span></h4>
                    <div class="text-muted small"><?= esc($co->phone) ?> · <?= esc($co->email) ?> · <a href="<?= $site ?>/operator/<?= esc($co->slug) ?>" target="_blank">Public page</a></div>
                </div>
                <div class="d-flex gap-2">
                    <?php if ($co->status !== 'active') : ?>
                        <form method="post" action="<?= $post ?>"><?= csrf_field() ?><input type="hidden" name="action" value="approve"><button class="btn btn-success"><i class="fas fa-check me-1"></i>Approve &amp; go live</button></form>
                    <?php else : ?>
                        <form method="post" action="<?= $post ?>" onsubmit="return confirm('Hide all departures and sign out their staff?')"><?= csrf_field() ?><input type="hidden" name="action" value="suspend"><button class="btn btn-outline-danger">Suspend</button></form>
                    <?php endif ?>
                </div>
            </div>
        </div></div>

        <div class="card mb-3"><div class="card-body">
            <h5>Money</h5>
            <div class="row text-center g-2 mb-3">
                <div class="col"><div class="small text-muted">Available</div><div class="fs-5 fw-bold <?= $money['available'] < 0 ? 'text-danger' : '' ?>"><?= $m($money['available']) ?></div></div>
                <div class="col"><div class="small text-muted">After travel</div><div class="fs-5"><?= $m($money['pending']) ?></div></div>
                <div class="col"><div class="small text-muted">Online sales (month)</div><div class="fs-5"><?= $m($money['month']['online']) ?></div></div>
                <div class="col"><div class="small text-muted">Booking fees (month)</div><div class="fs-5 text-success"><?= $m($money['month']['commission']) ?></div></div>
                <div class="col"><div class="small text-muted">Counter sales (month)</div><div class="fs-5"><?= $m($money['month']['counter']) ?></div></div>
            </div>
            <div class="table-responsive" style="max-height:340px"><table class="table table-sm small">
                <thead><tr><th>Date</th><th>Type</th><th>Ref</th><th>Note</th><th class="text-end">Amount</th></tr></thead>
                <tbody><?php foreach ($money['ledger'] as $l) : ?><tr><td><?= date('j M', strtotime($l['created_at'])) ?></td><td><?= $l['type'] ?></td><td class="font-monospace"><?= esc($l['ref']) ?></td><td><?= esc($l['note']) ?></td><td class="text-end <?= $l['amount'] < 0 ? 'text-danger' : '' ?>"><?= $m($l['amount']) ?></td></tr><?php endforeach ?>
                <?php if (!$money['ledger']) : ?><tr><td colspan="5" class="text-muted text-center">Nothing yet</td></tr><?php endif ?></tbody>
            </table></div>
            <form method="post" action="<?= $post ?>" class="row g-2 mt-1"><?= csrf_field() ?><input type="hidden" name="action" value="adjust">
                <div class="col-3"><input class="form-control form-control-sm" name="amount" type="number" step="0.01" placeholder="± amount"></div>
                <div class="col"><input class="form-control form-control-sm" name="note" placeholder="Reason (e.g. refund of disputed fee)"></div>
                <div class="col-auto"><button class="btn btn-sm btn-outline-secondary">Add adjustment</button></div>
            </form>
        </div></div>

        <div class="card mb-3"><div class="card-body">
            <h5>Routes (<?= count($routes) ?>)</h5>
            <?php foreach ($routes as $r) : ?>
                <div class="border-bottom py-2"><b><?= esc($r['name']) ?></b> · <?= $m($r['fare']) ?> · <span class="text-muted small"><?= implode(', ', array_map(fn ($d) => $d['time'] . ($d['status'] !== 'live' ? ' (' . $d['status'] . ')' : ''), $r['departures'])) ?></span></div>
            <?php endforeach ?>
        </div></div>
    </div>

    <div class="col-lg-4">
        <div class="card mb-3"><div class="card-body">
            <h6>Owner login</h6>
            <?php if ($owner) : ?>
                <div><?= esc($owner->name) ?> · <?= esc($owner->phone) ?></div><div class="small text-muted"><?= count($users) ?> login(s). Last sign-in <?= $owner->last_login ? date('j M H:i', strtotime($owner->last_login)) : 'never' ?></div>
            <?php else : ?>
                <p class="small text-muted mb-2">Nobody has claimed this company yet. Send the owner this link; they set their name, phone and password and can manage everything.</p>
                <?php if ($claim) : ?>
                    <input class="form-control form-control-sm font-monospace mb-2" readonly value="<?= esc($claim) ?>" onclick="this.select()">
                    <a class="btn btn-sm btn-success" target="_blank" href="https://wa.me/<?= preg_replace('/\D/', '', (string) $co->phone) ?>?text=<?= rawurlencode("Hi {$co->name}, your buses are already on Bus263. Take control of your routes, fares, ticket sales and payouts here: $claim") ?>"><i class="fab fa-whatsapp me-1"></i>Send on WhatsApp</a>
                <?php endif ?>
                <form method="post" action="<?= $post ?>" class="d-inline"><?= csrf_field() ?><input type="hidden" name="action" value="claim"><button class="btn btn-sm btn-outline-secondary">New link</button></form>
            <?php endif ?>
        </div></div>
        <div class="card mb-3"><div class="card-body">
            <h6>Contract</h6>
            <form method="post" action="<?= $post ?>"><?= csrf_field() ?><input type="hidden" name="action" value="contract">
                <div class="form-check form-switch mb-2"><input class="form-check-input" type="checkbox" name="contracted" value="1" id="ctr" <?= !empty($co->contracted) ? 'checked' : '' ?> onchange="this.form.submit()"><label class="form-check-label" for="ctr">Signed contract with Bus263</label></div>
                <p class="small text-muted mb-0"><?= !empty($co->contracted) ? 'Plan commission, plan fees and payout sending fees apply.' : 'No contract: they get the full fare and we pay the sending cost. Bus263 keeps only the $1 passenger booking fee.' ?></p>
            </form>
        </div></div>
        <div class="card mb-3"><div class="card-body">
            <h6>Plan</h6>
            <form method="post" action="<?= $post ?>"><?= csrf_field() ?><input type="hidden" name="action" value="plan">
                <select name="plan" class="form-select form-select-sm mb-2"><?php foreach ($plans as $p) : ?><option value="<?= $p->code ?>" <?= $p->code === $co->plan ? 'selected' : '' ?>><?= esc($p->name) ?> · $<?= (float) $p->monthly_fee ?>/mo · $<?= number_format((float) $p->booking_fee, 2) ?> passenger fee</option><?php endforeach ?></select>
                <label class="small text-muted">Free trial until</label>
                <input type="date" name="trial_ends" class="form-control form-control-sm mb-2" value="<?= esc($co->trial_ends) ?>">
                <button class="btn btn-sm btn-primary">Save plan</button>
            </form>
        </div></div>
        <div class="card mb-3"><div class="card-body">
            <h6>Checks &amp; notes</h6>
            <div class="small mb-2">Pay to: <?= $co->payout_method ? esc($co->payout_method . ' ' . $co->payout_account) : '<span class="text-danger">not set</span>' ?></div>
            <form method="post" action="<?= $post ?>"><?= csrf_field() ?><input type="hidden" name="action" value="note">
                <label class="small text-muted">Operator permit number</label>
                <input name="permit_number" class="form-control form-control-sm mb-2" value="<?= esc($co->permit_number) ?>">
                <textarea name="admin_note" class="form-control form-control-sm mb-2" rows="4" placeholder="Internal notes"><?= esc($co->admin_note) ?></textarea>
                <button class="btn btn-sm btn-outline-primary">Save</button>
            </form>
        </div></div>
    </div>
</div>
<?php echo $this->endSection() ?>
