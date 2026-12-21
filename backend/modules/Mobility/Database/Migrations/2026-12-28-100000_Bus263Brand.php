<?php

namespace Modules\Mobility\Database\Migrations;

use CodeIgniter\Database\Migration;

/** Brand is "Bus263" everywhere: site title, copyright, logo text and the email sender name. Only rows still on the old "Bus" values change. */
class Bus263Brand extends Migration
{
    public function up()
    {
        $this->db->query("UPDATE websettings SET apptitle = 'Bus263' WHERE apptitle = 'Bus'");
        $this->db->query("UPDATE websettings SET logotext = 'Bus263' WHERE logotext = 'Bus'");
        $this->db->query("UPDATE websettings SET copyright = 'Bus263 - All Rights Reserved' WHERE copyright IN ('Bus', 'Bus - All Rights Reserved')");
        if ($this->db->tableExists('app_settings')) $this->db->query("UPDATE app_settings SET v = 'Bus263' WHERE k = 'mail_from_name' AND v = 'Bus'");
    }

    public function down()
    {
        $this->db->query("UPDATE websettings SET apptitle = 'Bus' WHERE apptitle = 'Bus263'");
        $this->db->query("UPDATE websettings SET logotext = 'Bus' WHERE logotext = 'Bus263'");
        $this->db->query("UPDATE websettings SET copyright = 'Bus - All Rights Reserved' WHERE copyright = 'Bus263 - All Rights Reserved'");
        if ($this->db->tableExists('app_settings')) $this->db->query("UPDATE app_settings SET v = 'Bus' WHERE k = 'mail_from_name' AND v = 'Bus263'");
    }
}
