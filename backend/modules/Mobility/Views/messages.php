<?php echo $this->extend('template/admin/main') ?>
<?php echo $this->section('content') ?>
<?php echo $this->include('common/message') ?>
<?php echo view('Modules\Mobility\Views\_nav', ['current' => 'messages', 'resources' => $resources, 'newCount' => $newCount]) ?>
<?php
$v = fn ($k, $d = '') => esc(($cfg[$k] ?? '') !== '' ? $cfg[$k] : $d);
$has = fn ($k) => ($cfg[$k] ?? '') !== '';
$ok = fn ($b, $yes, $no) => $b ? '<span class="badge bg-success">' . $yes . '</span>' : '<span class="badge bg-danger">' . $no . '</span>';
$N = \Modules\Mobility\Libraries\Notify::class;
$prefix = $cfg['wa_tpl_prefix'] ?? '';
?>
<div class="row g-3 mb-3">
    <div class="col-md-4"><div class="card h-100"><div class="card-body">
        <div class="d-flex justify-content-between"><b>Online payments (Finivex)</b><?= $ok($online, 'On', 'Off') ?></div>
        <p class="small text-muted mb-0 mt-2"><?= $online ? 'Buses, cars, trains and passes are paid at booking; the customer pays the ' . (new \Modules\Paymethod\Controllers\Api\Paymentgateway())->paymentFeePct() . '% Finivex fee.' : 'Finivex keys are missing on the server (.env FINIVEX_API_KEY / FINIVEX_API_SECRET), so bookings come in as requests.' ?></p>
    </div></div></div>
    <div class="col-md-4"><div class="card h-100"><div class="card-body">
        <div class="d-flex justify-content-between"><b>Email (Mailtrap)</b><?= $ok($has('mailtrap_token'), $has('mailtrap_inbox_id') ? 'Test inbox' : 'On', 'Off') ?></div>
        <p class="small text-muted mb-0 mt-2"><?= $has('mailtrap_inbox_id') ? 'Emails go to your Mailtrap test inbox, not to customers. Clear the inbox ID to go live.' : 'Booking, payment and payout emails.' ?></p>
    </div></div></div>
    <div class="col-md-4"><div class="card h-100"><div class="card-body">
        <div class="d-flex justify-content-between"><b>WhatsApp (Cloud API)</b><?= $ok($has('wa_phone_id') && $has('wa_token'), 'On', 'Off') ?></div>
        <p class="small text-muted mb-0 mt-2">Confirmations to customers, new-sale alerts to partners, alerts to you.</p>
    </div></div></div>
</div>

