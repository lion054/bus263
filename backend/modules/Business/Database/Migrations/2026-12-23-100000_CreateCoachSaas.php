<?php

namespace Modules\Business\Database\Migrations;

use CodeIgniter\Database\Migration;

/**
 * Bus263 for Business: coach companies run their own routes, departures, fleet, staff,
 * counter sales and boarding on Bus263, and pay by plan (monthly fee + commission on
 * online tickets). Money runs through a per-company ledger.
 */
class CreateCoachSaas extends Migration
{
    public function up()
    {
        $this->forge->addField([
            'id'            => ['type' => 'INT', 'unsigned' => true, 'auto_increment' => true],
            'code'          => ['type' => 'VARCHAR', 'constraint' => 20],
            'name'          => ['type' => 'VARCHAR', 'constraint' => 60],
            'tagline'       => ['type' => 'VARCHAR', 'constraint' => 160, 'null' => true],
            'monthly_fee'   => ['type' => 'DECIMAL', 'constraint' => '10,2', 'default' => 0],
            'commission_pct'=> ['type' => 'DECIMAL', 'constraint' => '5,2', 'default' => 8],
            'staff_limit'   => ['type' => 'SMALLINT', 'unsigned' => true, 'default' => 2],
            'payout_days'   => ['type' => 'VARCHAR', 'constraint' => 40, 'default' => 'Mon'],
            'branding'      => ['type' => 'TINYINT', 'constraint' => 1, 'default' => 0],
            'priority'      => ['type' => 'TINYINT', 'constraint' => 1, 'default' => 0],
            'sort'          => ['type' => 'SMALLINT', 'default' => 0],
            'status'        => ['type' => 'TINYINT', 'constraint' => 1, 'default' => 1],
        ]);
        $this->forge->addKey('id', true);
        $this->forge->addUniqueKey('code');
        $this->forge->createTable('saas_plans', true);
        $this->db->table('saas_plans')->insertBatch([
            ['code' => 'starter', 'name' => 'Starter', 'tagline' => 'Sell online with no monthly fee', 'monthly_fee' => 0, 'commission_pct' => 8, 'staff_limit' => 3, 'payout_days' => 'Mon', 'branding' => 0, 'priority' => 0, 'sort' => 1],
            ['code' => 'growth', 'name' => 'Growth', 'tagline' => 'For operators selling every day', 'monthly_fee' => 49, 'commission_pct' => 5, 'staff_limit' => 15, 'payout_days' => 'Mon,Thu', 'branding' => 1, 'priority' => 0, 'sort' => 2],
            ['code' => 'fleet', 'name' => 'Fleet', 'tagline' => 'For large fleets and busy routes', 'monthly_fee' => 149, 'commission_pct' => 3, 'staff_limit' => 999, 'payout_days' => 'Mon,Tue,Wed,Thu,Fri', 'branding' => 1, 'priority' => 1, 'sort' => 3],
        ]);

        $this->forge->addField([
            'id'             => ['type' => 'INT', 'unsigned' => true, 'auto_increment' => true],
            'name'           => ['type' => 'VARCHAR', 'constraint' => 120],
            'slug'           => ['type' => 'VARCHAR', 'constraint' => 80],
            'brand_id'       => ['type' => 'INT', 'unsigned' => true, 'null' => true],
            'logo'           => ['type' => 'VARCHAR', 'constraint' => 255, 'null' => true],
            'color'          => ['type' => 'VARCHAR', 'constraint' => 9, 'null' => true],
            'about'          => ['type' => 'TEXT', 'null' => true],
            'phone'          => ['type' => 'VARCHAR', 'constraint' => 24, 'null' => true],
            'email'          => ['type' => 'VARCHAR', 'constraint' => 120, 'null' => true],
            'city_id'        => ['type' => 'INT', 'unsigned' => true, 'null' => true],
            'permit_number'  => ['type' => 'VARCHAR', 'constraint' => 60, 'null' => true],
            'reg_number'     => ['type' => 'VARCHAR', 'constraint' => 60, 'null' => true],
            'plan'           => ['type' => 'VARCHAR', 'constraint' => 20, 'default' => 'starter'],
            'trial_ends'     => ['type' => 'DATE', 'null' => true],
            'status'         => ['type' => 'VARCHAR', 'constraint' => 12, 'default' => 'pending'],
            'payout_method'  => ['type' => 'VARCHAR', 'constraint' => 20, 'null' => true],
            'payout_account' => ['type' => 'VARCHAR', 'constraint' => 160, 'null' => true],
            'claim_token'    => ['type' => 'CHAR', 'constraint' => 64, 'null' => true],
            'admin_note'     => ['type' => 'TEXT', 'null' => true],
            'approved_at'    => ['type' => 'DATETIME', 'null' => true],
            'created_at'     => ['type' => 'DATETIME', 'null' => true],
            'updated_at'     => ['type' => 'DATETIME', 'null' => true],
            'deleted_at'     => ['type' => 'DATETIME', 'null' => true],
        ]);
        $this->forge->addKey('id', true);
        $this->forge->addUniqueKey('slug');
        $this->forge->createTable('coach_companies', true);

        $this->forge->addField([
            'id'            => ['type' => 'INT', 'unsigned' => true, 'auto_increment' => true],
            'company_id'    => ['type' => 'INT', 'unsigned' => true],
            'name'          => ['type' => 'VARCHAR', 'constraint' => 80],
            'phone'         => ['type' => 'VARCHAR', 'constraint' => 24],
            'email'         => ['type' => 'VARCHAR', 'constraint' => 120, 'null' => true],
            'password_hash' => ['type' => 'VARCHAR', 'constraint' => 255, 'null' => true],
            'role'          => ['type' => 'VARCHAR', 'constraint' => 12, 'default' => 'clerk'],
            'status'        => ['type' => 'VARCHAR', 'constraint' => 10, 'default' => 'active'],
            'invite_token'  => ['type' => 'CHAR', 'constraint' => 64, 'null' => true],
            'last_login'    => ['type' => 'DATETIME', 'null' => true],
            'created_at'    => ['type' => 'DATETIME', 'null' => true],
            'updated_at'    => ['type' => 'DATETIME', 'null' => true],
        ]);
        $this->forge->addKey('id', true);
        $this->forge->addUniqueKey('phone');
        $this->forge->addKey('company_id');
        $this->forge->createTable('coach_users', true);

        $this->forge->addField([
            'id'         => ['type' => 'INT', 'unsigned' => true, 'auto_increment' => true],
            'user_id'    => ['type' => 'INT', 'unsigned' => true],
            'token_hash' => ['type' => 'CHAR', 'constraint' => 64],
            'expires_at' => ['type' => 'DATETIME'],
            'created_at' => ['type' => 'DATETIME', 'null' => true],
        ]);
        $this->forge->addKey('id', true);
        $this->forge->addUniqueKey('token_hash');
        $this->forge->createTable('coach_tokens', true);

        // Money: one signed row per event; balance = SUM(amount). available_on = when it can be paid out.
        $this->forge->addField([
            'id'           => ['type' => 'INT', 'unsigned' => true, 'auto_increment' => true],
            'company_id'   => ['type' => 'INT', 'unsigned' => true],
            'type'         => ['type' => 'VARCHAR', 'constraint' => 12], // sale | fee | payout | refund | topup | adjust
            'amount'       => ['type' => 'DECIMAL', 'constraint' => '12,2'],
            'gross'        => ['type' => 'DECIMAL', 'constraint' => '12,2', 'null' => true],
            'commission'   => ['type' => 'DECIMAL', 'constraint' => '12,2', 'null' => true],
            'ref'          => ['type' => 'VARCHAR', 'constraint' => 40, 'null' => true],
            'period'       => ['type' => 'VARCHAR', 'constraint' => 7, 'null' => true],
            'note'         => ['type' => 'VARCHAR', 'constraint' => 255, 'null' => true],
            'available_on' => ['type' => 'DATE'],
            'created_at'   => ['type' => 'DATETIME', 'null' => true],
        ]);
        $this->forge->addKey('id', true);
        $this->forge->addKey(['company_id', 'available_on']);
        $this->forge->addUniqueKey(['company_id', 'type', 'ref']);
        $this->forge->createTable('coach_ledger', true);

        $this->forge->addColumn('trips', ['company_id' => ['type' => 'INT', 'unsigned' => true, 'null' => true, 'after' => 'id']]);
        $this->forge->addColumn('vehicles', ['company_id' => ['type' => 'INT', 'unsigned' => true, 'null' => true, 'after' => 'id']]);
        $this->forge->addColumn('tickets', [
            'channel'    => ['type' => 'VARCHAR', 'constraint' => 10, 'default' => 'online', 'after' => 'payment_status'],
            'sold_by'    => ['type' => 'INT', 'unsigned' => true, 'null' => true, 'after' => 'channel'],
            'boarded_at' => ['type' => 'DATETIME', 'null' => true, 'after' => 'sold_by'],
            'passenger_name'  => ['type' => 'VARCHAR', 'constraint' => 120, 'null' => true, 'after' => 'boarded_at'],
            'passenger_phone' => ['type' => 'VARCHAR', 'constraint' => 24, 'null' => true, 'after' => 'passenger_name'],
        ]);

        // Every operator already selling on Bus263 becomes a company (active, Starter, waiting to be claimed).
        $now = date('Y-m-d H:i:s');
        $names = $this->db->query("SELECT DISTINCT company_name n FROM trips WHERE company_name IS NOT NULL AND company_name <> ''
            UNION SELECT DISTINCT company FROM vehicles WHERE company IS NOT NULL AND company <> ''")->getResult();
        foreach ($names as $r) {
            $name = trim($r->n);
            $brand = $this->db->query('SELECT id, logo FROM bus_operators WHERE name = ? AND deleted_at IS NULL', [$name])->getRow();
            $slug = trim(preg_replace('/[^a-z0-9]+/', '-', strtolower($name)), '-');
            $this->db->table('coach_companies')->insert([
                'name' => $name, 'slug' => $slug, 'brand_id' => $brand->id ?? null, 'logo' => $brand->logo ?? null,
                'plan' => 'starter', 'status' => 'active', 'approved_at' => $now, 'claim_token' => bin2hex(random_bytes(32)),
                'created_at' => $now, 'updated_at' => $now,
            ]);
            $id = $this->db->insertID();
            $this->db->query('UPDATE trips SET company_id = ? WHERE company_name = ?', [$id, $name]);
            $this->db->query('UPDATE vehicles SET company_id = ? WHERE company = ?', [$id, $name]);
        }
    }

    public function down()
    {
        $this->forge->dropColumn('tickets', ['channel', 'sold_by', 'boarded_at', 'passenger_name', 'passenger_phone']);
        $this->forge->dropColumn('vehicles', ['company_id']);
        $this->forge->dropColumn('trips', ['company_id']);
        foreach (['coach_ledger', 'coach_tokens', 'coach_users', 'coach_companies', 'saas_plans'] as $t) $this->forge->dropTable($t, true);
    }
}
