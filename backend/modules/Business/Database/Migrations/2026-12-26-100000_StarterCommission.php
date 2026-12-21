<?php

namespace Modules\Business\Database\Migrations;

use CodeIgniter\Database\Migration;

/** Starter (free) plan: Bus keeps 2% of each online fare on top of the passenger booking fee. */
class StarterCommission extends Migration
{
    public function up()
    {
        $this->db->table('saas_plans')->where('code', 'starter')->update(['commission_pct' => 2]);
    }

    public function down()
    {
        $this->db->table('saas_plans')->where('code', 'starter')->update(['commission_pct' => 0]);
    }
}