<form method="post" action="<?= base_url('modules/backend/mobility/messages') ?>" autocomplete="off">
    <?= csrf_field() ?>
    <div class="row g-3">
        <div class="col-lg-6">
            <div class="card mb-3"><div class="card-body">
                <h5>Selling</h5>
                <div class="row g-2">
                    <div class="col-6"><label class="form-label fw-semibold">Car hire booking fee ($ per day)</label><input class="form-control" type="number" step="0.5" min="0" max="50" name="car_markup_day" value="<?= $v('car_markup_day', '2') ?>"><div class="form-text">Added to the customer's price. Partners get their full rate.</div></div>
                    <div class="col-6"><label class="form-label fw-semibold">Pass booking fee ($ per person per pass)</label><input class="form-control" type="number" step="0.5" min="0" max="50" name="pass_markup_person" value="<?= $v('pass_markup_person', '1') ?>"><div class="form-text">Added to the customer's price. Drivers get their full price.</div></div>
                    <div class="col-6"><label class="form-label fw-semibold">Hold a car or seat while paying (minutes)</label><input class="form-control" type="number" min="10" max="180" name="hold_minutes" value="<?= $v('hold_minutes', '30') ?>"></div>
                </div>
                <div class="form-text">Partners get the rest of each sale. If a customer does not pay within the hold time, the car or seat is released.</div>
            </div></div>

            <div class="card mb-3"><div class="card-body">
                <h5>Email: Mailtrap</h5>
                <p class="small text-muted">In Mailtrap: Sending Domains → add and verify bus.co.zw → API tokens → create a token with sending access.</p>
                <label class="form-label fw-semibold">API token</label>
                <input class="form-control mb-1" type="password" name="mailtrap_token" placeholder="<?= $has('mailtrap_token') ? 'Saved. Type a new one to replace it' : 'Paste the token' ?>">
                <?php if ($has('mailtrap_token')) : ?><label class="small mb-2"><input type="checkbox" name="clear_mailtrap_token" value="1"> Remove saved token</label><?php endif ?>
                <div class="row g-2">
                    <div class="col-6"><label class="form-label fw-semibold">Sender email</label><input class="form-control" name="mail_from_email" value="<?= $v('mail_from_email', 'bookings@bus.co.zw') ?>"></div>
                    <div class="col-6"><label class="form-label fw-semibold">Sender name</label><input class="form-control" name="mail_from_name" value="<?= $v('mail_from_name', 'Bus') ?>"></div>
                    <div class="col-6"><label class="form-label fw-semibold">Replies go to</label><input class="form-control" name="mail_reply_to" value="<?= $v('mail_reply_to') ?>" placeholder="sales@bus.co.zw"></div>
                    <div class="col-6"><label class="form-label fw-semibold">Test inbox ID (optional)</label><input class="form-control" name="mailtrap_inbox_id" value="<?= $v('mailtrap_inbox_id') ?>" placeholder="Empty = send for real"></div>
                </div>
            </div></div>

            <div class="card mb-3"><div class="card-body">
                <h5>Google</h5>
                <div class="row g-2">
                    <div class="col-12"><label class="form-label fw-semibold">Analytics Measurement ID</label><input class="form-control" name="ga_measurement_id" value="<?= $v('ga_measurement_id') ?>" placeholder="G-XXXXXXXXXX" pattern="G-[A-Z0-9]{4,15}"></div>
                </div>
                <div class="form-text">Analytics → Admin → Data streams → your web stream → Measurement ID. Page views, searches, checkouts and paid bookings are tracked on the site and the bus route pages. Empty = no tracking.</div>
            </div></div>

            <div class="card mb-3"><div class="card-body">
                <h5>Alerts to you</h5>
                <div class="row g-2">
                    <div class="col-6"><label class="form-label fw-semibold">Email</label><input class="form-control" name="admin_alert_email" value="<?= $v('admin_alert_email') ?>" placeholder="sales@bus.co.zw"></div>
                    <div class="col-6"><label class="form-label fw-semibold">WhatsApp number</label><input class="form-control" name="admin_alert_phone" value="<?= $v('admin_alert_phone') ?>" placeholder="+263…"></div>
                </div>
                <div class="form-text">Paid bookings, requests that need a price, refunds due and new partner sign-ups.</div>
                <label class="form-label fw-semibold mt-3">Copy of every email to</label>
                <input class="form-control" name="mail_bcc" value="<?= $v('mail_bcc') ?>" placeholder="office@example.com (comma for more, empty = none)">
                <div class="form-text">Gets a hidden copy (BCC) of every e-ticket, confirmation and reminder sent to customers and partners.</div>
            </div></div>
        </div>

        <div class="col-lg-6">
            <div class="card mb-3"><div class="card-body">
                <h5>WhatsApp: Meta Cloud API</h5>
                <p class="small text-muted">In Meta for Developers → your app → WhatsApp → API setup: copy the <b>Phone number ID</b>, and create a permanent token with a System User in Business Settings.</p>
                <div class="row g-2">
                    <div class="col-7"><label class="form-label fw-semibold">Phone number ID</label><input class="form-control" name="wa_phone_id" value="<?= $v('wa_phone_id') ?>"></div>
                    <div class="col-5"><label class="form-label fw-semibold">API version</label><input class="form-control" name="wa_version" value="<?= $v('wa_version', 'v21.0') ?>"></div>
                    <div class="col-12"><label class="form-label fw-semibold">Access token</label>
                        <input class="form-control" type="password" name="wa_token" placeholder="<?= $has('wa_token') ? 'Saved. Type a new one to replace it' : 'Paste the permanent token' ?>">
                        <?php if ($has('wa_token')) : ?><label class="small"><input type="checkbox" name="clear_wa_token" value="1"> Remove saved token</label><?php endif ?></div>
                    <div class="col-6"><label class="form-label fw-semibold">Template language</label><input class="form-control" name="wa_lang" value="<?= $v('wa_lang', 'en') ?>"></div>
                    <div class="col-6"><label class="form-label fw-semibold">Template name prefix</label><input class="form-control" name="wa_tpl_prefix" value="<?= $v('wa_tpl_prefix') ?>" placeholder="optional, e.g. bus_"></div>
                </div>
                <details class="mt-3">
                    <summary class="fw-semibold">Templates to create in WhatsApp Manager (category: Utility)</summary>
                    <p class="small text-muted mt-2">Messages Bus starts must use approved templates. Create each with this name and body. Until one is approved, Bus sends the same words as plain text, which only arrives if the person messaged you in the last 24 hours.</p>
                    <?php foreach ($N::TEMPLATES as $name => [$body, $use]) : ?>
                        <div class="border rounded p-2 mb-2 small"><code><?= esc($prefix . $name) ?></code> <span class="text-muted">· <?= esc($use) ?></span><div class="mt-1"><?= esc($body) ?></div></div>
                    <?php endforeach ?>
                </details>
            </div></div>
            <button class="btn btn-primary btn-lg w-100 mb-3"><i class="fas fa-save me-1"></i>Save</button>
        </div>
    </div>
