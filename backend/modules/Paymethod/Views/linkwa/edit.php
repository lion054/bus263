<?php echo $this->extend('template/admin/main') ?>
<?php echo $this->section('content') ?>
<?php echo $this->include('common/message') ?>
<?php
    $saved = fn($v) => !empty($v) ? '•••• ' . esc(substr($v, -4)) . ' saved' : 'Not set';
    $env = (int) ($linkwa->environment ?? 0);
?>
<div class="card mb-4">
  <div class="card-body">
    <form action="<?php echo base_url(route_to('save-linkwa')) ?>" method="post" class="row g-3" accept-charset="utf-8" autocomplete="off">
      <input type="hidden" name="<?php echo csrf_token(); ?>" value="<?php echo csrf_hash(); ?>">
      <div class="col-lg-8 mx-auto">
        <p class="text-muted">Customers pay on LinkWa's secure page with EcoCash, OneMoney, InnBucks, Omari, SmileCash, Visa or Mastercard. Keys come from your LinkWa dashboard. Saved keys are never shown again: leave a box empty to keep the saved key.</p>

        <label class="form-label mt-2 fw-bold">Mode</label>
        <div class="form-check">
          <input class="form-check-input" type="radio" name="environment" id="lw_sandbox" value="0" <?php echo $env === 0 ? 'checked' : '' ?>>
          <label class="form-check-label" for="lw_sandbox">Sandbox (testing, no real money)</label>
        </div>
        <div class="form-check">
          <input class="form-check-input" type="radio" name="environment" id="lw_live" value="1" <?php echo $env === 1 ? 'checked' : '' ?>>
          <label class="form-check-label" for="lw_live">Live (real payments)</label>
        </div>

        <div class="mt-4">
          <label for="sandbox_key" class="form-label fw-bold">Sandbox API key</label>
          <input type="password" id="sandbox_key" name="sandbox_key" class="form-control" placeholder="sk_sandbox_…" autocomplete="new-password">
          <small class="text-muted"><?php echo $saved($linkwa->sandbox_key ?? null) ?></small>
          <?php if (!empty($linkwa->sandbox_key)) : ?><label class="ms-3 small"><input type="checkbox" name="clear_sandbox_key" value="1"> Remove</label><?php endif ?>
        </div>

        <div class="mt-3">
          <label for="live_key" class="form-label fw-bold">Live API key</label>
          <input type="password" id="live_key" name="live_key" class="form-control" placeholder="sk_live_…" autocomplete="new-password">
          <small class="text-muted"><?php echo $saved($linkwa->live_key ?? null) ?></small>
          <?php if (!empty($linkwa->live_key)) : ?><label class="ms-3 small"><input type="checkbox" name="clear_live_key" value="1"> Remove</label><?php endif ?>
        </div>

        <div class="mt-3">
          <label for="webhook_secret" class="form-label fw-bold">Webhook signing secret</label>
          <input type="password" id="webhook_secret" name="webhook_secret" class="form-control" placeholder="From LinkWa dashboard → Webhooks" autocomplete="new-password">
          <small class="text-muted"><?php echo $saved($linkwa->webhook_secret ?? null) ?></small>
          <?php if (!empty($linkwa->webhook_secret)) : ?><label class="ms-3 small"><input type="checkbox" name="clear_webhook_secret" value="1"> Remove</label><?php endif ?>
        </div>

        <div class="mt-3">
          <label class="form-label fw-bold">Webhook URL (add this in your LinkWa dashboard)</label>
          <input type="text" class="form-control" value="<?php echo esc($webhookUrl) ?>" readonly onclick="this.select()">
          <small class="text-muted">Event: payment.completed. The site also confirms each payment when the customer returns, so bookings still complete without the webhook.</small>
        </div>

        <div class="text-center mt-4">
          <button type="submit" class="btn btn-success"><?php echo lang("Localize.submit") ?></button>
        </div>
      </div>
    </form>
  </div>
</div>
<?php echo $this->endSection() ?>
