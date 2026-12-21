<?php echo $this->extend('template/admin/main') ?>
<?php echo $this->section('content') ?>
<?php echo $this->include('common/message') ?>
<?php echo view('Modules\Mobility\Views\_nav', ['current' => $r['key'], 'resources' => $resources, 'newCount' => $newCount]) ?>
<?php
$weekday = ['1' => 'Mon', '2' => 'Tue', '3' => 'Wed', '4' => 'Thu', '5' => 'Fri', '6' => 'Sat', '7' => 'Sun'];
$cell = function ($col, $row) use ($r, $locations, $weekday) {
    $v = $row->$col ?? '';
    [$label, $type, $opt] = ($r['fields'][$col] ?? [$col, 'text', []]) + [2 => []];
    switch ($type) {
        case 'select': return $v === '' || $v === null ? '<span class="text-muted">—</span>' : esc($opt['options'][$v] ?? $v);
        case 'bool': return $v ? '<span class="badge bg-success">Yes</span>' : '<span class="badge bg-secondary">No</span>';
        case 'money': return '$' . number_format((float) $v, 2);
        case 'location': return esc($locations[(int) $v] ?? '—');
        case 'fares': return esc(implode(' · ', array_map(fn ($k, $p) => "$k \$$p", array_keys($j = json_decode($v, true) ?: []), $j)));
        case 'image':
            if (!$v) return '<span class="text-muted">—</span>';
            $src = preg_match('#^(https?:)?//#', $v) ? $v : ($v[0] === '/' ? rtrim(preg_replace('#/backend/?$#', '', rtrim(base_url(), '/')), '/') . $v : base_url('public/' . $v));
            return '<img src="' . esc($src) . '" alt="" style="height:40px;max-width:120px;object-fit:contain;border-radius:6px;padding:2px;background:' . (!empty($row->dark) ? '#14161f' : '#f6f7f9') . '">';
        case 'tiers':
            $t = json_decode((string) $v, true) ?: [];
            if (!$t) return '<span class="text-muted">Flat price</span>';
            return esc(implode(' · ', array_map(fn ($x) => ($x['max'] === null ? $x['min'] . '+' : ($x['min'] == $x['max'] ? $x['min'] : $x['min'] . '–' . $x['max'])) . ': $' . rtrim(rtrim(number_format((float) $x['price'], 2, '.', ''), '0'), '.') . ($x['per'] === 'person' ? ' pp' : ' trip'), $t)));
        case 'multiselect':
            $ids = array_filter(explode(',', (string) $v));
            if (!$ids) return '<span class="text-muted">Everywhere</span>';
            $map = in_array($col, ['days', 'weekdays'], true) ? $weekday : array_map(fn ($n) => explode(',', $n)[0], $locations);
            return esc(implode(', ', array_map(fn ($i) => $map[$i] ?? $i, $ids)));
        default: return esc(mb_strimwidth((string) $v, 0, 70, '…'));
    }
};
?>
<div class="card mb-4">
    <div class="card-body">
        <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
            <p class="text-muted mb-0" style="max-width:720px"><?= esc($r['help']) ?></p>
            <a class="btn btn-success" href="<?= base_url("modules/backend/mobility/{$r['key']}/new") ?>"><i class="fas fa-plus me-1"></i>Add <?= esc($r['singular']) ?></a>
        </div>
        <div class="table-responsive">
            <table class="table table-bordered table-striped table-hover align-middle">
                <thead><tr><th>#</th><?php foreach ($r['columns'] as $label) : ?><th><?= esc($label) ?></th><?php endforeach ?><th style="width:110px">Action</th></tr></thead>
                <tbody>
                <?php if (!$rows) : ?><tr><td colspan="<?= count($r['columns']) + 2 ?>" class="text-center text-muted py-4">Nothing here yet.</td></tr><?php endif ?>
                <?php foreach ($rows as $i => $row) : ?>
                    <tr>
                        <td><?= $i + 1 ?></td>
                        <?php foreach (array_keys($r['columns']) as $col) : ?><td><?= $cell($col, $row) ?></td><?php endforeach ?>
                        <td>
                            <form method="post" action="<?= base_url("modules/backend/mobility/{$r['key']}/{$row->id}/delete") ?>" onsubmit="return confirm('Delete this <?= esc($r['singular']) ?>?')" class="d-inline-flex gap-1">
                                <?= csrf_field() ?>
                                <a class="btn btn-sm btn-info text-white" href="<?= base_url("modules/backend/mobility/{$r['key']}/{$row->id}/edit") ?>" title="Edit"><i class="fas fa-edit"></i></a>
                                <button class="btn btn-sm btn-danger" title="Delete"><i class="far fa-trash-alt"></i></button>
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
