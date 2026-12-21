<?php

namespace Modules\Mobility\Database\Migrations;

use CodeIgniter\Database\Migration;

/** LinkWa removed: Finivex is the only online gateway (row 7), payments live in online_payments. */
class FinivexOnly extends Migration
{
    public function up()
    {
        if ($this->db->tableExists('linkwa_payments') && !$this->db->tableExists('online_payments')) {
            $this->db->query('RENAME TABLE linkwa_payments TO online_payments');
        }
        $this->db->table('paymentgateways')->where('id', 7)->update(['name' => 'finivex', 'status' => 1, 'updated_at' => date('Y-m-d H:i:s')]);
        if ($this->db->tableExists('linkwas')) $this->forge->dropTable('linkwas');
    }

    public function down()
    {
        if ($this->db->tableExists('online_payments') && !$this->db->tableExists('linkwa_payments')) {
            $this->db->query('RENAME TABLE online_payments TO linkwa_payments');
        }
        $this->db->table('paymentgateways')->where('id', 7)->update(['name' => 'linkwa']);
    }
}
