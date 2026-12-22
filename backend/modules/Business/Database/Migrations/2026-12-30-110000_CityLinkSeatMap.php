<?php

namespace Modules\Business\Database\Migrations;

use CodeIgniter\Database\Migration;

/**
 * CityLink's coach as its own booking system (citylinkcoaches.co.zw/soa/book) draws it: 64 seats,
 * 2+2, numbered right to left: 3 4 · 2 1, 7 8 · 6 5 … 63 64 · 62 61. Driver front right.
 * Its seat map marks every seat as booked online, so there is no live availability to read.
 */
class CityLinkSeatMap extends Migration
{
    public function up()
    {
        $now = date('Y-m-d H:i:s');
        $name = 'CityLink 2+2 · 64 seats';
        $grid = [];
        for ($r = 0; $r < 16; $r++) $grid[] = [4 * $r + 3, 4 * $r + 4, null, 4 * $r + 2, 4 * $r + 1];
        $seats = [];
        foreach ($grid as $row) foreach ($row as $s) if ($s !== null) $seats[] = (string) $s;

        $layout = $this->db->table('layouts')->where('layout_number', $name)->where('deleted_at', null)->get()->getRow();
        if ($layout) {
            $layoutId = (int) $layout->id;
        } else {
            $this->db->table('layouts')->insert(['layout_number' => $name, 'car_type' => 'Coach', 'total_seat' => 64, 'total_row' => 17, 'total_column' => 5, 'status' => 1, 'created_by' => 1, 'updated_by' => 1, 'created_at' => $now, 'updated_at' => $now]);
            $layoutId = (int) $this->db->insertID();
            $base = ['layout_id' => $layoutId, 'created_by' => 1, 'updated_by' => 1, 'created_at' => $now, 'updated_at' => $now];
            $this->db->table('layout_details')->insert($base + ['row_no' => 1, 'column1' => 3, 'column2' => 3, 'column3' => 3, 'column4' => 3, 'column5' => 1, 'seat_no1' => '', 'seat_no2' => '', 'seat_no3' => '', 'seat_no4' => '', 'seat_no5' => '']);
            foreach ($grid as $i => $row) {
                $d = $base + ['row_no' => $i + 2];
                for ($c = 1; $c <= 5; $c++) {
                    $s = $row[$c - 1];
                    $d["column$c"] = $s === null ? 3 : 2;
                    $d["seat_no$c"] = $s === null ? '' : (string) $s;
                }
                $this->db->table('layout_details')->insert($d);
            }
        }
        $fleetIds = array_column($this->db->query(
            "SELECT DISTINCT t.fleet_id FROM trips t JOIN coach_companies c ON c.id = t.company_id WHERE c.name LIKE 'City%Link%' AND t.deleted_at IS NULL"
        )->getResultArray(), 'fleet_id');
        if ($fleetIds) {
            $this->db->table('fleets')->whereIn('id', $fleetIds)->update(['type' => 'CityLink coach · 64 seats', 'layout' => $layoutId, 'total_seat' => 64, 'last_seat' => 0, 'seat_number' => implode(',', $seats), 'updated_at' => $now]);
        }
    }

    public function down()
    {
    }
}