</form>

<div class="row g-3">
    <div class="col-lg-5">
        <div class="card"><div class="card-body">
            <h5>Send a test</h5>
            <form method="post" action="<?= base_url('modules/backend/mobility/messages') ?>" class="d-flex gap-2 mb-2"><?= csrf_field() ?>
                <input type="hidden" name="test" value="email"><input class="form-control" name="test_to" type="email" placeholder="you@example.com" required><button class="btn btn-outline-primary text-nowrap"><i class="fas fa-envelope me-1"></i>Email</button></form>
            <form method="post" action="<?= base_url('modules/backend/mobility/messages') ?>" class="d-flex gap-2"><?= csrf_field() ?>
                <input type="hidden" name="test" value="whatsapp"><input class="form-control" name="test_to" placeholder="+263 77…" required><button class="btn btn-outline-success text-nowrap"><i class="fab fa-whatsapp me-1"></i>WhatsApp</button></form>
        </div></div>
    </div>
    <div class="col-lg-7">
        <div class="card"><div class="card-body">
            <h5>Recent messages</h5>
            <div class="table-responsive" style="max-height:420px">
                <table class="table table-sm small">
                    <thead><tr><th>When</th><th></th><th>To</th><th>What</th><th>Ref</th><th>Result</th></tr></thead>
                    <tbody>
                    <?php if (!$log) : ?><tr><td colspan="6" class="text-muted text-center py-3">Nothing sent yet.</td></tr><?php endif ?>
                    <?php foreach ($log as $l) : ?>
                        <tr><td class="text-nowrap"><?= esc(date('j M H:i', strtotime($l->created_at))) ?></td>
                            <td><i class="<?= $l->channel === 'whatsapp' ? 'fab fa-whatsapp text-success' : 'fas fa-envelope text-primary' ?>"></i></td>
                            <td><?= esc($l->recipient) ?></td><td><?= esc($l->event) ?></td><td class="font-monospace"><?= esc($l->ref) ?></td>
                            <td><span class="<?= $l->status === 'sent' ? 'text-success' : ($l->status === 'failed' ? 'text-danger' : 'text-muted') ?>"><?= esc($l->status) ?></span><?php if ($l->error) : ?><div class="text-muted" style="max-width:260px"><?= esc($l->error) ?></div><?php endif ?></td></tr>
                    <?php endforeach ?>
                    </tbody>
                </table>
            </div>
        </div></div>
    </div>
</div>
<?php echo $this->endSection() ?>
