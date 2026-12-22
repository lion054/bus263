<?php

namespace Modules\Mobility\Database\Migrations;

use CodeIgniter\Database\Migration;

/** Kombi fares outside Harare are 50c one way (Harare stays $1). Editable under Mobility → Kombi routes. */
class HalfFareOutsideHarare extends Migration
{
    public function up()
    {
        if (!$this->db->tableExists('mobility_city_routes')) return;
        $harare = $this->db->table('locations')->select('id')->like('name', 'Harare', 'after')->get()->getRow();
        $b = $this->db->table('mobility_city_routes')->where('fare', 1)->where('deleted_at', null);
        if ($harare) $b->where('location_id !=', $harare->id);
        $b->update(['fare' => 0.50, 'updated_at' => date('Y-m-d H:i:s')]);
    }

    public function down()
    {
    }
}
