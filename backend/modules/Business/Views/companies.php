<?php echo $this->extend('template/admin/main') ?>
<?php echo $this->section('content') ?>
<?php echo $this->include('common/message') ?>
<?= view('Modules\Business\Views\_nav', ['current' => 'companies', 'pending' => $pending]) ?>
<?php $m = fn ($v) => '$' . number_format((float) $v, 2); $badge = ['pending' => 'warning', 'active' => 'success', 'suspended' => 'secondary']; ?>
<div class="row g-3 mb-3">
    <div class="col-6 col-md-3"><div class="card h-100"><div class="card-body py-3"><div class="text-muted small">Live operators</div><div class="fs-4 fw-bold"><?= $counts['active'] ?? 0 ?></div></div></div></div>
    <div class="col-6 col-md-3"><div class="card h-100"><div class="card-body py-3"><div class="text-muted small">Waiting for approval</div><div class="fs-4 fw-bold <?= ($counts['pending'] ?? 0) ? 'text-danger' : '' ?>"><?= $counts['pending'] ?? 0 ?></div></div></div></div>
    <div class="col-6 col-md-3"><div class="card h-100"><div class="card-body py-3"><div class="text-muted small">Monthly plan revenue</div><div class="fs-4 fw-bold text-success"><?= $m($mrr) ?></div></div></div></div>
    <div class="col-6 col-md-3"><div class="card h-100"><div class="card-body py-3"><div class="text-muted small">Booking fees this month</div><div class="fs-4 fw-bold text-success"><?= $m($comm) ?></div></div></div></div>
</div>
<div class="card">
    <div class="card-body">
        <div class="d-flex flex-wrap gap-2 mb-3">
            <?php foreach (['' => 'All', 'pending' => 'Waiting', 'active' => 'Live', 'suspended' => 'Suspended'] as $k => $l) : ?>
                <a class="btn btn-sm <?= $status === $k ? 'btn-dark' : 'btn-outline-secondary' ?>" href="?status=<?= $k ?>"><?= $l ?></a>
            <?php endforeach ?>
        </div>
        <div class="table-responsive">
            <table class="table align-middle">
                <thead><tr><th>Company</th><th>Status</th><th>Plan</th><th class="text-end">Departures</th><th class="text-end">Logins</th><th class="text-end">Balance</th><th></th></tr></thead>
                <tbody>
                <?php foreach ($rows as $c) : ?>
                    <tr>
                        <td><b><?= esc($c->name) ?></b><div class="small text-muted"><?= esc($c->phone) ?> <?= esc($c->email) ?></div></td>
                        <td><span class="badge bg-<?= $badge[$c->status] ?? 'secondary' ?>"><?= $c->status === 'active' ? 'Live' : ucfirst($c->status) ?></span><?php if (!$c->users) : ?> <span class="badge bg-light text-dark border">Not claimed</span><?php endif ?></td>
                        <td><?= esc($c->plan_name) ?><?php if ($c->trial_ends && $c->trial_ends >= date('Y-m-d')) : ?><div class="small text-muted">Trial to <?= date('j M', strtotime($c->trial_ends)) ?></div><?php endif ?></td>
                        <td class="text-end"><?= (int) $c->trips ?></td>
                        <td class="text-end"><?= (int) $c->users ?></td>
                        <td class="text-end <?= $c->balance < 0 ? 'text-danger' : '' ?>"><?= $m($c->balance) ?></td>
                        <td class="text-end"><a class="btn btn-sm btn-outline-primary" href="<?= base_url('modules/backend/business/companies/' . $c->id) ?>">Open</a></td>
                    </tr>
                <?php endforeach ?>
                <?php if (!$rows) : ?><tr><td colspan="7" class="text-center text-muted py-4">No companies here.</td></tr><?php endif ?>
                </tbody>
            </table>
        </div>
    </div>
</div>
<?php echo $this->endSection() ?>
