<?php

namespace Modules\Mobility\Database\Migrations;

use CodeIgniter\Database\Migration;

/** Online payments can come from Finivex (main) or LinkWa (fallback): record which. */
class FinivexGateway extends Migration
{
    public function up()
    {
        if ($this->db->tableExists('linkwa_payments') && !$this->db->fieldExists('gateway', 'linkwa_payments')) {
            $this->forge->addColumn('linkwa_payments', ['gateway' => ['type' => 'VARCHAR', 'constraint' => 12, 'default' => 'linkwa', 'after' => 'id']]);
            $this->db->query('CREATE INDEX lp_gateway_txn ON linkwa_payments (gateway, short_url)');
        }
    }

    public function down()
    {
        if ($this->db->fieldExists('gateway', 'linkwa_payments')) $this->forge->dropColumn('linkwa_payments', 'gateway');
    }
}
