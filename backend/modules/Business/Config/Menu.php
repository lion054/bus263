<?php
/** Admin sidebar: Bus263 for Business (coach companies). Super admins only. @var string $menuname */
if ((int) session()->get('role_id') !== 1) return;
$bizPending = \Config\Database::connect()->table('coach_companies')->where('status', 'pending')->where('deleted_at', null)->countAllResults();
?>
<li class="<?php echo ($menuname == 'business') ? 'mm-active' : '' ?>">
    <a class="has-arrow material-ripple" href="#">
        <i class="fas fa-briefcase"></i>
        Bus263 for Business
        <?php if ($bizPending) : ?><span class="badge bg-danger ms-2"><?php echo $bizPending ?></span><?php endif ?>
    </a>
    <ul class="nav-second-level">
        <li><a href="<?php echo base_url('modules/backend/business/companies') ?>">Coach companies</a></li>
        <li><a href="<?php echo base_url('modules/backend/business/payouts') ?>">Payouts</a></li>
        <li><a href="<?php echo base_url('modules/backend/business/plans') ?>">Plans</a></li>
    </ul>
</li>
