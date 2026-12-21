<?php

namespace Modules\Mobility\Database\Migrations;

use CodeIgniter\Database\Migration;

/** Providers pay the cost of sending their payout: fee % per payout method, and the fee kept on each partner payout. */
class PayoutSendingFee extends Migration
{
    public function up()
    {
        if (!$this->db->fieldExists('fee', 'partner_payouts')) {
            $this->forge->addColumn('partner_payouts', ['fee' => ['type' => 'DECIMAL', 'constraint' => '10,2', 'default' => 0, 'after' => 'amount']]);
        }
        foreach (['smilecash' => 2, 'ecocash' => 3.3, 'onemoney' => 3.3, 'innbucks' => 3.3, 'bank' => 5] as $m => $pct) {
            $this->db->query('INSERT IGNORE INTO app_settings (k, v) VALUES (?, ?)', ['payout_fee_' . $m, (string) $pct]);
        }
    }

    public function down()
    {
        if ($this->db->fieldExists('fee', 'partner_payouts')) $this->forge->dropColumn('partner_payouts', 'fee');
        $this->db->query("DELETE FROM app_settings WHERE k LIKE 'payout_fee_%'");
    }
}
