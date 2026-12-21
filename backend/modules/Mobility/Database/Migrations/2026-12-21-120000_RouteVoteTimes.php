<?php

namespace Modules\Mobility\Database\Migrations;

use CodeIgniter\Database\Migration;

/** Each person backing a route keeps their own pick-up and home times. */
class RouteVoteTimes extends Migration
{
    public function up()
    {
        $cols = [
            'depart_time' => ['type' => 'VARCHAR', 'constraint' => 5, 'null' => true, 'after' => 'pickup_area'],
            'return_time' => ['type' => 'VARCHAR', 'constraint' => 5, 'null' => true, 'after' => 'depart_time'],
        ];
        foreach ($cols as $name => $def) {
            if (!$this->db->fieldExists($name, 'route_votes')) $this->forge->addColumn('route_votes', [$name => $def]);
        }
    }

    public function down()
    {
        foreach (['depart_time', 'return_time'] as $c) {
            if ($this->db->fieldExists($c, 'route_votes')) $this->forge->dropColumn('route_votes', $c);
        }
    }
}
