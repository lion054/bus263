<?php

namespace Modules\Mobility\Database\Seeds;

use CodeIgniter\Database\Seeder;

/**
 * Starter data. Rates, timetables and pass prices are placeholders for the sales team to
 * confirm and edit in Admin → Mobility. Safe to re-run: skips tables that already have rows.
 */
class MobilitySeeder extends Seeder
{
    public function run()
    {
        $now = date('Y-m-d H:i:s');
        $loc = [];
        foreach ($this->db->table('locations')->get()->getResult() as $l) {
            $loc[strtolower(explode(',', $l->name)[0])] = (int) $l->id;
        }
        $id = fn ($name) => $loc[strtolower($name)] ?? null;

        // IATA codes for cities with airports
        $iata = [
            'Harare' => 'HRE', 'Bulawayo' => 'BUQ', 'Victoria Falls' => 'VFA', 'Kariba' => 'KAB', 'Hwange' => 'HWN',
            'Masvingo' => 'MVZ', 'Johannesburg' => 'JNB', 'Pretoria' => 'JNB', 'Cape Town' => 'CPT', 'Durban' => 'DUR',
            'Polokwane' => 'PTG', 'Gaborone' => 'GBE', 'Francistown' => 'FRW', 'Kasane' => 'BBK', 'Lusaka' => 'LUN',
            'Livingstone' => 'LVI', 'Ndola' => 'NLA', 'Maputo' => 'MPM', 'Beira' => 'BEW', 'Tete' => 'TET',
            'Lilongwe' => 'LLW', 'Blantyre' => 'BLZ', 'Windhoek' => 'WDH', 'Dar es Salaam' => 'DAR', 'Lubumbashi' => 'FBM',
        ];
        foreach ($iata as $city => $code) {
            if ($id($city)) $this->db->table('locations')->where('id', $id($city))->update(['iata' => $code]);
        }

        $hubs = implode(',', array_filter([$id('Harare'), $id('Bulawayo'), $id('Victoria Falls'), $id('Johannesburg')]));
        if (!$this->db->table('mobility_cars')->countAllResults()) {
            $cars = [
                ['Toyota Vitz or similar', 'Economy', 5, 2, 'Automatic', 45, 35, 0, 60, 150, 'Air conditioning,Bluetooth'],
                ['Toyota Corolla or similar', 'Sedan', 5, 3, 'Automatic', 60, 35, 0, 70, 200, 'Air conditioning,Bluetooth,Cruise control'],
                ['Toyota Fortuner or similar', 'SUV 4x4', 7, 4, 'Automatic', 120, 40, 0, 100, 400, '4x4,Air conditioning,Bluetooth'],
                ['Toyota Hilux double cab or similar', 'Pickup 4x4', 5, 4, 'Manual', 110, 40, 0, 100, 400, '4x4,Air conditioning,Load bed'],
                ['Toyota Quantum or similar', 'Minibus · 14 seats', 14, 10, 'Manual', 150, 45, 1, 120, 300, 'Air conditioning,Chauffeur included'],
                ['Mercedes-Benz E-Class or similar', 'Executive', 4, 3, 'Automatic', 180, 50, 0, 150, 600, 'Leather,Air conditioning,Wi-Fi'],
            ];
            foreach ($cars as $i => [$name, $cat, $seats, $bags, $tx, $rate, $ch, $req, $oneway, $dep, $feat]) {
                $this->db->table('mobility_cars')->insert([
                    'name' => $name, 'category' => $cat, 'seats' => $seats, 'bags' => $bags, 'transmission' => $tx,
                    'daily_rate' => $rate, 'chauffeur_daily_rate' => $ch, 'chauffeur_required' => $req, 'one_way_fee' => $oneway,
                    'deposit' => $dep, 'locations' => $hubs, 'features' => $feat, 'status' => 1, 'sort' => $i, 'created_at' => $now,
                ]);
            }
        }

        if (!$this->db->table('mobility_trains')->countAllResults()) {
            $trains = [
                ['NRZ', 'Harare – Bulawayo night train', 'Harare', 'Bulawayo', '20:00', '07:00', 1, '1,3,5,7', ['Economy' => 8, 'Sleeper' => 15]],
                ['NRZ', 'Bulawayo – Harare night train', 'Bulawayo', 'Harare', '20:00', '07:00', 1, '2,4,6,7', ['Economy' => 8, 'Sleeper' => 15]],
                ['NRZ', 'Bulawayo – Victoria Falls night train', 'Bulawayo', 'Victoria Falls', '19:30', '09:00', 1, '1,2,3,4,5,6,7', ['Economy' => 10, 'Sleeper' => 15]],
                ['NRZ', 'Victoria Falls – Bulawayo night train', 'Victoria Falls', 'Bulawayo', '19:00', '08:30', 1, '1,2,3,4,5,6,7', ['Economy' => 10, 'Sleeper' => 15]],
                ['NRZ', 'Harare – Mutare night train', 'Harare', 'Mutare', '21:30', '06:00', 1, '1,3,5', ['Economy' => 6, 'Sleeper' => 12]],
                ['NRZ', 'Mutare – Harare night train', 'Mutare', 'Harare', '21:00', '05:30', 1, '2,4,6', ['Economy' => 6, 'Sleeper' => 12]],
            ];
            foreach ($trains as [$op, $name, $from, $to, $dep, $arr, $off, $days, $fares]) {
                if (!$id($from) || !$id($to)) continue;
                $this->db->table('mobility_trains')->insert([
                    'operator' => $op, 'service_name' => $name, 'from_location_id' => $id($from), 'to_location_id' => $id($to),
                    'departs' => $dep, 'arrives' => $arr, 'arrive_day_offset' => $off, 'days' => $days, 'fares' => json_encode($fares),
                    'notes' => 'Timetable to be confirmed with the operator', 'status' => 1, 'created_at' => $now,
                ]);
            }
        }

        if (!$this->db->table('mobility_passes')->countAllResults()) {
            $passes = [
                ['Harare', 'Harare monthly · all city routes', 'Monthly', 'All city routes', 60],
                ['Harare', 'Harare monthly · one line', 'Monthly', 'One line', 40],
                ['Harare', 'Harare weekly · all city routes', 'Weekly', 'All city routes', 18],
                ['Bulawayo', 'Bulawayo monthly · all city routes', 'Monthly', 'All city routes', 50],
                ['Bulawayo', 'Bulawayo monthly · one line', 'Monthly', 'One line', 35],
                ['Bulawayo', 'Bulawayo weekly · all city routes', 'Weekly', 'All city routes', 15],
                ['Mutare', 'Mutare monthly · all city routes', 'Monthly', 'All city routes', 40],
                ['Gweru', 'Gweru monthly · all city routes', 'Monthly', 'All city routes', 40],
            ];
            foreach ($passes as [$city, $name, $period, $scope, $price]) {
                if (!$id($city)) continue;
                $this->db->table('mobility_passes')->insert([
                    'location_id' => $id($city), 'name' => $name, 'period' => $period, 'scope' => $scope, 'price' => $price,
                    'rides' => 'Unlimited', 'description' => 'Valid on partner commuter buses. Show your digital pass when boarding.',
                    'status' => 1, 'created_at' => $now,
                ]);
            }
        }

        if (!$this->db->table('mobility_partners')->countAllResults()) {
            $this->db->table('mobility_partners')->insert([
                'kind' => 'flights', 'name' => 'Kayak',
                'url_template' => 'https://www.kayak.com/flights/{from}-{to}/{depart}{/return}/{adults}adults?sort=bestflight_a',
                'affiliate_id' => '', 'is_default' => 1, 'status' => 1, 'created_at' => $now,
            ]);
        }
    }
}
