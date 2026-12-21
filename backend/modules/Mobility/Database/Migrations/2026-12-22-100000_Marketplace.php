<?php

namespace Modules\Mobility\Database\Migrations;

use CodeIgniter\Database\Migration;

/**
 * End-to-end selling: every car, train and pass booking is paid online (LinkWa) and
 * confirmed by the payment; partners (car hire companies, commute and city-pass
 * operators) list their own stock, see their sales and get paid out minus commission.
 * Customers, partners and admin are told by email (Mailtrap) and WhatsApp (Cloud API).
 */
class Marketplace extends Migration
{
    public function up()
    {
        $this->forge->addColumn('mobility_requests', [
            'payment_status' => ['type' => 'VARCHAR', 'constraint' => 12, 'default' => 'unpaid', 'after' => 'status'],
            'paid_amount'    => ['type' => 'DECIMAL', 'constraint' => '10,2', 'null' => true, 'after' => 'quote'],
            'paid_at'        => ['type' => 'DATETIME', 'null' => true, 'after' => 'paid_amount'],
            'payment_ref'    => ['type' => 'VARCHAR', 'constraint' => 80, 'null' => true, 'after' => 'paid_at'],
            'hold_until'     => ['type' => 'DATETIME', 'null' => true, 'after' => 'payment_ref'],
            'provider_id'    => ['type' => 'INT', 'unsigned' => true, 'null' => true, 'after' => 'hold_until'],
            'commission'     => ['type' => 'DECIMAL', 'constraint' => '10,2', 'null' => true, 'after' => 'provider_id'],
            'provider_share' => ['type' => 'DECIMAL', 'constraint' => '10,2', 'null' => true, 'after' => 'commission'],
            'payout_id'      => ['type' => 'INT', 'unsigned' => true, 'null' => true, 'after' => 'provider_share'],
            'cancel_reason'  => ['type' => 'VARCHAR', 'constraint' => 255, 'null' => true, 'after' => 'payout_id'],
        ]);
        $this->db->query('ALTER TABLE mobility_requests ADD INDEX idx_mr_provider (provider_id, payment_status)');

        $this->forge->addColumn('mobility_cars', [
            'operator_id' => ['type' => 'INT', 'unsigned' => true, 'null' => true, 'after' => 'id'],
            'units'       => ['type' => 'TINYINT', 'unsigned' => true, 'default' => 1, 'after' => 'seats'],
        ]);
        // Cars listed by admin before partners existed: assume a small fleet, so they stay bookable.
        $this->db->query('UPDATE mobility_cars SET units = 3 WHERE operator_id IS NULL');

        $this->forge->addColumn('pass_operators', [
            'payout_method'  => ['type' => 'VARCHAR', 'constraint' => 20, 'null' => true, 'after' => 'services'],
            'payout_account' => ['type' => 'VARCHAR', 'constraint' => 120, 'null' => true, 'after' => 'payout_method'],
        ]);
        $this->db->query('ALTER TABLE pass_operators MODIFY licence_number VARCHAR(40) NULL');

        $this->forge->addField([
            'id'          => ['type' => 'INT', 'unsigned' => true, 'auto_increment' => true],
            'operator_id' => ['type' => 'INT', 'unsigned' => true],
            'amount'      => ['type' => 'DECIMAL', 'constraint' => '10,2'],
            'method'      => ['type' => 'VARCHAR', 'constraint' => 20],
            'reference'   => ['type' => 'VARCHAR', 'constraint' => 80, 'null' => true],
            'note'        => ['type' => 'VARCHAR', 'constraint' => 255, 'null' => true],
            'created_at'  => ['type' => 'DATETIME', 'null' => true],
        ]);
        $this->forge->addKey('id', true);
        $this->forge->addKey('operator_id');
        $this->forge->createTable('partner_payouts', true);

        $this->forge->addField([
            'id'         => ['type' => 'INT', 'unsigned' => true, 'auto_increment' => true],
            'channel'    => ['type' => 'VARCHAR', 'constraint' => 10],
            'recipient'  => ['type' => 'VARCHAR', 'constraint' => 120],
            'event'      => ['type' => 'VARCHAR', 'constraint' => 40],
            'ref'        => ['type' => 'VARCHAR', 'constraint' => 40, 'null' => true],
            'status'     => ['type' => 'VARCHAR', 'constraint' => 10],
            'error'      => ['type' => 'VARCHAR', 'constraint' => 255, 'null' => true],
            'created_at' => ['type' => 'DATETIME', 'null' => true],
        ]);
        $this->forge->addKey('id', true);
        $this->forge->addKey('ref');
        $this->forge->createTable('notification_log', true);

        $this->forge->addField([
            'k' => ['type' => 'VARCHAR', 'constraint' => 60],
            'v' => ['type' => 'TEXT', 'null' => true],
        ]);
        $this->forge->addKey('k', true);
        $this->forge->createTable('app_settings', true);
        $this->db->table('app_settings')->insertBatch([
            ['k' => 'commission_pct', 'v' => '10'],
            ['k' => 'hold_minutes', 'v' => '30'],
            ['k' => 'mail_from_email', 'v' => 'bookings@bus.co.zw'],
            ['k' => 'mail_from_name', 'v' => 'Bus263'],
            ['k' => 'wa_lang', 'v' => 'en'],
        ]);
    }

    public function down()
    {
        $this->forge->dropTable('app_settings', true);
        $this->forge->dropTable('notification_log', true);
        $this->forge->dropTable('partner_payouts', true);
        $this->forge->dropColumn('pass_operators', ['payout_method', 'payout_account']);
        $this->forge->dropColumn('mobility_cars', ['operator_id', 'units']);
        $this->db->query('ALTER TABLE mobility_requests DROP INDEX idx_mr_provider');
        $this->forge->dropColumn('mobility_requests', ['payment_status', 'paid_amount', 'paid_at', 'payment_ref', 'hold_until', 'provider_id', 'commission', 'provider_share', 'payout_id', 'cancel_reason']);
    }
}
