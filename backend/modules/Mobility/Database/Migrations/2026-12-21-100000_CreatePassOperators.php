<?php

namespace Modules\Mobility\Database\Migrations;

use CodeIgniter\Database\Migration;

/**
 * Commute passes run by verified operators ("school runs" for workers), and route requests
 * that the public can back with "I want this too" until operators take the seats.
 *
 *   pass_operators          a driver or company that signs up; admin verifies before they can publish
 *   pass_operator_tokens    sign-in sessions for the operator dashboard (hashed)
 *   route_requests          "Chitungwiza → Town CBD, 06:30, back 17:30, Mon–Fri" in a city
 *   route_votes             each person who wants that route (the requester is the first);
 *                           pass_id is set when an operator's commute pass takes their seat
 *   mobility_passes         + operator, route, times, weekdays, seats, monthly price
 */
class CreatePassOperators extends Migration
{
    private function timestamps(): array
    {
        return [
            'created_at' => ['type' => 'DATETIME', 'null' => true],
            'updated_at' => ['type' => 'DATETIME', 'null' => true],
            'deleted_at' => ['type' => 'DATETIME', 'null' => true],
        ];
    }

    public function up()
    {
        $this->forge->addField([
            'id'             => ['type' => 'INT', 'unsigned' => true, 'auto_increment' => true],
            'name'           => ['type' => 'VARCHAR', 'constraint' => 120, 'comment' => 'business or driver name shown to customers'],
            'contact_name'   => ['type' => 'VARCHAR', 'constraint' => 80],
            'phone'          => ['type' => 'VARCHAR', 'constraint' => 24],
            'email'          => ['type' => 'VARCHAR', 'constraint' => 120, 'default' => ''],
            'password_hash'  => ['type' => 'VARCHAR', 'constraint' => 255],
            'id_number'      => ['type' => 'VARCHAR', 'constraint' => 40, 'default' => ''],
            'licence_number' => ['type' => 'VARCHAR', 'constraint' => 40, 'default' => ''],
            'location_id'    => ['type' => 'INT', 'unsigned' => true, 'comment' => 'home city'],
            'vehicle'        => ['type' => 'VARCHAR', 'constraint' => 80, 'default' => '', 'comment' => 'make and model'],
            'vehicle_reg'    => ['type' => 'VARCHAR', 'constraint' => 20, 'default' => ''],
            'seats'          => ['type' => 'TINYINT', 'unsigned' => true, 'default' => 4],
            'services'       => ['type' => 'VARCHAR', 'constraint' => 60, 'default' => 'commute', 'comment' => 'commute,city'],
            'status'         => ['type' => 'VARCHAR', 'constraint' => 12, 'default' => 'pending', 'comment' => 'pending|verified|suspended'],
            'verified_at'    => ['type' => 'DATETIME', 'null' => true],
            'admin_note'     => ['type' => 'TEXT', 'null' => true],
        ] + $this->timestamps());
        $this->forge->addKey('id', true);
        $this->forge->addUniqueKey('phone');
        $this->forge->addKey('status');
        $this->forge->createTable('pass_operators', true);

        $this->forge->addField([
            'id'          => ['type' => 'INT', 'unsigned' => true, 'auto_increment' => true],
            'operator_id' => ['type' => 'INT', 'unsigned' => true],
            'token_hash'  => ['type' => 'CHAR', 'constraint' => 64],
            'expires_at'  => ['type' => 'DATETIME'],
            'created_at'  => ['type' => 'DATETIME', 'null' => true],
        ]);
        $this->forge->addKey('id', true);
        $this->forge->addUniqueKey('token_hash');
        $this->forge->addKey('operator_id');
        $this->forge->createTable('pass_operator_tokens', true);

        $this->forge->addField([
            'id'          => ['type' => 'INT', 'unsigned' => true, 'auto_increment' => true],
            'location_id' => ['type' => 'INT', 'unsigned' => true],
            'from_place'  => ['type' => 'VARCHAR', 'constraint' => 80],
            'to_place'    => ['type' => 'VARCHAR', 'constraint' => 80],
            'route_key'   => ['type' => 'VARCHAR', 'constraint' => 170, 'comment' => 'normalised city|from|to, to merge duplicates'],
            'depart_time' => ['type' => 'VARCHAR', 'constraint' => 5, 'default' => '06:30'],
            'return_time' => ['type' => 'VARCHAR', 'constraint' => 5, 'null' => true],
            'weekdays'    => ['type' => 'VARCHAR', 'constraint' => 20, 'default' => '1,2,3,4,5'],
            'status'      => ['type' => 'VARCHAR', 'constraint' => 12, 'default' => 'open', 'comment' => 'open|closed'],
        ] + $this->timestamps());
        $this->forge->addKey('id', true);
        $this->forge->addKey(['location_id', 'status']);
        $this->forge->addKey('route_key');
        $this->forge->createTable('route_requests', true);

        $this->forge->addField([
            'id'               => ['type' => 'INT', 'unsigned' => true, 'auto_increment' => true],
            'route_request_id' => ['type' => 'INT', 'unsigned' => true],
            'name'             => ['type' => 'VARCHAR', 'constraint' => 80],
            'phone'            => ['type' => 'VARCHAR', 'constraint' => 24],
            'pickup_area'      => ['type' => 'VARCHAR', 'constraint' => 120, 'default' => ''],
            'is_requester'     => ['type' => 'TINYINT', 'constraint' => 1, 'default' => 0],
            'pass_id'          => ['type' => 'INT', 'unsigned' => true, 'null' => true, 'comment' => 'commute pass that took this seat'],
            'ip'               => ['type' => 'VARCHAR', 'constraint' => 45, 'default' => ''],
            'created_at'       => ['type' => 'DATETIME', 'null' => true],
        ]);
        $this->forge->addKey('id', true);
        $this->forge->addUniqueKey(['route_request_id', 'phone']);
        $this->forge->addKey('pass_id');
        $this->forge->createTable('route_votes', true);

        $cols = [
            'operator_id'      => ['type' => 'INT', 'unsigned' => true, 'null' => true],
            'route_request_id' => ['type' => 'INT', 'unsigned' => true, 'null' => true],
            'from_place'       => ['type' => 'VARCHAR', 'constraint' => 80, 'null' => true],
            'to_place'         => ['type' => 'VARCHAR', 'constraint' => 80, 'null' => true],
            'depart_time'      => ['type' => 'VARCHAR', 'constraint' => 5, 'null' => true],
            'return_time'      => ['type' => 'VARCHAR', 'constraint' => 5, 'null' => true],
            'weekdays'         => ['type' => 'VARCHAR', 'constraint' => 20, 'null' => true],
            'seats'            => ['type' => 'TINYINT', 'unsigned' => true, 'null' => true],
            'vehicle'          => ['type' => 'VARCHAR', 'constraint' => 80, 'null' => true],
            'price_month'      => ['type' => 'DECIMAL', 'constraint' => '10,2', 'null' => true],
        ];
        foreach ($cols as $name => $def) {
            if (!$this->db->fieldExists($name, 'mobility_passes')) $this->forge->addColumn('mobility_passes', [$name => $def]);
        }
    }

    public function down()
    {
        foreach (['route_votes', 'route_requests', 'pass_operator_tokens', 'pass_operators'] as $t) $this->forge->dropTable($t, true);
        foreach (['operator_id', 'route_request_id', 'from_place', 'to_place', 'depart_time', 'return_time', 'weekdays', 'seats', 'vehicle', 'price_month'] as $c) {
            if ($this->db->fieldExists($c, 'mobility_passes')) $this->forge->dropColumn('mobility_passes', $c);
        }
    }
}
