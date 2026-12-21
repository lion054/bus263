<?php echo $this->extend('template/admin/main') ?>
<?php echo $this->section('content') ?>
<?php echo $this->include('common/message') ?>
<?php echo view('Modules\Mobility\Views\_nav', ['current' => 'requests', 'resources' => $resources, 'newCount' => $newCount]) ?>
<?php
$wa = preg_replace('/\D/', '', $row->phone);
if (strlen($wa) === 10 && $wa[0] === '0') $wa = '263' . substr($wa, 1);
$amount = $row->quote !== null ? (float) $row->quote : (float) $row->estimate;
$msg = "Hi {$row->customer_name}, this is Bus263 about your request {$row->ref} ({$row->summary})." . ($amount > 0 ? ' The price is $' . number_format($amount, 2) . '.' : '');
$pretty = function ($k) { return ucfirst(str_replace('_', ' ', $k)); };
?>
<div class="row g-4">
    <div class="col-lg-7">
        <div class="card h-100">
            <div class="card-body">
                <div class="d-flex justify-content-between align-items-start mb-3">
                    <div>
                        <div class="text-muted small text-uppercase"><?= esc($row->kind) ?> request</div>
                        <h4 class="mb-1 font-monospace"><?= esc($row->ref) ?></h4>
                        <div><?= esc($row->summary) ?></div>
                    </div>
                    <div class="text-end"><div class="text-muted small">Estimate</div><div class="fs-3 fw-bold">$<?= number_format((float) $row->estimate, 2) ?></div></div>
                </div>
                <table class="table table-sm">
                    <tr><th style="width:180px">Customer</th><td><?= esc($row->customer_name) ?></td></tr>
                    <tr><th>Phone</th><td><a href="tel:<?= esc($row->phone) ?>"><?= esc($row->phone) ?></a></td></tr>
                    <tr><th>Email</th><td><?= $row->email ? '<a href="mailto:' . esc($row->email) . '">' . esc($row->email) . '</a>' : '—' ?></td></tr>
                    <?php foreach ($details as $k => $v) : if (in_array($k, ['lines'], true) || str_ends_with($k, '_id') || in_array($k, ['pickup', 'dropoff', 'from', 'to'], true) && is_int($v)) continue; ?>
                        <tr><th><?= esc($pretty($k)) ?></th><td><?= esc(is_bool($v) ? ($v ? 'Yes' : 'No') : (is_array($v) ? json_encode($v) : (string) $v)) ?></td></tr>
                    <?php endforeach ?>
                    <?php if (!empty($details['lines'])) : ?>
                        <tr><th>Price breakdown</th><td><?php foreach ($details['lines'] as $l) : ?><div class="d-flex justify-content-between"><span><?= esc($l['label']) ?></span><span>$<?= number_format($l['amount'], 2) ?></span></div><?php endforeach ?></td></tr>
                    <?php endif ?>
                    <tr><th>Received</th><td><?= esc($row->created_at) ?> <span class="text-muted small">from <?= esc($row->ip) ?></span></td></tr>
                </table>
                <div class="d-flex flex-wrap gap-2">
                    <a class="btn btn-success" target="_blank" rel="noopener" href="https://wa.me/<?= esc($wa) ?>?text=<?= rawurlencode($msg) ?>"><i class="fab fa-whatsapp me-1"></i>WhatsApp customer</a>
                    <a class="btn btn-outline-secondary" href="tel:<?= esc($row->phone) ?>"><i class="fas fa-phone me-1"></i>Call</a>
                    <?php if ($row->email) : ?><a class="btn btn-outline-secondary" href="mailto:<?= esc($row->email) ?>?subject=<?= rawurlencode('Your Bus request ' . $row->ref) ?>&body=<?= rawurlencode($msg) ?>"><i class="fas fa-envelope me-1"></i>Email</a><?php endif ?>
                </div>
            </div>
        </div>
    </div>
    <div class="col-lg-5">
        <?php
        $B = \Modules\Mobility\Libraries\Bookings::class;
        $pay = ['unpaid' => 'secondary', 'paid' => 'success', 'refund_due' => 'danger', 'refunded' => 'dark'][$row->payment_status] ?? 'secondary';
        $partner = $row->provider_id ? \Config\Database::connect()->table('pass_operators')->where('id', $row->provider_id)->get()->getRow() : null;
        $log = \Config\Database::connect()->table('notification_log')->where('ref', $row->ref)->orderBy('id', 'DESC')->limit(12)->get()->getResult();
        $url = base_url('modules/backend/mobility/requests/' . $row->id);
        ?>
        <div class="card mb-3">
            <div class="card-body">
                <div class="d-flex justify-content-between align-items-center mb-2">
                    <h5 class="mb-0">Payment</h5>
                    <span class="badge bg-<?= $pay ?> text-uppercase"><?= esc(str_replace('_', ' ', $row->payment_status)) ?></span>
                </div>
                <table class="table table-sm mb-2">
                    <tr><th style="width:150px">Status</th><td class="text-capitalize"><?= esc($row->status) ?><?php if ($row->cancel_reason) : ?> <span class="text-muted small">(<?= esc($row->cancel_reason) ?>)</span><?php endif ?></td></tr>
                    <tr><th>To pay</th><td>$<?= number_format($B::due($row), 2) ?><?= $row->quote !== null ? ' <span class="text-muted small">quoted</span>' : '' ?></td></tr>
                    <?php if ($row->paid_amount !== null) : ?>
                        <tr><th>Paid</th><td class="fw-bold text-success">$<?= number_format((float) $row->paid_amount, 2) ?> <span class="text-muted small fw-normal"><?= esc($row->paid_at) ?></span></td></tr>
                        <tr><th>Payment ref</th><td class="font-monospace small"><?= esc($row->payment_ref ?: '—') ?></td></tr>
                    <?php elseif ($row->hold_until && in_array($row->status, ['pending', 'quoted'], true)) : ?>
                        <tr><th>Pay by</th><td><?= esc(date('j M H:i', strtotime($row->hold_until))) ?></td></tr>
                    <?php endif ?>
                    <?php if ($partner) : ?>
                        <tr><th>Partner</th><td><?= esc($partner->name) ?> · <a href="tel:<?= esc($partner->phone) ?>"><?= esc($partner->phone) ?></a></td></tr>
                        <?php if ($row->provider_share !== null) : ?><tr><th>Split</th><td>Partner $<?= number_format((float) $row->provider_share, 2) ?> · Bus263 $<?= number_format((float) $row->commission, 2) ?></td></tr><?php endif ?>
                    <?php endif ?>
                </table>

                <?php if ($row->payment_status === 'unpaid' && in_array($row->status, ['new', 'quoted', 'pending'], true)) : ?>
                    <form method="post" action="<?= $url ?>" class="border rounded p-3 mb-2">
                        <?= csrf_field() ?><input type="hidden" name="action" value="send_quote">
                        <label class="form-label fw-semibold">Price to charge (USD)</label>
                        <div class="input-group mb-2"><span class="input-group-text">$</span>
                            <input type="number" step="0.01" min="1" name="quote" class="form-control" required value="<?= esc($row->quote ?? ((float) $row->estimate > 0 ? $row->estimate : '')) ?>"></div>
                        <input type="hidden" name="admin_note" value="<?= esc($row->admin_note) ?>">
                        <button class="btn btn-primary w-100"><i class="fas fa-paper-plane me-1"></i><?= $row->status === 'quoted' ? 'Update price and resend pay link' : 'Send price and pay link' ?></button>
                        <div class="form-text">The customer gets an email and WhatsApp with a link to pay online. Paying confirms the booking.</div>
                    </form>
                    <details class="mb-2"><summary class="small text-muted">Paid another way (cash, bank)?</summary>
                        <form method="post" action="<?= $url ?>" class="d-flex gap-2 mt-2"><?= csrf_field() ?><input type="hidden" name="action" value="mark_paid">
                            <input class="form-control form-control-sm" type="number" step="0.01" name="amount" placeholder="Amount" required value="<?= esc($B::due($row) ?: '') ?>">
                            <input class="form-control form-control-sm" name="reference" placeholder="Receipt / ref">
                            <button class="btn btn-sm btn-outline-success text-nowrap">Record payment</button></form>
                    </details>
                <?php endif ?>

                <div class="d-flex flex-wrap gap-2">
                    <?php if ($row->status === 'confirmed') : ?>
                        <form method="post" action="<?= $url ?>"><?= csrf_field() ?><input type="hidden" name="action" value="complete"><button class="btn btn-outline-success btn-sm"><i class="fas fa-flag-checkered me-1"></i>Mark completed</button></form>
                    <?php endif ?>
                    <?php if ($row->payment_status === 'refund_due') : ?>
                        <form method="post" action="<?= $url ?>"><?= csrf_field() ?><input type="hidden" name="action" value="refunded"><button class="btn btn-danger btn-sm"><i class="fas fa-undo me-1"></i>Mark refunded ($<?= number_format((float) $row->paid_amount, 2) ?>)</button></form>
                    <?php endif ?>
                    <?php if ($row->payment_status === 'paid' || $row->status === 'quoted') : ?>
                        <form method="post" action="<?= $url ?>"><?= csrf_field() ?><input type="hidden" name="action" value="resend"><button class="btn btn-outline-secondary btn-sm"><i class="fas fa-redo me-1"></i>Resend messages</button></form>
                    <?php endif ?>
                </div>
                <?php if (!in_array($row->status, ['cancelled', 'completed'], true)) : ?>
                    <details class="mt-3"><summary class="small text-danger">Cancel this booking</summary>
                        <form method="post" action="<?= $url ?>" class="mt-2"><?= csrf_field() ?><input type="hidden" name="action" value="cancel">
                            <input class="form-control form-control-sm mb-2" name="reason" placeholder="Reason the customer will see" required>
                            <button class="btn btn-sm btn-outline-danger w-100"><?= $row->payment_status === 'paid' ? 'Cancel and mark refund due' : 'Cancel booking' ?></button></form>
                    </details>
                <?php endif ?>
            </div>
        </div>
        <div class="card mb-3">
            <div class="card-body">
                <h6 class="mb-2">Internal note</h6>
                <form method="post" action="<?= $url ?>"><?= csrf_field() ?><input type="hidden" name="action" value="note">
                    <textarea name="admin_note" class="form-control mb-2" rows="3"><?= esc($row->admin_note) ?></textarea>
                    <button class="btn btn-sm btn-outline-primary">Save note</button></form>
            </div>
        </div>
        <div class="card">
            <div class="card-body">
                <h6 class="mb-2">Messages sent</h6>
                <?php if (!$log) : ?><div class="text-muted small">None yet.</div><?php endif ?>
                <?php foreach ($log as $l) : ?>
                    <div class="d-flex justify-content-between small border-bottom py-1">
                        <span><i class="<?= $l->channel === 'whatsapp' ? 'fab fa-whatsapp text-success' : 'fas fa-envelope text-primary' ?> me-1"></i><?= esc($l->event) ?> → <?= esc($l->recipient) ?></span>
                        <span class="<?= $l->status === 'sent' ? 'text-success' : ($l->status === 'failed' ? 'text-danger' : 'text-muted') ?>" title="<?= esc($l->error) ?>"><?= esc($l->status) ?></span>
                    </div>
                <?php endforeach ?>
            </div>
        </div>
    </div>
</div>
<?php echo $this->endSection() ?>
