<?php echo $this->extend('template/admin/main') ?>
<?php echo $this->section('content') ?>
<?php echo $this->include('common/message') ?>
<?= view('Modules\Business\Views\_nav', ['current' => 'plans', 'pending' => $pending]) ?>
<div class="alert alert-info small">Bus263 earns the <b>passenger fee</b> (added per seat at online checkout, shown to passengers as “Booking fee”) plus the plan's <b>commission</b> on online fares (Starter 2%, Growth 1%). Operators receive the rest of the fare. Counter and agent sales are never charged. Car hire and pass fees are under Mobility → Payments &amp; messages.</div>
<form method="post" action="<?= base_url('modules/backend/business/plans') ?>"><?= csrf_field() ?>
<div class="row g-3">
<?php foreach ($plans as $p) : $n = "plans[{$p->id}]" ?>
    <div class="col-md-4"><div class="card h-100"><div class="card-body">
        <div class="d-flex justify-content-between"><span class="badge bg-light text-dark border font-monospace"><?= esc($p->code) ?></span>
            <label class="small"><input type="checkbox" name="<?= $n ?>[status]" value="1" <?= $p->status ? 'checked' : '' ?>> Offered</label></div>
        <label class="small text-muted mt-2">Name</label><input class="form-control mb-2" name="<?= $n ?>[name]" value="<?= esc($p->name) ?>">
        <label class="small text-muted">Tagline</label><input class="form-control mb-2" name="<?= $n ?>[tagline]" value="<?= esc($p->tagline) ?>">
        <div class="row g-2">
            <div class="col"><label class="small text-muted">$ / month</label><input class="form-control" type="number" step="0.01" name="<?= $n ?>[monthly_fee]" value="<?= (float) $p->monthly_fee ?>"></div>
            <div class="col"><label class="small text-muted">Passenger fee $/seat</label><input class="form-control" type="number" step="0.01" min="0" name="<?= $n ?>[booking_fee]" value="<?= (float) $p->booking_fee ?>"></div>
            <div class="col"><label class="small text-muted">Commission % of online fares</label><input class="form-control" type="number" step="0.1" min="0" max="30" name="<?= $n ?>[commission_pct]" value="<?= (float) $p->commission_pct ?>"></div>
            <div class="col"><label class="small text-muted">Logins</label><input class="form-control" type="number" name="<?= $n ?>[staff_limit]" value="<?= (int) $p->staff_limit ?>"></div>
        </div>
        <div class="small text-muted mt-2">Payouts: <?= esc($p->payout_days) ?><?= $p->branding ? ' · brand colours' : '' ?><?= $p->priority ? ' · top of search' : '' ?></div>
    </div></div></div>
<?php endforeach ?>
</div>
<button class="btn btn-primary mt-3">Save plans</button>
</form>
<?php echo $this->endSection() ?>
