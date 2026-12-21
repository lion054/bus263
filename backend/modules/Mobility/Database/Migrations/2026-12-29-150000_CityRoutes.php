<?php

namespace Modules\Mobility\Database\Migrations;

use CodeIgniter\Database\Migration;

/**
 * Kombi routes (e.g. Kuwadzana ⇄ Town) sold as route passes: one or two routes, by the day,
 * week (Mon–Fri paid, weekends free) or month (22 working days, weekends free).
 * Replaces Harare's made-up "all city routes" passes.
 */
class CityRoutes extends Migration
{
    public function up()
    {
        if (!$this->db->tableExists('mobility_city_routes')) {
            $this->forge->addField([
                'id'          => ['type' => 'INT', 'unsigned' => true, 'auto_increment' => true],
                'location_id' => ['type' => 'INT', 'unsigned' => true],
                'from_place'  => ['type' => 'VARCHAR', 'constraint' => 80],
                'to_place'    => ['type' => 'VARCHAR', 'constraint' => 80],
                'fare'        => ['type' => 'DECIMAL', 'constraint' => '8,2', 'default' => 1],
                'operator_id' => ['type' => 'INT', 'unsigned' => true, 'null' => true],
                'status'      => ['type' => 'TINYINT', 'constraint' => 1, 'default' => 1],
                'sort'        => ['type' => 'INT', 'default' => 0],
                'created_at'  => ['type' => 'DATETIME', 'null' => true],
                'updated_at'  => ['type' => 'DATETIME', 'null' => true],
                'deleted_at'  => ['type' => 'DATETIME', 'null' => true],
            ]);
            $this->forge->addKey('id', true);
            $this->forge->addKey('location_id');
            $this->forge->createTable('mobility_city_routes');
        }
        $harare = $this->db->table('locations')->select('id')->like('name', 'Harare', 'after')->get()->getRow();
        if (!$harare) return;
        $now = date('Y-m-d H:i:s');
        $routes = [
            ['Kuwadzana', 'Town'], ['Warren Park', 'Town'], ['Dzivarasekwa', 'Town'], ['Mbare', 'Town'], ['Glen View', 'Town'], ['Budiriro', 'Town'],
            ['Highfield', 'Town'], ['Kambuzuma', 'Town'], ['Mufakose', 'Town'], ['Mabvuku', 'Town'], ['Tafara', 'Town'], ['Epworth', 'Town'], ['Chitungwiza', 'Town'],
            ['Town', 'Borrowdale'], ['Town', 'Avondale'], ['Town', 'Mount Pleasant'], ['Town', 'Greendale'], ['Town', 'Hatfield'], ['Town', 'Waterfalls'], ['Town', 'Belvedere'],
        ];
        if (!$this->db->table('mobility_city_routes')->where('location_id', $harare->id)->countAllResults()) {
            foreach ($routes as $i => [$a, $b]) {
                $this->db->table('mobility_city_routes')->insert(['location_id' => $harare->id, 'from_place' => $a, 'to_place' => $b, 'fare' => 1, 'sort' => $i, 'created_at' => $now, 'updated_at' => $now]);
            }
        }
        // Harare's bus passes were placeholders: route passes replace them.
        $this->db->table('mobility_passes')->where('location_id', $harare->id)->whereIn('period', ['Weekly', 'Monthly'])->where('operator_id', null)->where('deleted_at', null)->update(['deleted_at' => $now]);
    }

    public function down()
    {
        $this->forge->dropTable('mobility_city_routes', true);
    }
}
