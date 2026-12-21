<?php

namespace Modules\Business\Database\Migrations;

use CodeIgniter\Database\Migration;

/**
 * Pricing switch: no commission taken from operators. Passengers pay a fixed booking fee
 * per seat at checkout (set by the operator's plan); car hire and passes carry a fixed
 * markup. Operators receive their full fare.
 */
class BookingFees extends Migration
{
    public function up()
    {
        if (!$this->db->fieldExists('booking_fee', 'saas_plans')) $this->forge->addColumn('saas_plans', ['booking_fee' => ['type' => 'DECIMAL', 'constraint' => '6,2', 'default' => 1, 'after' => 'commission_pct']]);
        if (!$this->db->fieldExists('booking_fee', 'tickets')) $this->forge->addColumn('tickets', ['booking_fee' => ['type' => 'DECIMAL', 'constraint' => '10,2', 'null' => true]]);
        $this->db->query("UPDATE saas_plans SET commission_pct = 0, booking_fee = 1.00, monthly_fee = 0 WHERE code = 'starter'");
        $this->db->query("UPDATE saas_plans SET commission_pct = 0, booking_fee = 0.80, monthly_fee = 49 WHERE code = 'growth'");
        $this->db->query("UPDATE saas_plans SET commission_pct = 0, booking_fee = 0.50, monthly_fee = 99 WHERE code = 'fleet'");
        foreach (['car_markup_day' => '2', 'pass_markup_person' => '1'] as $k => $v) {
            $this->db->query('INSERT IGNORE INTO app_settings (k, v) VALUES (?, ?)', [$k, $v]);
        }
    }

    public function down()
    {
        $this->forge->dropColumn('saas_plans', 'booking_fee');
        $this->forge->dropColumn('tickets', 'booking_fee');
    }
}
