<?php echo $this->extend('template/admin/main') ?>
<?php echo $this->section('content') ?>
<?php echo $this->include('common/message') ?>
<?= view('Modules\Business\Views\_nav', ['current' => 'payouts', 'pending' => $pending]) ?>
<?php $m = fn ($v) => '$' . number_format((float) $v, 2); ?>
<div class="alert alert-info small">Online ticket money (less commission) becomes <b>available</b> the day after the bus travels. Monthly plan fees are taken from it. Pay each operator on their plan's payout days, then record it here: they get a WhatsApp and email receipt. A negative balance means they owe Bus; they can pay it from their dashboard.</div>
<div class="card mb-4"><div class="card-body">
    <div class="table-responsive"><table class="table align-middle">
        <thead><tr><th>Company</th><th>Pay to</th><th>Payout days</th><th class="text-end">After travel</th><th class="text-end">Available</th><th style="width:330px">Record a payout</th></tr></thead>
        <tbody>
        <?php if (!$rows) : ?><tr><td colspan="6" class="text-center text-muted py-4">No balances yet.</td></tr><?php endif ?>
        <?php foreach ($rows as ['co' => $c, 'm' => $x, 'plan' => $p]) : $dueToday = str_contains((string) $p->payout_days, $today) && $x['available'] > 0 ?>
            <tr class="<?= $dueToday ? 'table-warning' : '' ?>">
                <td><a href="<?= base_url('modules/backend/business/companies/' . $c->id) ?>"><b><?= esc($c->name) ?></b></a><div class="small text-muted"><?= esc($p->name) ?></div></td>
                <td class="small"><?= $c->payout_method ? esc($c->payout_method) . '<br><span class="font-monospace">' . esc($c->payout_account) . '</span>' : '<span class="text-danger">Not set</span>' ?></td>
                <td class="small"><?= esc(str_replace(',', ', ', $p->payout_days)) ?><?= $dueToday ? ' <span class="badge bg-warning text-dark">Today</span>' : '' ?></td>
                <td class="text-end text-muted"><?= $m($x['pending']) ?></td>
                <td class="text-end fw-bold <?= $x['available'] < 0 ? 'text-danger' : '' ?>"><?= $m($x['available']) ?></td>
                <td><?php if ($x['available'] > 0) : ?>
                    <form method="post" action="<?= base_url('modules/backend/business/payouts') ?>" class="d-flex gap-1"><?= csrf_field() ?>
                        <input type="hidden" name="company_id" value="<?= $c->id ?>">
                        <input class="form-control form-control-sm" style="width:90px" name="amount" type="number" step="0.01" max="<?= $x['available'] ?>" value="<?= $x['available'] ?>">
                        <input class="form-control form-control-sm" name="reference" placeholder="Transfer ref">
                        <button class="btn btn-sm btn-success" onclick="return confirm('Record this payout and notify the operator?')">Paid</button>
                    </form>
                <?php elseif ($x['available'] < 0) : ?><span class="small text-danger">Owes Bus263 <?= $m(-$x['available']) ?></span><?php endif ?></td>
            </tr>
        <?php endforeach ?>
        </tbody>
    </table></div>
</div></div>
<div class="card"><div class="card-body">
    <h5>History</h5>
    <table class="table table-sm small"><thead><tr><th>Date</th><th>Company</th><th>Type</th><th>Ref</th><th class="text-end">Amount</th></tr></thead><tbody>
    <?php foreach ($history as $h) : ?><tr><td><?= date('j M Y H:i', strtotime($h->created_at)) ?></td><td><?= esc($h->name) ?></td><td><?= $h->type === 'payout' ? 'Paid out' : 'Paid in' ?></td><td class="font-monospace"><?= esc($h->ref) ?></td><td class="text-end"><?= $m(abs($h->amount)) ?></td></tr><?php endforeach ?>
    <?php if (!$history) : ?><tr><td colspan="5" class="text-muted text-center">Nothing yet</td></tr><?php endif ?>
    </tbody></table>
</div></div>
<?php echo $this->endSection() ?>
