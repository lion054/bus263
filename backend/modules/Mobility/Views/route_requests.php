<?php echo $this->extend('template/admin/main') ?>
<?php echo $this->section('content') ?>
<?php echo $this->include('common/message') ?>
<?php echo view('Modules\Mobility\Views\_nav', ['current' => 'route-requests', 'resources' => $resources, 'newCount' => $newCount]) ?>
<?php
$days = [1 => 'Mon', 2 => 'Tue', 3 => 'Wed', 4 => 'Thu', 5 => 'Fri', 6 => 'Sat', 7 => 'Sun'];
$dayText = fn ($w) => $w === [1, 2, 3, 4, 5] ? 'Mon–Fri' : ($w === [1, 2, 3, 4, 5, 6] ? 'Mon–Sat' : implode(' ', array_map(fn ($d) => $days[$d], $w)));
$wa = function ($phone) {
    $d = preg_replace('/\D/', '', $phone);
    if (strlen($d) === 10 && $d[0] === '0') $d = '263' . substr($d, 1);
    return $d;
};
?>
<div class="card mb-4">
    <div class="card-body">
        <p class="text-muted" style="max-width:780px">Routes people asked for. <b>Wanted</b> counts the person who asked plus everyone who tapped "I want this too". <b>Offered</b> is the seats verified operators have put on the route (their bids). When a bid arrives, message the people waiting so they can book it: the WhatsApp button fills in the message.</p>
        <div class="table-responsive">
            <table class="table align-middle">
                <thead><tr><th>Route</th><th>City</th><th>Times</th><th class="text-center">Wanted</th><th class="text-center">Offered</th><th class="text-center">Still open</th><th>Bids</th><th></th></tr></thead>
                <tbody>
                <?php if (!$routes) : ?><tr><td colspan="8" class="text-center text-muted py-4">No route requests yet.</td></tr><?php endif ?>
                <?php foreach ($routes as $r) : $vs = $voters[$r['id']] ?? []; ?>
                    <tr class="<?= $r['status'] === 'closed' ? 'text-muted' : '' ?>">
                        <td class="fw-semibold"><?= esc($r['from']) ?> → <?= esc($r['to']) ?><?php if ($r['status'] === 'closed') : ?> <span class="badge bg-secondary">closed</span><?php endif ?>
                            <div class="small text-muted">Asked <?= esc(date('j M', strtotime($r['created_at']))) ?></div></td>
                        <td><?= esc(explode(',', $r['city'])[0]) ?></td>
                        <?php $win = fn ($w) => $w ? ($w['from'] === $w['to'] ? $w['from'] : $w['from'] . '–' . $w['to']) : ''; ?>
                        <td class="small"><b><?= esc($win($r['depart_window'])) ?></b><?= $r['return_window'] ? ' · back ' . esc($win($r['return_window'])) : '' ?><br><?= esc($dayText($r['weekdays'])) ?></td>
                        <td class="text-center fs-5 fw-bold"><?= $r['wanted'] ?></td>
                        <td class="text-center"><?= $r['offered'] ?></td>
                        <td class="text-center"><span class="badge bg-<?= $r['open'] ? 'danger' : 'success' ?> fs-6"><?= $r['open'] ?></span></td>
                        <td class="small"><?php foreach ($r['bids'] as $b) : ?><div><?= esc($b['operator']) ?>: <?= $b['seats'] ?> seats · $<?= $b['price'] ?>/wk<?= $b['price_month'] ? ' · $' . $b['price_month'] . '/mo' : '' ?> · <?= $b['seats_left'] ?> left</div><?php endforeach ?><?= $r['bids'] ? '' : '<span class="text-muted">None yet</span>' ?></td>
                        <td>
                            <form method="post" action="<?= base_url('modules/backend/mobility/route-requests/' . $r['id']) ?>" class="d-flex gap-1">
                                <?= csrf_field() ?>
                                <button type="button" class="btn btn-sm btn-outline-primary" data-bs-toggle="collapse" data-bs-target="#rv<?= $r['id'] ?>">People (<?= count($vs) ?>)</button>
                                <?php if ($r['status'] === 'open') : ?><button class="btn btn-sm btn-outline-secondary" name="action" value="close">Close</button><?php else : ?><button class="btn btn-sm btn-outline-success" name="action" value="reopen">Reopen</button><?php endif ?>
                                <button class="btn btn-sm btn-outline-danger" name="action" value="delete" onclick="return confirm('Delete this route request?')"><i class="far fa-trash-alt"></i></button>
                            </form>
                        </td>
                    </tr>
                    <tr class="collapse" id="rv<?= $r['id'] ?>"><td colspan="8" class="bg-light">
                        <table class="table table-sm mb-0">
                            <thead><tr><th>Name</th><th>Phone</th><th>Pick-up area</th><th>Times</th><th>Joined</th><th></th></tr></thead>
                            <?php foreach ($vs as $v) :
                                $msg = $r['bids']
                                    ? "Hi {$v->name}, good news from Bus263: a driver now runs {$r['from']} → {$r['to']} ({$r['depart_time']}). Book your seat on the Passes page before it fills."
                                    : "Hi {$v->name}, thanks for asking for {$r['from']} → {$r['to']} on Bus263. " . $r['wanted'] . ' people want it so far; we will tell you as soon as a driver takes it.'; ?>
                                <tr><td><?= esc($v->name) ?><?= $v->is_requester ? ' <span class="badge bg-info">asked first</span>' : '' ?></td><td><?= esc($v->phone) ?></td><td><?= esc($v->pickup_area ?: '—') ?></td><td><?= esc($v->depart_time ?: $r['depart_time']) ?><?= ($v->return_time ?: $r['return_time']) ? ' · back ' . esc($v->return_time ?: $r['return_time']) : '' ?></td><td class="text-muted"><?= esc(date('j M H:i', strtotime($v->created_at))) ?></td>
                                    <td><a class="btn btn-sm btn-success" target="_blank" rel="noopener" href="https://wa.me/<?= esc($wa($v->phone)) ?>?text=<?= rawurlencode($msg) ?>"><i class="fab fa-whatsapp me-1"></i>WhatsApp</a></td></tr>
                            <?php endforeach ?>
                        </table>
                    </td></tr>
                <?php endforeach ?>
                </tbody>
            </table>
        </div>
    </div>
</div>
<?php echo $this->endSection() ?>
