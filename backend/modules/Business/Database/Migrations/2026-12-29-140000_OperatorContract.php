<?php

namespace Modules\Business\Database\Migrations;

use CodeIgniter\Database\Migration;

/**
 * Operators listed without a signed contract get the full fare: no commission, no plan
 * fees, and Bus263 pays the payout sending cost. Bus263 keeps only the passenger booking fee.
 * Everyone listed today has no contract; new sign-ups accept the terms, so they default to contracted.
 */
class OperatorContract extends Migration
{
    public function up()
    {
        if (!$this->db->fieldExists('contracted', 'coach_companies')) {
            $this->forge->addColumn('coach_companies', ['contracted' => ['type' => 'TINYINT', 'constraint' => 1, 'default' => 1, 'after' => 'plan']]);
            $this->db->table('coach_companies')->update(['contracted' => 0]);
        }
    }

    public function down()
    {
        if ($this->db->fieldExists('contracted', 'coach_companies')) $this->forge->dropColumn('coach_companies', 'contracted');
    }
}
