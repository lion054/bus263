<?php echo $this->extend('template/admin/main') ?>
<?php echo $this->section('content') ?>
<?php echo $this->include('common/message') ?>
<?php echo view('Modules\Mobility\Views\_nav', ['current' => 'confirmations', 'resources' => $resources, 'newCount' => $newCount]) ?>
<div class="card mb-4">
    <div class="card-body">
        <p class="text-muted" style="max-width:820px">Paid bus tickets the customer sees as <b>Processing</b>. Book each seat with the coach company, then type the company's booking reference and press <b>Mark booked</b>.
            The ticket becomes <b>Booked</b>, the e-ticket shows the company's reference, and the customer gets the updated e-ticket by email. Contracted companies and counter sales are booked straight away and don't appear here.</p>
        <div class="table-responsive">
            <table class="table align-middle">
                <thead><tr><th>Travel</th><th>Trip</th><th>Passenger</th><th>Seats</th><th>Bus263 ref</th><th style="min-width:300px">Coach company reference</th></tr></thead>
                <tbody>
                <?php if (!$rows) : ?><tr><td colspan="6" class="text-center text-muted py-4">Nothing waiting: every paid ticket has the coach company's reference.</td></tr><?php endif ?>
                <?php foreach ($rows as $r) : $soon = strtotime($r->day) <= strtotime('tomorrow'); ?>
                    <tr>
                        <td class="fw-semibold"><?= esc(date('D j M', strtotime($r->day))) ?><?php if ($soon) : ?> <span class="badge bg-danger">soon</span><?php endif ?></td>
                        <td><?= esc(explode(',', (string) $r->pick)[0]) ?> → <?= esc(explode(',', (string) $r->dropname)[0]) ?><div class="small text-muted"><?= esc($r->company) ?></div></td>
                        <td><?= esc($r->passenger_name ?: '—') ?><div class="small text-muted"><?= esc($r->passenger_phone ?: '') ?><?= $r->email ? ' · ' . esc($r->email) : '' ?></div></td>
                        <td><?= esc(implode(', ', array_unique(array_filter(array_map('trim', explode(',', (string) $r->seats)))))) ?> <span class="text-muted small">(<?= (int) $r->pax ?>)</span></td>
                        <td><a href="<?= esc(rtrim(\Modules\Mobility\Libraries\AppSettings::siteUrl(), '/') . '/ticket-tracking?booking_id=' . rawurlencode($r->booking_id)) ?>" target="_blank" rel="noopener"><code><?= esc($r->booking_id) ?></code></a></td>
                        <td>
                            <form method="post" action="<?= base_url('modules/backend/mobility/confirmations/' . rawurlencode($r->booking_id)) ?>" class="d-flex gap-2">
                                <?= csrf_field() ?>
                                <input type="hidden" name="trip_id" value="<?= (int) $r->trip_id ?>">
                                <input type="hidden" name="day" value="<?= esc($r->day) ?>">
                                <input name="operator_ref" class="form-control form-control-sm" placeholder="e.g. EC-48213" maxlength="40" required>
                                <button class="btn btn-sm btn-success text-nowrap">Mark booked</button>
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
