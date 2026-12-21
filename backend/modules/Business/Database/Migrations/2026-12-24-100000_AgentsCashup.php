<?php

namespace Modules\Business\Database\Migrations;

use CodeIgniter\Database\Migration;

/**
 * Agents (outside sellers with their own commission) and the daily cash-up for every
 * person who takes money: clerks count the cash, managers confirm they received it.
 */
class AgentsCashup extends Migration
{
    public function up()
    {
        $this->forge->addColumn('coach_users', [
            'commission_pct' => ['type' => 'DECIMAL', 'constraint' => '5,2', 'null' => true, 'after' => 'role'],
            'office'         => ['type' => 'VARCHAR', 'constraint' => 80, 'null' => true, 'after' => 'commission_pct'],
        ]);
        $this->forge->addColumn('tickets', [
            'pay_code'         => ['type' => 'VARCHAR', 'constraint' => 12, 'null' => true],
            'agent_commission' => ['type' => 'DECIMAL', 'constraint' => '10,2', 'null' => true],
        ]);
        $this->forge->addField([
            'id'             => ['type' => 'INT', 'unsigned' => true, 'auto_increment' => true],
            'company_id'     => ['type' => 'INT', 'unsigned' => true],
            'user_id'        => ['type' => 'INT', 'unsigned' => true],
            'day'            => ['type' => 'DATE'],
            'tickets'        => ['type' => 'INT', 'unsigned' => true, 'default' => 0],
            'totals'         => ['type' => 'TEXT', 'null' => true],
            'expected_cash'  => ['type' => 'DECIMAL', 'constraint' => '10,2', 'default' => 0],
            'commission'     => ['type' => 'DECIMAL', 'constraint' => '10,2', 'default' => 0],
            'declared_cash'  => ['type' => 'DECIMAL', 'constraint' => '10,2', 'default' => 0],
            'variance'       => ['type' => 'DECIMAL', 'constraint' => '10,2', 'default' => 0],
            'note'           => ['type' => 'VARCHAR', 'constraint' => 255, 'null' => true],
            'status'         => ['type' => 'VARCHAR', 'constraint' => 12, 'default' => 'submitted'],
            'confirmed_by'   => ['type' => 'INT', 'unsigned' => true, 'null' => true],
            'confirmed_note' => ['type' => 'VARCHAR', 'constraint' => 255, 'null' => true],
            'confirmed_at'   => ['type' => 'DATETIME', 'null' => true],
            'created_at'     => ['type' => 'DATETIME', 'null' => true],
            'updated_at'     => ['type' => 'DATETIME', 'null' => true],
        ]);
        $this->forge->addKey('id', true);
        $this->forge->addUniqueKey(['user_id', 'day']);
        $this->forge->addKey(['company_id', 'day']);
        $this->forge->createTable('coach_cashups', true);
        // backfill the payment method of counter tickets already sold
        $this->db->query("UPDATE tickets SET pay_code = LOWER(SUBSTRING_INDEX(SUBSTRING_INDEX(payment_detail, ' ', 2), ' ', -1)) WHERE channel = 'counter' AND pay_code IS NULL AND payment_detail LIKE 'Counter %'");
    }

    public function down()
    {
        $this->forge->dropTable('coach_cashups', true);
        $this->forge->dropColumn('tickets', ['pay_code', 'agent_commission']);
        $this->forge->dropColumn('coach_users', ['commission_pct', 'office']);
    }
}
