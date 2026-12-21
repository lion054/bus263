<?php

namespace Modules\Mobility\Database\Migrations;

use CodeIgniter\Database\Migration;

/** Outbound partner clicks (flights), for matching affiliate commission reports. */
class CreateMobilityClicks extends Migration
{
    public function up()
    {
        $this->forge->addField([
            'id'         => ['type' => 'INT', 'unsigned' => true, 'auto_increment' => true],
            'partner_id' => ['type' => 'INT', 'unsigned' => true],
            'kind'       => ['type' => 'VARCHAR', 'constraint' => 20, 'default' => 'flights'],
            'click_id'   => ['type' => 'VARCHAR', 'constraint' => 32],
            'route'      => ['type' => 'VARCHAR', 'constraint' => 40, 'default' => ''],
            'depart'     => ['type' => 'DATE', 'null' => true],
            'return'     => ['type' => 'DATE', 'null' => true],
            'adults'     => ['type' => 'TINYINT', 'unsigned' => true, 'default' => 1],
            'ip_hash'    => ['type' => 'CHAR', 'constraint' => 40, 'default' => ''],
            'referer'    => ['type' => 'VARCHAR', 'constraint' => 255, 'default' => ''],
            'created_at' => ['type' => 'DATETIME', 'null' => true],
        ]);
        $this->forge->addKey('id', true);
        $this->forge->addUniqueKey('click_id');
        $this->forge->addKey(['partner_id', 'created_at']);
        $this->forge->createTable('mobility_clicks', true);
    }

    public function down()
    {
        $this->forge->dropTable('mobility_clicks', true);
    }
}
