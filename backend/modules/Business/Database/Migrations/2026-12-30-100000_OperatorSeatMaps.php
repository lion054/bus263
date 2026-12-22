<?php

namespace Modules\Business\Database\Migrations;

use CodeIgniter\Database\Migration;

/**
 * Seat maps copied from the operators' own booking systems (layout and seat numbering), so a seat
 * number on a Bus263 ticket is the seat number on the real bus.
 *  - Road Wolf (online.roadwolfzw.com): 50 seats, 2+2, numbered right to left: 3 4 · 2 1 … last row 50 49.
 *  - Extra City (extracity.co.zw): its usual 61-seater, 1 2 · 4 3 … back row 57 58 61 60 59. Extra City
 *    trips normally show the live map of the actual bus (LiveSeats); this is the fallback.
 * Right-hand drive: the driver sits front right.
 */
class OperatorSeatMaps extends Migration
{
    public function up()
    {
        $roadwolf = [];
        for ($r = 0; $r < 12; $r++) $roadwolf[] = [4 * $r + 3, 4 * $r + 4, null, 4 * $r + 2, 4 * $r + 1];
        $roadwolf[] = [null, null, null, 50, 49];

        $extracity = [];
        for ($r = 0; $r < 14; $r++) $extracity[] = [4 * $r + 1, 4 * $r + 2, null, 4 * $r + 4, 4 * $r + 3];
        $extracity[] = [57, 58, 61, 60, 59];

        $this->apply('Road Wolf', 'Road Wolf 2+2 · 50 seats', 'Road Wolf coach · 50 seats', $roadwolf);
        $this->apply('Extra City', 'Extra City 2+2 · 61 seats', 'Extra City coach · 61 seats', $extracity);
    }

    private function apply(string $company, string $layoutName, string $fleetName, array $grid): void
    {
        $now = date('Y-m-d H:i:s');
        $seats = [];
        foreach ($grid as $row) foreach ($row as $s) if ($s !== null) $seats[] = (string) $s;

        $layout = $this->db->table('layouts')->where('layout_number', $layoutName)->where('deleted_at', null)->get()->getRow();
        if (!$layout) {
            $this->db->table('layouts')->insert(['layout_number' => $layoutName, 'car_type' => 'Coach', 'total_seat' => count($seats), 'total_row' => count($grid) + 1, 'total_column' => 5, 'status' => 1, 'created_by' => 1, 'updated_by' => 1, 'created_at' => $now, 'updated_at' => $now]);
            $layoutId = (int) $this->db->insertID();
            $base = ['layout_id' => $layoutId, 'created_by' => 1, 'updated_by' => 1, 'created_at' => $now, 'updated_at' => $now];
            // row 1: driver front right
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
        } else {
            $layoutId = (int) $layout->id;
        }

        // the company's fleet(s), found through its trips
        $fleetIds = array_column($this->db->query(
            'SELECT DISTINCT t.fleet_id FROM trips t JOIN coach_companies c ON c.id = t.company_id WHERE c.name LIKE ? AND t.deleted_at IS NULL',
            [$company . '%']
        )->getResultArray(), 'fleet_id');
        if ($fleetIds) {
            $this->db->table('fleets')->whereIn('id', $fleetIds)->update(['type' => $fleetName, 'layout' => $layoutId, 'total_seat' => count($seats), 'last_seat' => 0, 'seat_number' => implode(',', $seats), 'updated_at' => $now]);
        }
    }

    public function down()
    {
    }
}
