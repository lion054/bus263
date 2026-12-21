<?php echo $this->extend('template/admin/main') ?>
<?php echo $this->section('content') ?>
<?php echo $this->include('common/message') ?>
<?php echo view('Modules\Mobility\Views\_nav', ['current' => 'stops', 'resources' => $resources, 'newCount' => $newCount]) ?>
<?php $base = strtotime((string) ($trip->start_time ?: '00:00')); ?>
<div class="card mb-4">
    <div class="card-body">
        <p class="text-muted">Departs <b><?= esc($trip->start_time) ?></b>. Enter minutes after departure for each stop; the clock time updates as you type.</p>
        <form method="post" action="<?= base_url('modules/backend/mobility/stops/' . $trip->id) ?>" style="max-width:640px">
            <?= csrf_field() ?>
            <table class="table align-middle">
                <thead><tr><th>#</th><th>Stop</th><th style="width:170px">Minutes after departure</th><th>Arrives</th></tr></thead>
                <tbody>
                <?php foreach ($ids as $seq => $loc) : $off = old('offset')[$loc] ?? ($offsets[$loc] ?? ($seq === 0 ? 0 : '')); ?>
                    <tr>
                        <td><?= $seq + 1 ?></td>
                        <td><?= esc($locations[(int) $loc] ?? ('Location ' . $loc)) ?></td>
                        <td>
                            <?php if ($seq === 0) : ?>
                                <input type="hidden" name="offset[<?= $loc ?>]" value="0"><span class="text-muted">0 (departure)</span>
                            <?php else : ?>
                                <input class="form-control js-off" type="number" min="1" max="4320" step="5" name="offset[<?= $loc ?>]" value="<?= esc($off) ?>" required>
                            <?php endif ?>
                        </td>
                        <td class="js-clock" data-base="<?= $base ?>"><?= $off !== '' ? date('h:i A', $base + (int) $off * 60) : '—' ?></td>
                    </tr>
                <?php endforeach ?>
                </tbody>
            </table>
            <div class="d-flex gap-2">
                <button class="btn btn-success"><i class="fas fa-save me-1"></i>Save times</button>
                <a class="btn btn-light" href="<?= base_url('modules/backend/mobility/stops') ?>">Back</a>
            </div>
        </form>
    </div>
</div>
<script>
document.querySelectorAll('.js-off').forEach(function (i) {
  i.addEventListener('input', function () {
    var td = i.closest('tr').querySelector('.js-clock'), b = Number(td.dataset.base) * 1000, m = Number(i.value);
    if (!i.value) { td.textContent = '—'; return; }
    var d = new Date(b + m * 60000), h = d.getHours(), mm = String(d.getMinutes()).padStart(2, '0');
    td.textContent = ((h + 11) % 12 + 1) + ':' + mm + (h < 12 ? ' AM' : ' PM') + (m >= 1440 ? ' (+' + Math.floor((d - new Date(b).setHours(0,0,0,0)) / 86400000) + 'd)' : '');
  });
});
</script>
<?php echo $this->endSection() ?>
