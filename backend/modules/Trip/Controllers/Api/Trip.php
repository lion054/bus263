<?php

namespace Modules\Trip\Controllers\Api;



use App\Controllers\BaseController;
use Modules\Trip\Models\TripModel;
use Modules\Trip\Models\StuffassignModel;
use Modules\Trip\Models\SubtripModel;
use Modules\Trip\Models\PickdropModel;
use Modules\Location\Models\LocationModel;
use Modules\Employee\Models\EmployeeModel;
use Modules\Fleet\Models\FleetModel;
use Modules\Fleet\Models\VehicleModel;
use Modules\Schedule\Models\ScheduleModel;
use CodeIgniter\API\ResponseTrait;
use CodeIgniter\Database\RawSql;
use Modules\Rating\Models\RatingModel;
use Modules\Website\Models\WebsettingModel;

use Modules\Ticket\Models\TicketModel;

class Trip extends BaseController
{
    use ResponseTrait;

    protected $Viewpath;
    protected $tripModel;
    protected $subtripModel;
    protected $stuffassignModel;
    protected $locationModel;
    protected $employeeModel;
    protected $fleetTypeModel;
    protected $scheduleeModel;
    protected $vehicleModel;
    protected $pickdropModel;
    protected $db;
    protected $ratingModel;
    protected $ticketModel;
    protected $websettingModel;

    public function __construct()
    {
        $this->Viewpath = "Modules\Trip\Views";
        $this->tripModel = new TripModel();
        $this->subtripModel = new SubtripModel();
        $this->stuffassignModel = new StuffassignModel();
        $this->locationModel = new LocationModel();
        $this->employeeModel = new EmployeeModel();
        $this->fleetTypeModel = new FleetModel();
        $this->vehicleModel = new VehicleModel();
        $this->scheduleeModel = new ScheduleModel();
        $this->pickdropModel = new PickdropModel();
        $this->db = \Config\Database::connect();

        $this->ratingModel = new RatingModel();
        $this->ticketModel = new TicketModel();
        $this->websettingModel = new WebsettingModel();
    }

    public function test()
    {
        echo "helo";
    }

