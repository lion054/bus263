<?php $cur = $current ?? '' ?>
<ul class="nav nav-pills mb-3 gap-1">
    <li class="nav-item"><a class="nav-link <?= $cur === 'companies' ? 'active' : '' ?>" href="<?= base_url('modules/backend/business/companies') ?>"><i class="fas fa-bus me-1"></i>Coach companies<?php if ($pending) : ?> <span class="badge bg-danger"><?= $pending ?></span><?php endif ?></a></li>
    <li class="nav-item"><a class="nav-link <?= $cur === 'payouts' ? 'active' : '' ?>" href="<?= base_url('modules/backend/business/payouts') ?>"><i class="fas fa-money-bill-wave me-1"></i>Payouts</a></li>
    <li class="nav-item"><a class="nav-link <?= $cur === 'plans' ? 'active' : '' ?>" href="<?= base_url('modules/backend/business/plans') ?>"><i class="fas fa-tags me-1"></i>Plans</a></li>
</ul>
