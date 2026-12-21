<?php echo $this->extend('template/admin/main') ?>
<?php echo $this->section('content') ?>
<?php echo $this->include('common/message') ?>
<?php echo view('Modules\Mobility\Views\_nav', ['current' => 'payouts', 'resources' => $resources, 'newCount' => $newCount]) ?>
<?php
$m = fn ($v) => '$' . number_format((float) $v, 2);
$owedTotal = array_sum(array_map(fn ($r) => max(0, $r['m']['owed']), $rows));
$methods = \Modules\Mobility\Libraries\AppSettings::PAYOUT_METHODS + ['cash' => 'Cash', 'other' => 'Other'];
$fees = \Modules\Mobility\Libraries\AppSettings::payoutFees();
?>
<div class="row g-3 mb-3">
    <div class="col-6 col-md-3"><div class="card h-100"><div class="card-body py-3"><div class="text-muted small">Partner sales paid online</div><div class="fs-4 fw-bold"><?= $m($platform->sales) ?></div></div></div></div>
    <div class="col-6 col-md-3"><div class="card h-100"><div class="card-body py-3"><div class="text-muted small">Bus263 commission</div><div class="fs-4 fw-bold text-success"><?= $m($platform->commission) ?></div></div></div></div>
    <div class="col-6 col-md-3"><div class="card h-100"><div class="card-body py-3"><div class="text-muted small">Owed to partners now</div><div class="fs-4 fw-bold text-danger"><?= $m($owedTotal) ?></div></div></div></div>
    <div class="col-6 col-md-3"><div class="card h-100"><div class="card-body py-3"><div class="text-muted small">Refunds to make</div><div class="fs-4 fw-bold <?= $refunds ? 'text-danger' : '' ?>"><?= count($refunds) ?></div></div></div></div>
</div>

<?php if ($refunds) : ?>
<div class="alert alert-danger">
    <b>Refund these customers</b>, then open the booking and press “Mark refunded”:
    <?php foreach ($refunds as $r) : ?>
        <div><a class="alert-link font-monospace" href="<?= base_url('modules/backend/mobility/requests/' . $r->id) ?>"><?= esc($r->ref) ?></a> · <?= esc($r->customer_name) ?> <?= esc($r->phone) ?> · <?= $m($r->paid_amount) ?></div>
    <?php endforeach ?>
</div>
<?php endif ?>

<div class="card mb-4">
    <div class="card-body">
        <h5 class="mb-1">Partners</h5>
        <p class="text-muted small mb-3">A partner earns their share once a trip, rental or pass period is over (marked completed by them, you, or automatically the day after it ends). Upcoming = paid but not done yet. <b>The partner pays the sending fee</b>: it is taken from the payout, so send them the “Send” amount shown under the form.</p>
        <div class="table-responsive">
            <table class="table align-middle">
                <thead><tr><th>Partner</th><th>Pay to</th><th class="text-end">Sales</th><th class="text-end">Upcoming</th><th class="text-end">Earned</th><th class="text-end">Paid out</th><th class="text-end">Owed</th><th style="width:330px">Record a payout</th></tr></thead>
                <tbody>
                <?php if (!$rows) : ?><tr><td colspan="8" class="text-center text-muted py-4">No partner sales yet.</td></tr><?php endif ?>
                <?php foreach ($rows as ['op' => $o, 'm' => $x]) : ?>
                    <tr>
                        <td><b><?= esc($o->name) ?></b><div class="small text-muted"><?= esc($o->contact_name) ?> · <?= esc($o->phone) ?></div></td>
                        <td class="small"><?= $o->payout_method ? esc($methods[$o->payout_method] ?? $o->payout_method) . '<br><span class="font-monospace">' . esc($o->payout_account) . '</span>' : '<span class="text-danger">Not set by partner</span>' ?></td>
                        <td class="text-end"><?= $m($x['sales']) ?></td>
                        <td class="text-end text-muted"><?= $m($x['upcoming']) ?></td>
                        <td class="text-end"><?= $m($x['earned']) ?></td>
                        <td class="text-end"><?= $m($x['paid_out']) ?></td>
                        <td class="text-end fw-bold <?= $x['owed'] > 0 ? 'text-danger' : '' ?>"><?= $m($x['owed']) ?></td>
                        <td>
                            <?php if ($x['owed'] > 0) : ?>
                            <form method="post" action="<?= base_url('modules/backend/mobility/payouts') ?>" class="d-flex gap-1" data-fees='<?= esc(json_encode($fees), 'attr') ?>'>
                                <?= csrf_field() ?><input type="hidden" name="operator_id" value="<?= (int) $o->id ?>">
                                <input class="form-control form-control-sm" style="width:90px" type="number" step="0.01" min="0.01" max="<?= $x['owed'] ?>" name="amount" value="<?= $x['owed'] ?>" required>
                                <select class="form-select form-select-sm" name="method" style="width:110px"><?php foreach ($methods as $k => $v) : ?><option value="<?= $k ?>" <?= $o->payout_method === $k ? 'selected' : '' ?>><?= $v ?></option><?php endforeach ?></select>
                                <input class="form-control form-control-sm" name="reference" placeholder="Ref" style="width:90px">
                                <button class="btn btn-sm btn-success" title="Record and tell the partner"><i class="fas fa-check"></i></button>
                            </form><div class="po-net small text-success mt-1"></div>
                            <?php else : ?><span class="text-muted small">Nothing owed</span><?php endif ?>
                        </td>
                    </tr>
                <?php endforeach ?>
                </tbody>
            </table>
        </div>
    </div>
</div>

<div class="card">
    <div class="card-body">
        <h5 class="mb-3">Payout history</h5>
        <table class="table table-sm">
            <thead><tr><th>Date</th><th>Partner</th><th>Method</th><th>Reference</th><th class="text-end">From balance</th><th class="text-end">Sending fee</th><th class="text-end">Sent</th></tr></thead>
            <tbody>
            <?php if (!$history) : ?><tr><td colspan="7" class="text-muted text-center py-3">No payouts yet.</td></tr><?php endif ?>
            <?php foreach ($history as $h) : ?>
                <tr><td><?= esc(date('j M Y H:i', strtotime($h->created_at))) ?></td><td><?= esc($h->name) ?></td><td><?= esc($methods[$h->method] ?? $h->method) ?></td><td class="font-monospace small"><?= esc($h->reference ?: '—') ?></td><td class="text-end"><?= $m($h->amount) ?></td><td class="text-end text-muted"><?= $m($h->fee ?? 0) ?></td><td class="text-end fw-bold"><?= $m($h->amount - ($h->fee ?? 0)) ?></td></tr>
            <?php endforeach ?>
            </tbody>
        </table>
    </div>
</div>
<script>
// Show what the provider receives after the sending fee (they pay it, not Bus263).
document.querySelectorAll('form[data-fees]').forEach(function (f) {
    var fees = JSON.parse(f.dataset.fees), out = f.parentNode.querySelector('.po-net');
    function upd() {
        var a = parseFloat(f.amount.value) || 0, m = f.method ? f.method.value : f.dataset.method, fee = Math.round(a * (fees[m] || 0)) / 100;
        out.textContent = 'Send $' + (a - fee).toFixed(2) + (fee > 0 ? ' · sending fee $' + fee.toFixed(2) + ' (' + fees[m] + '%) kept' : '');
    }
    f.addEventListener('input', upd); f.addEventListener('change', upd); upd();
});
</script>
<?php echo $this->endSection() ?>