    public function getAllTrip()
    {
        // dd($this->request->getVar());
        $fleet_id         = $this->request->getVar('fleet_id');
        $pick_location_id = $this->request->getVar('pick_location_id');
        $drop_location_id = $this->request->getVar('drop_location_id');
        $journey_date     = $this->request->getVar('journeydate');

        $journeyDate = date('Y-m-d', strtotime($journey_date));
        $journeyDayOfWeek = date('N', strtotime($journey_date));
        $websetting = $this->websettingModel->first();
        $maxBookDay = date('Y-m-d', strtotime('+'.$websetting->max_days. 'day'));

        $dep_time = $this->request->getVar('dep_time');
        $ariv_time = $this->request->getVar('ariv_time');

        $first_journeydate = '';
        $subtrip_id = $this->request->getVar('subtripId');
        if($subtrip_id){
            $firstjourneydate = $this->request->getVar('first_journeydate');
            $first_journeydate = date('Y-m-d', strtotime($firstjourneydate));
        }

        if ($dep_time !='' || $dep_time != null) {
            // var_dump($this->request->getVar('dep_time'),  $this->request->getVar('ariv_time'));
            $dep_time = explode('-', $dep_time);
            $dep_start_time = $dep_time[0];
            $dep_end_time = $dep_time[1];
            $dep_start_time_f = date('h:i A', strtotime($dep_start_time));
            $dep_end_time_f = date('h:i A', strtotime($dep_end_time));
        }

        if ($ariv_time != '' || $ariv_time != null) {
            $ariv_time = explode('-', $ariv_time);
            $ariv_start_time = $ariv_time[0];
            $ariv_end_time = $ariv_time[1];
            $ariv_start_time_f = date('h:i A', strtotime($ariv_start_time));
            $ariv_end_time_f = date('h:i A', strtotime($ariv_end_time));
        }
        //explode dep_time and ariv_time

        if (empty($pick_location_id)) {
            $data = [
                'message' => "Please pick a location",
                'status' => "failed",
                'response' => 204,
            ];
            return $this->response->setJSON($data);
        }

        if (empty($drop_location_id)) {
            $data = [
                'message' => "Please pick a droping point",
                'status' => "failed",
                'response' => 204,
            ];
            return $this->response->setJSON($data);
        }

        if (empty($journey_date)) {
            $data = [
                'message' => "Please select your journey date",
                'status' => "failed",
                'response' => 204,
            ];
            return $this->response->setJSON($data);
        }

        if (strtotime(date('Y-m-d')) > strtotime($journey_date)) {
            $data = [
                'message' => "No Past Data allow",
                'status' => "failed",
                'response' => 204,
            ];

            return $this->response->setJSON($data);
        }

        if (strtotime($journey_date) > strtotime($maxBookDay)) {
            $data = [
                'message' => "No advance booking for this day",
                'status' => "failed",
                'response' => 204,
            ];
            return $this->response->setJSON($data);
        }

        if(!empty($subtrip_id) && is_numeric($subtrip_id) && $first_journeydate == $journeyDate){
            $singelTrip = $this->subtripModel->select('schedules.start_time, schedules.end_time, subtrips.trip_id, subtrips.drop_location_id,
                                                        trips.pick_location_id AS trip_pick, trips.drop_location_id AS trip_drop, trips.journey_hour')
                ->join('trips', 'trips.id = subtrips.trip_id')
                ->join('schedules', 'schedules.id = trips.schedule_id')
                ->where('subtrips.id', $subtrip_id)
                ->first();

            $fDate = $first_journeydate;
            $fTime = $singelTrip->end_time ?? '12:00 AM';
            // the next bus can leave once the first one reaches *this* stop, not when its whole route ends
            $off = $singelTrip ? $this->offsetAt($singelTrip, $singelTrip->drop_location_id) : null;
            if ($off !== null && strtotime($singelTrip->start_time)) {
                $arrive = strtotime(date('Y-m-d') . ' ' . $singelTrip->start_time) + $off * 60;
                $fTime = date('Y-m-d', $arrive) === date('Y-m-d') ? date('h:i A', $arrive) : '11:59 PM';
            }
        }else{
            $timeForTimezone = $websetting->timezone;
            $timezone = new \DateTimeZone($timeForTimezone);
            $date = new \DateTime('now', $timezone);
            $fDate = $date->format('Y-m-d');
            $fTime = $date->format('h:i A');
        }

        // bind search query
        $this->subtripModel
            ->select('trips.id as tripid, trips.*, fleets.*, schedules.*, vehicles.*, subtrips.id as subtripId, subtrips.*')

            ->join('trips', 'trips.id = subtrips.trip_id')
            ->join('fleets', 'fleets.id = trips.fleet_id')
            ->join('schedules', 'schedules.id = trips.schedule_id')
            ->join('vehicles', 'vehicles.id = trips.vehicle_id')

            ->groupStart()
                ->groupStart()
                    ->where('subtrips.pick_location_id', $pick_location_id)
                    ->where('subtrips.drop_location_id', $drop_location_id)
                ->groupEnd()

                ->orGroupStart()
                    ->whereIn('subtrips.trip_id', function ($subQuery) use ($pick_location_id, $drop_location_id) {
                        $subQuery
                            ->select('sm.trip_id')
                            ->from('subtrips sm')
                            ->where('sm.pick_location_id', $pick_location_id)
                            ->where('sm.drop_location_id', $drop_location_id)
                            ->where('sm.type', 'subtrip');
                    })
                    ->where('subtrips.type', 'main')
                ->groupEnd()
            ->groupEnd()

            ->where('subtrips.status', 1)
            ->orderBy('subtrips.id', 'DESC');

        $fleet_id && $this->subtripModel->where('trips.fleet_id', $fleet_id);
        
        if ($dep_time != '' || $dep_time != null) {
            if (strtotime($dep_start_time_f) > strtotime($dep_end_time_f)) {
                // Time range crosses midnight
                $this->subtripModel->where("
                    (STR_TO_DATE(schedules.start_time, '%h:%i %p') >= STR_TO_DATE('$dep_start_time_f', '%h:%i %p') 
                    OR STR_TO_DATE(schedules.start_time, '%h:%i %p') <= STR_TO_DATE('$dep_end_time_f', '%h:%i %p'))
                ");
            } else {
                // Time range within the same day
                $this->subtripModel->where("
                    STR_TO_DATE(schedules.start_time, '%h:%i %p') BETWEEN STR_TO_DATE('$dep_start_time_f', '%h:%i %p') 
                    AND STR_TO_DATE('$dep_end_time_f', '%h:%i %p')
                ");
            }
        }
    
        if ($ariv_time != '' || $ariv_time != null) {
            if (strtotime($ariv_start_time_f) > strtotime($ariv_end_time_f)) {
                // Time range crosses midnight
                $this->subtripModel->where("
                    (STR_TO_DATE(schedules.end_time, '%h:%i %p') >= STR_TO_DATE('$ariv_start_time_f', '%h:%i %p') 
                    OR STR_TO_DATE(schedules.end_time, '%h:%i %p') <= STR_TO_DATE('$ariv_end_time_f', '%h:%i %p'))
                ");
            } else {
                // Time range within the same day
                $this->subtripModel->where("
                    STR_TO_DATE(schedules.end_time, '%h:%i %p') BETWEEN STR_TO_DATE('$ariv_start_time_f', '%h:%i %p') 
                    AND STR_TO_DATE('$ariv_end_time_f', '%h:%i %p')
                ");
            }
        }

        (!empty($subtrip_id) && $journeyDate == $fDate) && ($this->subtripModel->where("STR_TO_DATE(schedules.start_time, '%h:%i %p') >= STR_TO_DATE('$fTime', '%h:%i %p')"));
        $allSubTrips =  $this->subtripModel->findAll();
        $data = array('trips' => [], 'in_holiday' => [], 'to_open' => [], 'inactive' => [], 'you_may_like' => []);

        foreach ($allSubTrips as $subTrip) {
            // build rating for trip
            $totalRating = $this->ratingModel
                ->select('COUNT(*) AS t_rat, SUM(rating) AS s_rat, AVG(rating) AS avg_rat')
                ->where('subtrip_id', $subTrip->subtripId)
                ->where('status', 1)
                ->first();
            if($totalRating && $totalRating->t_rat > 0) {
                $subTrip->rating = number_format($totalRating->avg_rat, 1);
            } else {
                $subTrip->rating = 0;
            }

            // build booked seats
            $bookedTickets = $this->ticketModel
                ->select(new RawSql('SUM(LENGTH(seatnumber) - LENGTH(REPLACE(seatnumber, ",", "")) + 1) s_length'))
                ->where('journeydata', $journey_date)
                ->where('cancel_status', 0);

            if ($subTrip->type == 'subtrip') {
                $mainTripId = $subTrip->trip_id;
                $subtripStoppagePointsArr = array_filter(explode(',', $subTrip->stoppage));
                $mainTraipMainSubtripId = $this->subtripModel->where('trip_id', $mainTripId)->where('type', 'main')->first();

                $this->ticketModel
                    ->groupStart()
                        ->whereIn('tickets.subtrip_id', [$subTrip->id, $mainTraipMainSubtripId->id])

                        ->orGroupStart()
                            ->where('trip_id', $subTrip->trip_id)
                            ->whereIn('pick_location_id', array_filter($subtripStoppagePointsArr, fn ($stp_id) => $stp_id != $subTrip->drop_location_id))
                        ->groupEnd()

                        ->orGroupStart()
                            ->where('trip_id', $subTrip->trip_id)
                            ->whereIn('drop_location_id', array_filter($subtripStoppagePointsArr, fn ($stp_id) => $stp_id != $subTrip->pick_location_id))
                        ->groupEnd()
                    ->groupEnd();
            } else {
                $this->ticketModel->where('trip_id', $subTrip->trip_id);
            }

            $bookedTickets = $this->ticketModel->first();

            $totalBoking = (int) $bookedTickets->s_length;
            $subTrip->totalbooking = $totalBoking;
            $subTrip->available_seat = (int) $subTrip->total_seat + (int) $subTrip->last_seat - $totalBoking;
            $subTrip->journey_date = $journey_date;

            $subTrip->stops = $this->stopList($subTrip);

            if ($subTrip->type == 'subtrip') {
                $offsets = $this->stopOffsets($subTrip->trip_id);
                if (isset($offsets[$subTrip->pick_location_id], $offsets[$subTrip->drop_location_id])) {
                    $base = strtotime($subTrip->start_time);
                    $subTrip->start_time = date('h:i A', $base + $offsets[$subTrip->pick_location_id] * 60);
                    $subTrip->end_time = date('h:i A', $base + $offsets[$subTrip->drop_location_id] * 60);
                    $subTrip->journey_hour = round(($offsets[$subTrip->drop_location_id] - $offsets[$subTrip->pick_location_id]) / 60, 1);
                }
            }

            if ($this->departsBeforeCutoff($journeyDate, $subTrip->start_time, $websetting)) {
                // booking closes N hours before the bus leaves this stop
                continue;
            }

            // seats left from the operator's own booking system (real bus), less what we sold
            $ctx = $this->liveSeats()->legContext((int) $subTrip->trip_id, (int) $subTrip->pick_location_id, (int) $subTrip->drop_location_id);
            $liveAvail = $ctx ? $this->liveSeats()->availableFor($ctx[0], $ctx[1], $ctx[2], date('Y-m-d', strtotime($journeyDate)), $ctx[3]) : null;
            if ($liveAvail) {
                $subTrip->available_seat = max(0, $liveAvail['available'] - (int) $subTrip->totalbooking);
                $subTrip->live_seats = true;
            }
            if ((int) $subTrip->available_seat < \Modules\Mobility\Libraries\AppSettings::FULLY_BOOKED_BELOW) {
                // fewer than 5 seats left counts as fully booked: search shows only departures with seats to sell
                continue;
            }

            if ($subTrip->status == 0) {
                // subtrip is inactive
                $data['inactive'][] = $subTrip;
                continue;
            }

            if (strtotime($journeyDate) < strtotime($subTrip->startdate)) {
                // subtrip yet not begin
                $data['to_open'][] = $subTrip;
                continue;
            }

            if (@in_array($journeyDayOfWeek, explode(',', $subTrip->weekend))) {
                // subtrip is on holiday
                $data['in_holiday'][] = $subTrip;
                continue;
            }

            if (($subTrip->pick_location_id != $pick_location_id) || ($subTrip->drop_location_id != $drop_location_id)) {
                // subtrip is related to selected locations
                $data['you_may_like'][] = $subTrip;
                continue;
            }

            $data['trips'][] = $subTrip;
        }
        $coach = new \Modules\Business\Libraries\Coach();
        foreach (['trips', 'you_may_like'] as $bucket) {
            foreach ($data[$bucket] ?? [] as $t) {
                $tid = (int) ($t->trip_id ?? $t->tripid ?? 0);
                $t->booking_fee = $coach->feeFor($tid);
                $t->booking_fee_pct = $coach->coverPctFor($tid); // + this % of the fare (see Coach::bookingFee)
            }
        }

        if (!count($data['trips']) && !count($data['you_may_like'])) {
            if (count($data['in_holiday'])) {
                return $this->response->setJSON([
                    'message' => "Holiday for all trips! No trip found.",
                    'status' => "failed",
                    'response' => 204,
                ]);
            }

            if (count($data['to_open'])) {
                return $this->response->setJSON([
                    'message' => "Trips yet not started! No trip found.",
                    'status' => "failed",
                    'response' => 204,
                ]);
            }

            return $this->response->setJSON([
                'message' => "No trip found for this route!",
                'status' => "failed",
                'response' => 204,
            ]);
        }

        return $this->response->setJSON([
            'status' => "success",
            'response' => 200,
            'data' => $data['trips'],
            'suggestions' => $data['you_may_like']
        ]);
    }

    /** Every stop between pick-up and drop-off, in order: [{id, name, time}]. */
    private function stopList($subTrip)
    {
        static $names = null;
        if ($names === null) {
            $names = [];
            foreach ($this->db->table('locations')->select('id,name')->get()->getResult() as $row) {
                $names[$row->id] = preg_replace('/, South Africa$/', '', $row->name);
            }
        }
        $offsets = $this->stopOffsets($subTrip->trip_id);
        $base = strtotime($subTrip->start_time);
        $out = [];
        foreach (array_filter(explode(',', (string) $subTrip->stoppage)) as $id) {
            $out[] = [
                'id'   => (int) $id,
                'name' => $names[$id] ?? '',
                'time' => isset($offsets[$id]) ? date('h:i A', $base + $offsets[$id] * 60) : null,
            ];
        }
        return $out;
    }

    private function liveSeats(): \Modules\Business\Libraries\LiveSeats
    {
        static $l = null;
        return $l ??= new \Modules\Business\Libraries\LiveSeats();
    }

    /** location_id => minutes after the trip leaves its origin (table trip_stop_times). */
    private function stopOffsets($tripId)
    {
        static $cache = [];
        if (!isset($cache[$tripId])) {
            $cache[$tripId] = [];
            if ($this->db->tableExists('trip_stop_times')) {
                foreach ($this->db->table('trip_stop_times')->where('trip_id', $tripId)->get()->getResult() as $row) {
                    $cache[$tripId][$row->location_id] = (int) $row->offset_min;
                }
            }
        }
        return $cache[$tripId];
    }

    /** Minutes from trip origin to a stop; falls back to 0 / journey_hour for the trip's own ends. */
    private function offsetAt($leg, $locationId)
    {
        $o = $this->stopOffsets($leg->trip_id);
        if (isset($o[$locationId])) return $o[$locationId];
        if ($locationId == $leg->trip_pick) return 0;
        if ($locationId == $leg->trip_drop) return (int) round((float) $leg->journey_hour * 60);
        return null;
    }

    /** Online sales close this many seconds before departure (websettings.booking_cutoff_hours, default 3h). */
    private function cutoffSeconds($websetting)
    {
        $hours = isset($websetting->booking_cutoff_hours) ? (float) $websetting->booking_cutoff_hours : 3;
        return (int) round($hours * 3600);
    }

    /** True when a bus leaving at $time on $date is inside the booking cut-off (or already gone). */
    private function departsBeforeCutoff($date, $time, $websetting)
    {
        $tz = new \DateTimeZone($websetting->timezone ?: 'Africa/Harare');
        $dep = \DateTime::createFromFormat('Y-m-d h:i A', $date . ' ' . trim($time), $tz)
            ?: new \DateTime($date . ' ' . $time, $tz);
        $now = (new \DateTime('now', $tz))->getTimestamp();
        return $dep->getTimestamp() < $now + $this->cutoffSeconds($websetting);
    }

    private function runsOn($leg, $date)
    {
        if (strtotime($date) < strtotime(substr($leg->startdate, 0, 10))) return false;
        return !in_array(date('N', strtotime($date)), array_filter(explode(',', (string) $leg->weekend)));
    }

    private function seatsLeft($leg, $date)
    {
        $row = $this->db->table('tickets')
            ->select(new RawSql('SUM(LENGTH(seatnumber) - LENGTH(REPLACE(seatnumber, ",", "")) + 1) s_length'))
            ->where('trip_id', $leg->trip_id)->where('journeydata', $date)->where('cancel_status', 0)
            ->get()->getRow();
        return (int) $leg->total_seat + (int) $leg->last_seat - (int) ($row->s_length ?? 0);
    }

    private function legCandidates(array $where)
    {
        $b = $this->db->table('subtrips s')
            ->select('s.id AS subtrip_id, s.trip_id, s.pick_location_id, s.drop_location_id, s.adult_fair, s.child_fair, s.type,
                      t.pick_location_id AS trip_pick, t.drop_location_id AS trip_drop, t.journey_hour, t.startdate, t.weekend, t.stoppage AS trip_stops,
                      t.company_name, sc.start_time, f.type AS fleet_type, f.total_seat, f.last_seat')
            ->join('trips t', 't.id = s.trip_id')
            ->join('schedules sc', 'sc.id = t.schedule_id')
            ->join('fleets f', 'f.id = t.fleet_id')
            ->where('s.status', 1)->where('t.status', 1)->where('s.deleted_at', null)->where('t.deleted_at', null);
        foreach ($where as $k => $v) is_array($v) ? $b->whereIn($k, $v) : $b->where($k, $v);
        return $b->get()->getResult();
    }

    /**
     * Two-bus itineraries A -> hub -> B when one bus doesn't do the whole trip.
     * The second bus must leave the hub between MIN and MAX layover after the first arrives.
     * POST pick_location_id, drop_location_id, journeydate (Y-n-j); optional max_layover_hours (default 32).
     */
    public function connections()
    {
        $from = (int) $this->request->getVar('pick_location_id');
        $to   = (int) $this->request->getVar('drop_location_id');
        $date = $this->request->getVar('journeydate');
        // self-transfer: operators use different stations; admin sets the minimum (default 3 hours)
        $wsRow = $this->db->table('websettings')->select('min_layover_minutes')->get()->getRow();
        $minLayover = max(30, (int) ($wsRow->min_layover_minutes ?? 180));
        $maxLayover = (int) round(60 * min(48, max(1, (float) ($this->request->getVar('max_layover_hours') ?: 32))));

        if (!$from || !$to || $from == $to || !$date || !strtotime($date)) {
            return $this->response->setJSON(['status' => 'failed', 'response' => 204, 'message' => 'Pick a start, destination and date']);
        }
        $websetting = $this->websettingModel->first();
        $tz = new \DateTimeZone($websetting->timezone ?: 'Africa/Harare');
        $now = (new \DateTime('now', $tz))->getTimestamp();
        $day = date('Y-m-d', strtotime($date));
        $lastDay = strtotime('+' . (int) $websetting->max_days . ' day');

        $first = $this->legCandidates(['s.pick_location_id' => $from]);
        // a bus that already continues to the destination is a direct trip, not a connection
        $first = array_filter($first, fn ($l) => $l->drop_location_id != $to && !in_array($to, $this->stopsAfter($l->trip_stops, $from)));
        $hubs = array_values(array_unique(array_map(fn ($l) => $l->drop_location_id, $first)));
        if (!$hubs) return $this->noConnections();
        $second = $this->legCandidates(['s.drop_location_id' => $to, 's.pick_location_id' => $hubs]);

        $names = [];
        foreach ($this->locationModel->findAll() as $l) $names[$l->id] = $l->name;
        $stamp = fn ($d, $time, $min) => (new \DateTime($d . ' ' . $time, $tz))->getTimestamp() + $min * 60;

        $best = [];
        foreach ($first as $a) {
            if (!$this->runsOn($a, $day)) continue;
            $offA = $this->offsetAt($a, $from); $offH = $this->offsetAt($a, $a->drop_location_id);
            if ($offA === null || $offH === null) continue;
            $dep1 = $stamp($day, $a->start_time, $offA);
            $arr1 = $stamp($day, $a->start_time, $offH);
            if ($dep1 < $now + $this->cutoffSeconds($websetting)) continue;

            foreach ($second as $b) {
                if ($b->pick_location_id != $a->drop_location_id || $b->trip_id == $a->trip_id) continue;
                $offB = $this->offsetAt($b, $b->pick_location_id); $offEnd = $this->offsetAt($b, $to);
                if ($offB === null || $offEnd === null) continue;
                // the second bus may have started from its origin the day before, or up to 2 days later
                for ($k = -1; $k <= 2; $k++) {
                    $tripDay = date('Y-m-d', strtotime(date('Y-m-d', $arr1) . " $k day"));
                    $dep2 = $stamp($tripDay, $b->start_time, $offB);
                    $wait = ($dep2 - $arr1) / 60;
                    if ($wait < $minLayover || $wait > $maxLayover || !$this->runsOn($b, $tripDay) || strtotime($tripDay) > $lastDay) continue;
                    $arr2 = $stamp($tripDay, $b->start_time, $offEnd);
                    $legDate1 = date('Y-n-j', strtotime($day));
                    $legDate2 = date('Y-n-j', strtotime($tripDay));
                    $seats = min($this->seatsLeft($a, $legDate1), $this->seatsLeft($b, $legDate2));
                    if ($seats < \Modules\Mobility\Libraries\AppSettings::FULLY_BOOKED_BELOW) continue; // fully booked
                    $key = $a->subtrip_id . '-' . $a->drop_location_id;
                    $item = [
                        'hub' => ['id' => (int) $a->drop_location_id, 'name' => $names[$a->drop_location_id] ?? ''],
                        'total_fare' => (float) $a->adult_fair + (float) $b->adult_fair,
                        'total_child_fare' => (float) $a->child_fair + (float) $b->child_fair,
                        'total_minutes' => (int) (($arr2 - $dep1) / 60),
                        'layover_minutes' => (int) $wait,
                        'available_seat' => $seats,
                        'legs' => [$this->legOut($a, $from, $a->drop_location_id, $legDate1, $dep1, $arr1, $names, $tz),
                                   $this->legOut($b, $b->pick_location_id, $to, $legDate2, $dep2, $arr2, $names, $tz)],
                    ];
                    if (!isset($best[$key]) || $item['total_minutes'] < $best[$key]['total_minutes']) $best[$key] = $item;
                    break; // earliest valid connection for this pair of buses
                }
            }
        }
        if (!$best) return $this->noConnections();
        $best = array_values($best);
        usort($best, fn ($x, $y) => [$x['total_minutes'], $x['total_fare']] <=> [$y['total_minutes'], $y['total_fare']]);
        return $this->response->setJSON([
            'status' => 'success', 'response' => 200,
            'max_layover_hours' => $maxLayover / 60,
            'data' => array_slice($best, 0, 6),
        ]);
    }

    /**
     * Partial coverage for a trip no bus (or pair of buses) completes: where buses can take you
     * from the start (up to two buses) and which towns have a bus into the destination. The
     * frontend has the city coordinates, so it picks the pair with the shortest gap and draws it.
     * POST pick_location_id, drop_location_id.
     */
    public function coverage()
    {
        $from = (int) $this->request->getVar('pick_location_id');
        $to   = (int) $this->request->getVar('drop_location_id');
        if (!$from || !$to || $from == $to) {
            return $this->response->setJSON(['status' => 'failed', 'response' => 204, 'message' => 'Pick a start and a destination']);
        }
        $names = []; $iata = [];
        foreach ($this->locationModel->withDeleted()->findAll() as $l) { $names[(int) $l->id] = $l->name; $iata[(int) $l->id] = $l->iata ?: null; }
        $place = fn ($id) => ['id' => $id, 'name' => $names[$id] ?? '', 'iata' => $iata[$id] ?? null];

        // cheapest bus for each A -> B pair, over every active route
        $edges = [];
        foreach ($this->legCandidates([]) as $l) {
            $a = (int) $l->pick_location_id; $b = (int) $l->drop_location_id;
            if ($a === $b || !isset($names[$a], $names[$b])) continue;
            if (!isset($edges[$a][$b]) || (float) $l->adult_fair < $edges[$a][$b]['fare']) {
                $edges[$a][$b] = ['from' => $a, 'to' => $b, 'from_name' => $names[$a], 'to_name' => $names[$b], 'fare' => (float) $l->adult_fair, 'company' => $l->company_name];
            }
        }
        $leg = fn ($e) => $e + ['companies' => 1];

        // forward: up to two buses from the start
        $reach = [];
        foreach ($edges[$from] ?? [] as $b => $e) $reach[$b] = $place($b) + ['fare' => $e['fare'], 'legs' => [$leg($e)]];
        foreach ($reach as $hub => $r) {
            foreach ($edges[$hub] ?? [] as $c => $e) {
                if ($c === $from || (isset($reach[$c]) && count($reach[$c]['legs']) === 1)) continue;
                $fare = $r['fare'] + $e['fare'];
                if (!isset($reach[$c]) || $fare < $reach[$c]['fare']) $reach[$c] = $place($c) + ['fare' => $fare, 'legs' => [$r['legs'][0], $leg($e)]];
            }
        }
        // backward: one bus into the destination
        $into = [];
        foreach ($edges as $a => $list) {
            if ($a !== $from && isset($list[$to])) $into[$a] = $place($a) + ['fare' => $list[$to]['fare'], 'legs' => [$leg($list[$to])]];
        }
        return $this->response->setJSON([
            'status' => 'success', 'response' => 200,
            'from' => $place($from),
            'to' => $place($to),
            'reach' => array_values($reach),
            'into' => array_values($into),
        ]);
    }

    /** Cities with no bus of their own (retired locations): searchable as "partly by bus" destinations. */
    public function beyond()
    {
        $rows = $this->locationModel->onlyDeleted()->select('id, name, iata')->orderBy('name')->findAll();
        return $this->response->setJSON(['status' => 'success', 'response' => 200, 'data' => $rows]);
    }

    private function stopsAfter($stoppage, $locationId)
    {
        $stops = array_values(array_filter(explode(',', (string) $stoppage)));
        $i = array_search((string) $locationId, $stops, true);
        return $i === false ? [] : array_map('intval', array_slice($stops, $i + 1));
    }

    private function legOut($leg, $from, $to, $date, $dep, $arr, $names, $tz)
    {
        $fmt = fn ($ts, $f) => (new \DateTime('@' . $ts))->setTimezone($tz)->format($f);
        return [
            'trip_id' => (int) $leg->trip_id, 'subtrip_id' => (int) $leg->subtrip_id,
            'pick_location_id' => (int) $from, 'drop_location_id' => (int) $to,
            'from' => $names[$from] ?? '', 'to' => $names[$to] ?? '',
            'journeydate' => $date,
            'departs' => $fmt($dep, 'h:i A'), 'arrives' => $fmt($arr, 'h:i A'),
            'departs_at' => $fmt($dep, DATE_ATOM), 'arrives_at' => $fmt($arr, DATE_ATOM),
            'adult_fair' => (float) $leg->adult_fair, 'child_fair' => (float) $leg->child_fair,
            'fleet' => $leg->fleet_type, 'company' => $leg->company_name,
        ];
    }

    private function noConnections()
    {
        return $this->response->setJSON(['status' => 'failed', 'response' => 204, 'message' => 'No connecting buses found for this date']);
    }

    public function showsubtrip()
    {
        $url = base_url();
        $allFronSubTrip =  $this->subtripModel->select('trips.id as tripid,trips.*,schedules.*,subtrips.id as subtripId,subtrips.*')
            ->join('trips', 'trips.id = subtrips.trip_id')
            ->join('schedules', 'schedules.id = trips.schedule_id')
            ->where('subtrips.status', 1)
            ->where('subtrips.show', 1)
            ->findAll();

        if ($allFronSubTrip) {
            foreach ($allFronSubTrip as $key => $value) {
                $value->imglocation = $url . '/public/' . $value->imglocation;
            }

            $data = [
                'status' => "success",
                'response' => 200,
                'data' => $allFronSubTrip,
            ];

            return $this->response->setJSON($data);
        } else {
            $data = [
                'message' => "No trip found for this location",
                'status' => "failed",
                'response' => 204,
            ];

            return $this->response->setJSON($data);
        }
    }

    /**
     * Boarding (type 1) or drop-off (type 0) points of a trip. With ?subtrip=ID only the points in the
     * passenger's own boarding / drop-off town are returned (falls back to all points of the trip).
     */
    private function pointsFor($tripId, $type)
    {
        $subtripId = (int) $this->request->getGet('subtrip');
        if ($subtripId) {
            $sub = $this->subtripModel->where('id', $subtripId)->where('trip_id', $tripId)->first();
            if ($sub) {
                $town = $type == 1 ? $sub->pick_location_id : $sub->drop_location_id;
                $rows = $this->pickdropModel->where('type', $type)->where('trip_id', $tripId)->where('location_id', $town)->findAll();
                if ($rows) return $rows;
            }
        }
        return $this->pickdropModel->where('type', $type)->where('trip_id', $tripId)->findAll();
    }

    public function boarding($id)
    {
        $boarding = $this->pointsFor($id, 1);

        if ($boarding) {

            $data = [
                'status' => "success",
                'response' => 200,
                'data' => $boarding,
            ];

            return $this->response->setJSON($data);
        } else {
            $data = [
                'message' => "No Boarding Pint Found",
                'status' => "failed",
                'response' => 204,
            ];

            return $this->response->setJSON($data);
        }
    }

    public function dropping($id)
    {
        $boarding = $this->pointsFor($id, 0);

        if ($boarding) {

            $data = [
                'status' => "success",
                'response' => 200,
                'data' => $boarding,
            ];

            return $this->response->setJSON($data);
        } else {
            $data = [
                'message' => "No Dropping Pint Found",
                'status' => "failed",
                'response' => 204,
            ];

            return $this->response->setJSON($data);
        }
    }
}
