<?php

namespace Modules\Business\Database\Migrations;

use CodeIgniter\Database\Migration;

/** Growth plan: Bus keeps 1% of each online fare on top of the passenger booking fee. */
class GrowthCommission extends Migration
{
    public function up()
    {
        $this->db->table('saas_plans')->where('code', 'growth')->update(['commission_pct' => 1]);
    }

    public function down()
    {
        $this->db->table('saas_plans')->where('code', 'growth')->update(['commission_pct' => 0]);
    }
}
