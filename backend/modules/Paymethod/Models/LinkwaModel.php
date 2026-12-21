<?php

namespace Modules\Paymethod\Models;

use CodeIgniter\Model;

class LinkwaModel extends Model
{
    protected $table          = 'linkwas';
    protected $primaryKey     = 'id';
    protected $returnType     = 'object';
    protected $useSoftDeletes = false;
    protected $allowedFields  = ['environment', 'sandbox_key', 'live_key', 'webhook_secret'];
    protected $useTimestamps  = true;
}
