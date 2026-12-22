<?php /** Mobility section tabs */ $cur = $current ?? ''; ?>
<ul class="nav nav-pills mb-3 flex-wrap gap-1">
    <li class="nav-item"><a class="nav-link <?= $cur === 'requests' ? 'active' : '' ?>" href="<?= base_url('modules/backend/mobility/requests') ?>"><i class="fas fa-inbox me-1"></i>Requests<?php if (!empty($newCount)) : ?> <span class="badge bg-danger"><?= $newCount ?></span><?php endif ?></a></li>
    <li class="nav-item"><a class="nav-link <?= $cur === 'confirmations' ? 'active' : '' ?>" href="<?= base_url('modules/backend/mobility/confirmations') ?>"><i class="fas fa-ticket-alt me-1"></i>Confirm bookings</a></li>
    <?php foreach ($resources as $k => $res) : ?>
        <li class="nav-item"><a class="nav-link <?= $cur === $k ? 'active' : '' ?>" href="<?= base_url("modules/backend/mobility/$k") ?>"><i class="fas <?= $res['icon'] ?> me-1"></i><?= esc($res['title']) ?></a></li>
    <?php endforeach ?>
    <li class="nav-item"><a class="nav-link <?= $cur === 'pass-operators' ? 'active' : '' ?>" href="<?= base_url('modules/backend/mobility/pass-operators') ?>"><i class="fas fa-user-check me-1"></i>Partners<?php $pend = \Config\Database::connect()->table('pass_operators')->where('status', 'pending')->where('deleted_at', null)->countAllResults(); if ($pend) : ?> <span class="badge bg-warning text-dark"><?= $pend ?></span><?php endif ?></a></li>
    <li class="nav-item"><a class="nav-link <?= $cur === 'payouts' ? 'active' : '' ?>" href="<?= base_url('modules/backend/mobility/payouts') ?>"><i class="fas fa-hand-holding-usd me-1"></i>Payouts</a></li>
    <li class="nav-item"><a class="nav-link <?= $cur === 'messages' ? 'active' : '' ?>" href="<?= base_url('modules/backend/mobility/messages') ?>"><i class="fas fa-paper-plane me-1"></i>Payments &amp; messages</a></li>
    <li class="nav-item"><a class="nav-link <?= $cur === 'route-requests' ? 'active' : '' ?>" href="<?= base_url('modules/backend/mobility/route-requests') ?>"><i class="fas fa-hand-paper me-1"></i>Route requests</a></li>
    <li class="nav-item"><a class="nav-link <?= $cur === 'stops' ? 'active' : '' ?>" href="<?= base_url('modules/backend/mobility/stops') ?>"><i class="fas fa-route me-1"></i>Bus stop times</a></li>
    <li class="nav-item"><a class="nav-link <?= $cur === 'settings' ? 'active' : '' ?>" href="<?= base_url('modules/backend/mobility/settings') ?>"><i class="fas fa-sliders-h me-1"></i>Booking rules</a></li>
</ul>
