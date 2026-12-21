<?php echo $this->extend('template/admin/main') ?>
<?php echo $this->section('content') ?>
<?php echo $this->include('common/message') ?>
<?php echo view('Modules\Mobility\Views\_nav', ['current' => 'pass-operators', 'resources' => $resources, 'newCount' => $newCount]) ?>
<?php $badge = ['pending' => 'warning', 'verified' => 'success', 'suspended' => 'secondary']; ?>
<div class="row g-3 mb-3">
    <?php foreach ($badge as $s => $c) : ?>
        <div class="col-4">
            <a href="?status=<?= $s ?>" class="card text-decoration-none h-100 <?= $status === $s ? 'border-' . $c : '' ?>">
                <div class="card-body py-3"><div class="text-muted small text-capitalize"><?= $s ?></div><div class="fs-4 fw-bold text-<?= $c === 'warning' ? 'dark' : $c ?>"><?= $counts[$s] ?? 0 ?></div></div>
            </a>
        </div>
    <?php endforeach ?>
</div>
<div class="card mb-4">
    <div class="card-body">
        <p class="text-muted" style="max-width:760px">Drivers, transport companies and car hire companies who sell on Bus263: commute passes, city passes and hire cars. They can list nothing until you verify them. Before you verify: call them, check the ID, driver's licence (for drivers), vehicle registration and that vehicles are fit for customers. Suspending hides all their listings at once. Verifying sends them a WhatsApp and email.</p>
        <div class="table-responsive">
            <table class="table align-middle">
                <thead><tr><th>Partner</th><th>Contact</th><th>City</th><th>Vehicle</th><th>Documents</th><th>Live listings</th><th>Joined</th><th style="min-width:300px">Status</th></tr></thead>
                <tbody>
                <?php if (!$rows) : ?><tr><td colspan="8" class="text-center text-muted py-4">No partners yet. They sign up at /operators on the website.</td></tr><?php endif ?>
                <?php foreach ($rows as $o) : ?>
                    <tr>
                        <td class="fw-semibold"><?= esc($o->name) ?><div class="small text-muted"><?= esc(str_replace(',', ' · ', $o->services)) ?></div></td>
                        <td><?= esc($o->contact_name) ?><div class="small"><a href="tel:<?= esc($o->phone) ?>"><?= esc($o->phone) ?></a><?= $o->email ? ' · ' . esc($o->email) : '' ?></div></td>
                        <td><?= esc(explode(',', $locations[(int) $o->location_id] ?? '—')[0]) ?></td>
                        <td><?= esc($o->vehicle) ?><div class="small text-muted"><?= esc($o->vehicle_reg) ?><?= (int) $o->seats ? ' · ' . (int) $o->seats . ' seats' : '' ?></div></td>
                        <td class="small">ID <?= esc($o->id_number) ?><?= $o->licence_number ? '<br>Licence ' . esc($o->licence_number) : '' ?><?= $o->payout_method ? '<br><span class="text-success">Payout: ' . esc($o->payout_method) . ' ' . esc($o->payout_account) . '</span>' : '' ?></td>
                        <td><?= (int) $o->passes ?> passes<?php if ($o->cars) : ?><br><?= (int) $o->cars ?> cars<?php endif ?></td>
                        <td class="small text-muted"><?= esc(date('j M Y', strtotime($o->created_at))) ?></td>
                        <td>
                            <form method="post" action="<?= base_url('modules/backend/mobility/pass-operators/' . $o->id) ?>" class="d-flex flex-wrap gap-1 align-items-center">
                                <?= csrf_field() ?>
                                <span class="badge bg-<?= $badge[$o->status] ?? 'secondary' ?> text-capitalize me-1"><?= esc($o->status) ?></span>
                                <input class="form-control form-control-sm" name="admin_note" value="<?= esc($o->admin_note ?? '') ?>" placeholder="Note (only you see this)" style="max-width:180px">
                                <?php if ($o->status !== 'verified') : ?><button class="btn btn-sm btn-success" name="status" value="verified"><i class="fas fa-check me-1"></i>Verify</button><?php endif ?>
                                <?php if ($o->status !== 'suspended') : ?><button class="btn btn-sm btn-outline-danger" name="status" value="suspended" onclick="return confirm('Suspend <?= esc($o->name, 'js') ?>? Their passes disappear from the website.')">Suspend</button><?php endif ?>
                                <?php if ($o->status === 'suspended') : ?><button class="btn btn-sm btn-outline-secondary" name="status" value="pending">Back to pending</button><?php endif ?>
                            </form>
                        </td>
                    </tr>
                <?php endforeach ?>
                </tbody>
            </table>
        </div>
    </div>
</div>
<?php echo $this->endSection() ?>
