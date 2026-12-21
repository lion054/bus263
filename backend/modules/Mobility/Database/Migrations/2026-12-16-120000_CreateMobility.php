<?php

namespace Modules\Mobility\Database\Migrations;

use CodeIgniter\Database\Migration;

/**
 * Mobility: car rental (self-drive / chauffeur), trains, city bus passes, flight partners,
 * and one inbox of customer booking requests for all of them.
 */
class CreateMobility extends Migration
{
    private function timestamps(): array
    {
        return [
            'created_at' => ['type' => 'DATETIME', 'null' => true],
            'updated_at' => ['type' => 'DATETIME', 'null' => true],
            'deleted_at' => ['type' => 'DATETIME', 'null' => true],
        ];
    }

    private function money(): array
    {
        return ['type' => 'DECIMAL', 'constraint' => '10,2', 'default' => 0];
    }

    public function up()
    {
        // airports for the Flights tab
        if (!$this->db->fieldExists('iata', 'locations')) {
            $this->forge->addColumn('locations', ['iata' => ['type' => 'VARCHAR', 'constraint' => 3, 'null' => true, 'after' => 'name']]);
        }

        $this->forge->addField([
            'id'                   => ['type' => 'INT', 'unsigned' => true, 'auto_increment' => true],
            'name'                 => ['type' => 'VARCHAR', 'constraint' => 120],
            'category'             => ['type' => 'VARCHAR', 'constraint' => 40, 'default' => 'Sedan'],
            'seats'                => ['type' => 'TINYINT', 'unsigned' => true, 'default' => 5],
            'bags'                 => ['type' => 'TINYINT', 'unsigned' => true, 'default' => 2],
            'transmission'         => ['type' => 'VARCHAR', 'constraint' => 12, 'default' => 'Automatic'],
            'image'                => ['type' => 'VARCHAR', 'constraint' => 255, 'null' => true],
            'daily_rate'           => $this->money(),
            'chauffeur_daily_rate' => $this->money(),
            'chauffeur_required'   => ['type' => 'TINYINT', 'constraint' => 1, 'default' => 0],
            'one_way_fee'          => $this->money(),
            'deposit'              => $this->money(),
            'locations'            => ['type' => 'VARCHAR', 'constraint' => 255, 'default' => '', 'comment' => 'comma list of location ids; empty = everywhere'],
            'features'             => ['type' => 'VARCHAR', 'constraint' => 255, 'default' => ''],
            'status'               => ['type' => 'TINYINT', 'constraint' => 1, 'default' => 1],
            'sort'                 => ['type' => 'SMALLINT', 'default' => 0],
        ] + $this->timestamps());
        $this->forge->addKey('id', true);
        $this->forge->createTable('mobility_cars', true);

        $this->forge->addField([
            'id'                => ['type' => 'INT', 'unsigned' => true, 'auto_increment' => true],
            'operator'          => ['type' => 'VARCHAR', 'constraint' => 80],
            'service_name'      => ['type' => 'VARCHAR', 'constraint' => 120],
            'from_location_id'  => ['type' => 'INT', 'unsigned' => true],
            'to_location_id'    => ['type' => 'INT', 'unsigned' => true],
            'departs'           => ['type' => 'VARCHAR', 'constraint' => 5, 'comment' => 'HH:MM 24h'],
            'arrives'           => ['type' => 'VARCHAR', 'constraint' => 5],
            'arrive_day_offset' => ['type' => 'TINYINT', 'unsigned' => true, 'default' => 0],
            'days'              => ['type' => 'VARCHAR', 'constraint' => 20, 'default' => '1,2,3,4,5,6,7', 'comment' => 'ISO weekdays 1=Mon'],
            'fares'             => ['type' => 'TEXT', 'comment' => 'JSON {"Economy": 8, "Sleeper": 15}'],
            'notes'             => ['type' => 'VARCHAR', 'constraint' => 255, 'default' => ''],
            'status'            => ['type' => 'TINYINT', 'constraint' => 1, 'default' => 1],
        ] + $this->timestamps());
        $this->forge->addKey('id', true);
        $this->forge->addKey(['from_location_id', 'to_location_id']);
        $this->forge->createTable('mobility_trains', true);

        $this->forge->addField([
            'id'          => ['type' => 'INT', 'unsigned' => true, 'auto_increment' => true],
            'location_id' => ['type' => 'INT', 'unsigned' => true],
            'name'        => ['type' => 'VARCHAR', 'constraint' => 120],
            'period'      => ['type' => 'VARCHAR', 'constraint' => 12, 'default' => 'Monthly'],
            'scope'       => ['type' => 'VARCHAR', 'constraint' => 20, 'default' => 'All city routes'],
            'price'       => $this->money(),
            'rides'       => ['type' => 'VARCHAR', 'constraint' => 60, 'default' => 'Unlimited'],
            'description' => ['type' => 'TEXT', 'null' => true],
            'status'      => ['type' => 'TINYINT', 'constraint' => 1, 'default' => 1],
        ] + $this->timestamps());
        $this->forge->addKey('id', true);
        $this->forge->addKey('location_id');
        $this->forge->createTable('mobility_passes', true);

        $this->forge->addField([
            'id'           => ['type' => 'INT', 'unsigned' => true, 'auto_increment' => true],
            'kind'         => ['type' => 'VARCHAR', 'constraint' => 20, 'default' => 'flights'],
            'name'         => ['type' => 'VARCHAR', 'constraint' => 80],
            'url_template' => ['type' => 'VARCHAR', 'constraint' => 500],
            'affiliate_id' => ['type' => 'VARCHAR', 'constraint' => 120, 'default' => ''],
            'is_default'   => ['type' => 'TINYINT', 'constraint' => 1, 'default' => 0],
            'status'       => ['type' => 'TINYINT', 'constraint' => 1, 'default' => 1],
        ] + $this->timestamps());
        $this->forge->addKey('id', true);
        $this->forge->createTable('mobility_partners', true);

        $this->forge->addField([
            'id'            => ['type' => 'INT', 'unsigned' => true, 'auto_increment' => true],
            'ref'           => ['type' => 'VARCHAR', 'constraint' => 16],
            'kind'          => ['type' => 'VARCHAR', 'constraint' => 12],
            'status'        => ['type' => 'VARCHAR', 'constraint' => 12, 'default' => 'new'],
            'customer_name' => ['type' => 'VARCHAR', 'constraint' => 80],
            'phone'         => ['type' => 'VARCHAR', 'constraint' => 24],
            'email'         => ['type' => 'VARCHAR', 'constraint' => 120, 'default' => ''],
            'summary'       => ['type' => 'VARCHAR', 'constraint' => 255, 'default' => ''],
            'details'       => ['type' => 'JSON'],
            'estimate'      => $this->money(),
            'quote'         => ['type' => 'DECIMAL', 'constraint' => '10,2', 'null' => true],
            'currency'      => ['type' => 'VARCHAR', 'constraint' => 3, 'default' => 'USD'],
            'admin_note'    => ['type' => 'TEXT', 'null' => true],
            'ip'            => ['type' => 'VARCHAR', 'constraint' => 45, 'default' => ''],
            'user_agent'    => ['type' => 'VARCHAR', 'constraint' => 255, 'default' => ''],
        ] + $this->timestamps());
        $this->forge->addKey('id', true);
        $this->forge->addUniqueKey('ref');
        $this->forge->addKey(['kind', 'status']);
        $this->forge->createTable('mobility_requests', true);
    }

    public function down()
    {
        foreach (['mobility_requests', 'mobility_partners', 'mobility_passes', 'mobility_trains', 'mobility_cars'] as $t) {
            $this->forge->dropTable($t, true);
        }
        if ($this->db->fieldExists('iata', 'locations')) {
            $this->forge->dropColumn('locations', 'iata');
        }
    }
}
