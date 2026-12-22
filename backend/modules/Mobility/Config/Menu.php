<?php

/**
 * Admin sidebar: Mobility (cars, trains, passes, flight partners, requests). Super admins only.
 *
 * @var string $menuname
 */
if ((int) session()->get('role_id') !== 1) return;

$mobilityNew = \Config\Database::connect()->table('mobility_requests')->where('status', 'new')->where('deleted_at', null)->countAllResults();
?>
<li class="<?php echo ($menuname == 'mobility') ? 'mm-active' : '' ?>">
    <a class="has-arrow material-ripple" href="#">
        <i class="fas fa-route"></i>
        Mobility
        <?php if ($mobilityNew) : ?><span class="badge bg-danger ms-2"><?php echo $mobilityNew ?></span><?php endif ?>
    </a>
    <ul class="nav-second-level">
        <li><a href="<?php echo base_url('modules/backend/mobility/confirmations') ?>">Confirm bookings</a></li>
        <li><a href="<?php echo base_url('modules/backend/mobility/requests') ?>">Booking requests<?php if ($mobilityNew) : ?> <span class="badge bg-danger"><?php echo $mobilityNew ?></span><?php endif ?></a></li>
        <li><a href="<?php echo base_url('modules/backend/mobility/cars') ?>">Rental cars</a></li>
        <li><a href="<?php echo base_url('modules/backend/mobility/trains') ?>">Train services</a></li>
        <li><a href="<?php echo base_url('modules/backend/mobility/passes') ?>">Bus passes</a></li>
        <li><a href="<?php echo base_url('modules/backend/mobility/kombi') ?>">Kombi routes</a></li>
        <li><a href="<?php echo base_url('modules/backend/mobility/pass-operators') ?>">Partners</a></li>
        <li><a href="<?php echo base_url('modules/backend/mobility/payouts') ?>">Payouts</a></li>
        <li><a href="<?php echo base_url('modules/backend/mobility/messages') ?>">Payments &amp; messages</a></li>
        <li><a href="<?php echo base_url('modules/backend/mobility/route-requests') ?>">Route requests</a></li>
        <li><a href="<?php echo base_url('modules/backend/mobility/partners') ?>">Flight partners</a></li>
    </ul>
</li>
