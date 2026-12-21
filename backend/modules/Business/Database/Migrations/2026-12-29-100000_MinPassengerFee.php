<?php

namespace Modules\Business\Database\Migrations;

use CodeIgniter\Database\Migration;

/** Bus263 earns at least $1 per passenger: every plan's passenger fee is $1.00 or more. */
class MinPassengerFee extends Migration
{
    public function up()
    {
        $this->db->query('UPDATE saas_plans SET booking_fee = 1.00 WHERE booking_fee < 1');
    }

    public function down()
    {
        $this->db->table('saas_plans')->where('code', 'growth')->update(['booking_fee' => 0.80]);
        $this->db->table('saas_plans')->where('code', 'fleet')->update(['booking_fee' => 0.50]);
    }
}
