<?php echo $this->extend('template/admin/main') ?>
<?php echo $this->section('content') ?>
<?php echo $this->include('common/message') ?>
<?php echo view('Modules\Mobility\Views\_nav', ['current' => 'stops', 'resources' => $resources, 'newCount' => $newCount]) ?>
<div class="card mb-4">
    <div class="card-body">
        <p class="text-muted" style="max-width:760px">When each bus reaches each town. Search, the stop list on results and checkout, and the booking cut-off all use these times. Routes and fares are edited under Trips and Sub trips.</p>
        <div class="table-responsive">
            <table class="table table-hover align-middle datatable">
                <thead><tr><th>#</th><th>Company</th><th>Route</th><th>Departs</th><th>Stops</th><th>Journey</th><th>Timed</th><th></th></tr></thead>
                <tbody>
                <?php foreach ($trips as $t) : ?>
                    <tr>
                        <td><?= $t->id ?></td>
                        <td><?= esc($t->company_name) ?></td>
                        <td><?= esc($t->route) ?></td>
                        <td><?= esc($t->start_time) ?></td>
                        <td><?= $t->stops ?></td>
                        <td><?= esc($t->journey_hour) ?> h</td>
                        <td><?= (int) $t->timed === $t->stops ? '<span class="badge bg-success">All stops</span>' : '<span class="badge bg-warning text-dark">' . (int) $t->timed . ' of ' . $t->stops . '</span>' ?></td>
                        <td><a class="btn btn-sm btn-info text-white" href="<?= base_url('modules/backend/mobility/stops/' . $t->id) ?>"><i class="fas fa-edit"></i> Edit times</a></td>
                    </tr>
                <?php endforeach ?>
                </tbody>
            </table>
        </div>
    </div>
</div>
<?php echo $this->endSection() ?>
