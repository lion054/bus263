<?php echo $this->extend('template/admin/main') ?>
<?php echo $this->section('content') ?>
<?php echo $this->include('common/message') ?>
<?php echo view('Modules\Mobility\Views\_nav', ['current' => 'settings', 'resources' => $resources, 'newCount' => $newCount]) ?>
<div class="card mb-4">
    <div class="card-body">
        <form method="post" action="<?= base_url('modules/backend/mobility/settings') ?>" class="row g-4" style="max-width:760px">
            <?= csrf_field() ?>
            <div class="col-md-6">
                <label class="form-label fw-semibold" for="cut">Online booking closes (hours before departure)</label>
                <input class="form-control" id="cut" name="booking_cutoff_hours" type="number" step="0.5" min="0" max="72" value="<?= esc((float) ($ws->booking_cutoff_hours ?? 2)) ?>">
                <div class="form-text">Buses leaving sooner than this are hidden from search and cannot be booked online. Applies at each passenger's boarding stop.</div>
            </div>
            <div class="col-md-6">
                <label class="form-label fw-semibold" for="lay">Minimum self-transfer time (minutes)</label>
                <input class="form-control" id="lay" name="min_layover_minutes" type="number" step="15" min="30" max="1440" value="<?= esc((int) ($ws->min_layover_minutes ?? 180)) ?>">
                <div class="form-text">For two-bus connections. Operators use different stations, so allow time to get across town.</div>
            </div>
            <div class="col-12">
                <div class="alert alert-light border mb-0">
                    <b>Payments:</b> every booking is confirmed by payment (no pay later). Payment keys are under
                    <a href="<?= base_url('modules/backend/linkwa') ?>">Payment gateways → LinkWa</a>.
                </div>
            </div>
            <div class="col-12"><button class="btn btn-success"><i class="fas fa-save me-1"></i>Save</button></div>
        </form>
    </div>
</div>
<?php echo $this->endSection() ?>
