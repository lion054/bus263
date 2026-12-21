<?php

namespace Modules\Mobility\Database\Migrations;

use CodeIgniter\Database\Migration;

/**
 * Kombi routes for Bulawayo, Mutare, Gweru and Victoria Falls (fares $1 one way, editable under
 * Mobility → Kombi routes), replacing their placeholder "all city routes" / "one line" passes.
 */
class MoreCityRoutes extends Migration
{
    private const ROUTES = [
        'Bulawayo' => [
            ['Nkulumane', 'Town'], ['Entumbane', 'Town'], ['Pumula', 'Town'], ['Luveve', 'Town'], ['Mpopoma', 'Town'], ['Cowdray Park', 'Town'],
            ['Magwegwe', 'Town'], ['Emganwini', 'Town'], ['Nketa', 'Town'], ['Lobengula', 'Town'], ['Tshabalala', 'Town'], ['Sizinda', 'Town'],
            ['Njube', 'Town'], ['Makokoba', 'Town'],
            ['Town', 'Hillside'], ['Town', 'Suburbs'], ['Town', 'Burnside'], ['Town', 'Bradfield'], ['Town', 'North End'],
        ],
        'Mutare' => [
            ['Sakubva', 'Town'], ['Dangamvura', 'Town'], ['Chikanga', 'Town'], ['Hobhouse', 'Town'], ['Fern Valley', 'Town'],
            ['Town', 'Yeovil'], ['Town', 'Murambi'], ['Town', 'Morningside'],
        ],
        'Gweru' => [
            ['Mkoba', 'Town'], ['Senga', 'Town'], ['Mambo', 'Town'], ['Ascot', 'Town'], ['Nehosho', 'Town'], ['Mtapa', 'Town'], ['Woodlands', 'Town'],
        ],
        'Victoria Falls' => [
            ['Chinotimba', 'Town'], ['Mkhosana', 'Town'],
        ],
    ];

    public function up()
    {
        if (!$this->db->tableExists('mobility_city_routes')) return;
        $now = date('Y-m-d H:i:s');
        foreach (self::ROUTES as $city => $routes) {
            $loc = $this->db->table('locations')->select('id')->like('name', $city, 'after')->get()->getRow();
            if (!$loc) continue;
            if (!$this->db->table('mobility_city_routes')->where('location_id', $loc->id)->countAllResults()) {
                foreach ($routes as $i => [$a, $b]) {
                    $this->db->table('mobility_city_routes')->insert(['location_id' => $loc->id, 'from_place' => $a, 'to_place' => $b, 'fare' => 1, 'sort' => $i, 'created_at' => $now, 'updated_at' => $now]);
                }
            }
            // Placeholder bus passes (no operator): route passes replace them. Transfers and day passes stay.
            $this->db->table('mobility_passes')->where('location_id', $loc->id)->whereIn('period', ['Weekly', 'Monthly'])->whereIn('scope', ['All city routes', 'One line'])
                ->where('operator_id', null)->where('deleted_at', null)->update(['deleted_at' => $now]);
        }
    }

    public function down()
    {
    }
}
