<?php echo $this->extend('template/admin/main') ?>
<?php echo $this->section('content') ?>
<?php echo $this->include('common/message') ?>
<?php echo view('Modules\Mobility\Views\_nav', ['current' => 'requests', 'resources' => $resources, 'newCount' => $newCount]) ?>
<?php $badge = ['pending' => 'info', 'new' => 'danger', 'quoted' => 'warning', 'confirmed' => 'primary', 'completed' => 'success', 'cancelled' => 'secondary'];
$kindIcon = ['car' => 'fa-car', 'train' => 'fa-train', 'pass' => 'fa-id-card', 'flight' => 'fa-plane']; ?>
<div class="row g-3 mb-3">
    <?php foreach ($badge as $s => $c) : ?>
        <div class="col-6 col-md">
            <a href="?status=<?= $s ?>" class="card text-decoration-none h-100 <?= $filter['status'] === $s ? 'border-' . $c : '' ?>">
                <div class="card-body py-3"><div class="text-muted small text-capitalize"><?= $s ?></div><div class="fs-4 fw-bold text-<?= $c ?>"><?= $counts[$s] ?? 0 ?></div></div>
            </a>
        </div>
    <?php endforeach ?>
</div>
<div class="card mb-4">
    <div class="card-body">
        <form class="row g-2 mb-3" method="get">
            <div class="col-md-4"><input class="form-control" name="q" value="<?= esc($filter['q']) ?>" placeholder="Search ref, name, phone…"></div>
            <div class="col-md-3"><select class="form-select" name="kind"><option value="">All types</option><?php foreach ($kindIcon as $k => $i) : ?><option value="<?= $k ?>" <?= $filter['kind'] === $k ? 'selected' : '' ?>><?= ucfirst($k) ?></option><?php endforeach ?></select></div>
            <div class="col-md-3"><select class="form-select" name="status"><option value="">All statuses</option><?php foreach ($badge as $s => $c) : ?><option value="<?= $s ?>" <?= $filter['status'] === $s ? 'selected' : '' ?>><?= ucfirst($s) ?></option><?php endforeach ?></select></div>
            <div class="col-md-2 d-grid"><button class="btn btn-primary"><i class="fas fa-filter me-1"></i>Filter</button></div>
        </form>
        <div class="table-responsive">
            <table class="table table-hover align-middle">
                <thead><tr><th>Ref</th><th>Type</th><th>Customer</th><th>Details</th><th class="text-end">Amount</th><th>Status</th><th>Received</th></tr></thead>
                <tbody>
                <?php if (!$rows) : ?><tr><td colspan="7" class="text-center text-muted py-4">No requests yet.</td></tr><?php endif ?>
                <?php foreach ($rows as $row) : ?>
                    <tr style="cursor:pointer" onclick="location.href='<?= base_url('modules/backend/mobility/requests/' . $row->id) ?>'">
                        <td class="fw-bold font-monospace"><?= esc($row->ref) ?></td>
                        <td><i class="fas <?= $kindIcon[$row->kind] ?? 'fa-circle' ?> me-1 text-muted"></i><?= ucfirst($row->kind) ?></td>
                        <td><?= esc($row->customer_name) ?><div class="small text-muted"><?= esc($row->phone) ?></div></td>
                        <td class="small"><?= esc($row->summary) ?></td>
                        <?php $amt = \Modules\Mobility\Libraries\Bookings::due($row); ?>
                        <td class="text-end"><?= $amt > 0 ? '$' . number_format($amt, 2) : '—' ?></td>
                        <td><span class="badge bg-<?= $badge[$row->status] ?? 'secondary' ?> text-capitalize"><?= esc($row->status === 'pending' ? 'paying' : $row->status) ?></span>
                            <?php if ($row->payment_status !== 'unpaid') : ?><div><span class="badge bg-<?= ['paid' => 'success', 'refund_due' => 'danger', 'refunded' => 'dark'][$row->payment_status] ?? 'light' ?> mt-1"><?= esc(str_replace('_', ' ', $row->payment_status)) ?></span></div><?php endif ?></td>
                        <td class="small text-muted"><?= esc(date('j M H:i', strtotime($row->created_at))) ?></td>
                    </tr>
                <?php endforeach ?>
                </tbody>
            </table>
        </div>
    </div>
</div>
<?php echo $this->endSection() ?>
