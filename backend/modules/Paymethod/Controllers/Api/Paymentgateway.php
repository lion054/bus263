<?php

namespace Modules\Paymethod\Controllers\Api;

use App\Controllers\BaseController;
use CodeIgniter\API\ResponseTrait;
use Firebase\JWT\JWT;
use Modules\Paymethod\Libraries\SSLCommerz;
use Modules\Paymethod\Models\FlutterWave;
use Modules\Paymethod\Models\PaymentGatewayModel;
use Modules\Paymethod\Models\PaypalModel;
use Modules\Paymethod\Models\PaystackModel;
use Modules\Paymethod\Models\RazorModel;
use Modules\Paymethod\Models\SslCommerzModel;
use Modules\Paymethod\Models\StripeModel;
use \stdClass;
use Modules\Ticket\Models\TicketModel;
use Modules\Ticket\Models\PartialpaidModel;
use Stripe\Stripe;
use Stripe\Checkout\Session;
use App\Libraries\Ticketmail;
use Modules\User\Models\UserModel;

class Paymentgateway extends BaseController
{
    use ResponseTrait;

    protected $paymentGatewayModel;
    protected $razorModel;
    protected $payStackModel;
    protected $stripeModel;
    protected $paypalModel;
    protected $sslModel;
    protected $flutterWaveModel;
    protected $db;
    protected $ticketModel;
    protected $partialpaidModel;
    protected $userModel;

    public function __construct()
    {
        $this->paymentGatewayModel = new PaymentGatewayModel();
        $this->razorModel = new RazorModel();
        $this->payStackModel = new PaystackModel();
        $this->stripeModel = new StripeModel();
        $this->paypalModel = new PaypalModel();
        $this->sslModel = new SslCommerzModel;
        $this->flutterWaveModel = new FlutterWave;
        $this->ticketModel = new TicketModel();
        $this->partialpaidModel = new PartialpaidModel();
        $this->userModel = new UserModel();

        $this->db = \Config\Database::connect();
    }

    public function paymentGateway()
    {
        $paymentGateway = $this->paymentGatewayModel->where('status', 1)->findAll();

        if (!empty($paymentGateway)) {

            $data = [
                'status' => "success",
                'response' => 200,
                'data' => $paymentGateway,
            ];

            return $this->response->setJSON($data);
        } else {

            $data = [
                'message' => "No not found.",
                'status' => "failed",
                'response' => 204,
            ];

            return $this->response->setJSON($data);
        }
    }

    public function paypal()
    {
        $paypaldata = new stdClass();
        $paymentGatewayStatus = $this->paymentGatewayModel->where('status', 1)->find(1);

        if (!empty($paymentGatewayStatus)) {

            $paypal = $this->paypalModel->first();

            if (!empty($paypal)) {

                if ($paypal->environment == 1) {
                    $paypaldata->secrate_id = $paypal->live_s_kye;
                    $paypaldata->client_id = $paypal->live_c_kye;
                    $paypaldata->email = $paypal->email;
                    $paypaldata->merchantid = $paypal->marchantid;
                    $paypaldata->environment = "live";

                    $data = [
                        'status' => "success",
                        'response' => 200,
                        'data' => $paypaldata,
                    ];

                    return $this->response->setJSON($data);
                } else {

                    $paypaldata->secrate_id = $paypal->test_s_kye;
                    $paypaldata->client_id = $paypal->test_c_kye;
                    $paypaldata->email = $paypal->email;
                    $paypaldata->merchantid = $paypal->marchantid;
                    $paypaldata->environment = "Test";

                    $data = [
                        'status' => "success",
                        'response' => 200,
                        'data' => $paypaldata,
                    ];

                    return $this->response->setJSON($data);
                }
            } else {
                $data = [
                    'message' => "No Credential found for Paypal",
                    'status' => "failed",
                    'response' => 204,
                ];

                return $this->response->setJSON($data);
            }
        } else {

            $data = [
                'message' => "Paypal is Disable in System",
                'status' => "failed",
                'response' => 204,
            ];

            return $this->response->setJSON($data);
        }
    }


    public function paystack()
    {
        $paydata = new stdClass();
        $paymentGatewayStatus = $this->paymentGatewayModel->where('status', 1)->find(2);

        if (!empty($paymentGatewayStatus)) {

            $getPayData = $this->payStackModel->first();

            if (!empty($getPayData)) {

                if ($getPayData->environment == 1) {
                    $paydata->secrate_key = $getPayData->live_s_kye;
                    $paydata->private_key = $getPayData->live_p_kye;
                    $paydata->environment = "live";

                    $data = [
                        'status' => "success",
                        'response' => 200,
                        'data' => $paydata,
                    ];

                    return $this->response->setJSON($data);
                } else {

                    $paydata->secrate_key = $getPayData->test_s_kye;
                    $paydata->private_key = $getPayData->test_p_kye;
                    $paydata->environment = "Test";

                    $data = [
                        'status' => "success",
                        'response' => 200,
                        'data' => $paydata,
                    ];

                    return $this->response->setJSON($data);
                }
            } else {
                $data = [
                    'message' => "No Credential found for Paystack",
                    'status' => "failed",
                    'response' => 204,
                ];

                return $this->response->setJSON($data);
            }
        } else {

            $data = [
                'message' => "Paystack is Disable in System",
                'status' => "failed",
                'response' => 204,
            ];

            return $this->response->setJSON($data);
        }
    }


    public function stripe()
    {
        $paydata = new stdClass();
        $paymentGatewayStatus = $this->paymentGatewayModel->where('status', 1)->find(3);

        if (!empty($paymentGatewayStatus)) {

            $getPayData = $this->stripeModel->first();

            if (!empty($getPayData)) {

                if ($getPayData->environment == 1) {
                    $paydata->secrate_key = $getPayData->live_s_kye;
                    $paydata->private_key = $getPayData->live_p_kye;
                    $paydata->environment = "live";

                    $data = [
                        'status' => "success",
                        'response' => 200,
                        'data' => $paydata,
                    ];

                    return $this->response->setJSON($data);
                } else {

                    $paydata->secrate_key = $getPayData->test_s_kye;
                    $paydata->private_key = $getPayData->test_p_kye;
                    $paydata->environment = "Test";

                    $data = [
                        'status' => "success",
                        'response' => 200,
                        'data' => $paydata,
                    ];

                    return $this->response->setJSON($data);
                }
            } else {
                $data = [
                    'message' => "No Credential found for Stripe",
                    'status' => "failed",
                    'response' => 204,
                ];

                return $this->response->setJSON($data);
            }
        } else {

            $data = [
                'message' => "Stripe is Disable in System",
                'status' => "failed",
                'response' => 204,
            ];

            return $this->response->setJSON($data);
        }
    }

    public function razor()
    {
        $paydata = new stdClass();
        $paymentGatewayStatus = $this->paymentGatewayModel->where('status', 1)->find(4);

        if (!empty($paymentGatewayStatus)) {

            $getPayData = $this->razorModel->first();

            if (!empty($getPayData)) {

                if ($getPayData->environment == 1) {
                    $paydata->secrate_key = $getPayData->live_s_kye;

                    $paydata->environment = "live";

                    $data = [
                        'status' => "success",
                        'response' => 200,
                        'data' => $paydata,
                    ];

                    return $this->response->setJSON($data);
                } else {

                    $paydata->secrate_key = $getPayData->test_s_kye;

                    $paydata->environment = "Test";

                    $data = [
                        'status' => "success",
                        'response' => 200,
                        'data' => $paydata,
                    ];

                    return $this->response->setJSON($data);
                }
            } else {
                $data = [
                    'message' => "No Credential found for RazorPay",
                    'status' => "failed",
                    'response' => 204,
                ];

                return $this->response->setJSON($data);
            }
        } else {

            $data = [
                'message' => "RazorPay is Disable in System",
                'status' => "failed",
                'response' => 204,
            ];

            return $this->response->setJSON($data);
        }
    }

    public function flutterWave()
    {
        $paymentGatewayStatus = $this->paymentGatewayModel->where('status', 1)->find(6);

        if (!empty($paymentGatewayStatus)) {

            $getPayData = $this->flutterWaveModel->first();

            if (!empty($getPayData)) {

                if ($getPayData->environment == 1) {

                    $data = [
                        'status' => "success",
                        'response' => 200,
                        'data' => [
                            'public_key' => $getPayData->live_public_key,
                            'secret_key' => $getPayData->live_secret_key,
                            'encryption_key' => $getPayData->live_encryption_key,
                            'environment' => "Live"
                        ],
                    ];

                    return $this->response->setJSON($data);
                } else {

                    $data = [
                        'status' => "success",
                        'response' => 200,
                        'data' => [
                            'public_key' => $getPayData->test_public_key,
                            'secret_key' => $getPayData->test_secret_key,
                            'encryption_key' => $getPayData->test_encryption_key,
                            'environment' => "Test"
                        ],
                    ];

                    return $this->response->setJSON($data);
                }
            } else {
                $data = [
                    'message' => "No Credential found for Flutterwave",
                    'status' => "failed",
                    'response' => 204,
                ];

                return $this->response->setJSON($data);
            }
        } else {

            $data = [
                'message' => "Flutterwave is Disable in System",
                'status' => "failed",
                'response' => 204,
            ];

            return $this->response->setJSON($data);
        }
    }

    public function sslCommerz($postedData)
    {
        $paymentGatewayStatus = $this->paymentGatewayModel->where('status', 1)->find(5);

        if (!empty($paymentGatewayStatus)) {
            $getPayData = $this->sslModel->first();

            if (!empty($getPayData)) {
                // Collect credintial from model
                $sslStoreId = $getPayData->ssl_store_id;
                $sslStorePassword = $getPayData->ssl_store_password;
                $sslPaymentEnvironment = $getPayData->environment;

                // initialize sslcommerz instance
                $ssl = new SSLCommerz($sslStoreId, $sslStorePassword, !$sslPaymentEnvironment);

                // build checkout data
                // $postedData = $this->request->getPost();

                if (!isset($postedData['callback_url'])) {
                    return ['status' => "failed", 'response' => 204, 'message' => 'Callback url missing'];
                }

                $postedData['success_url'] = base_url(route_to('ssl-payment-callback'));
                $postedData['fail_url']    = base_url(route_to('ssl-payment-callback'));
                $postedData['cancel_url']  = base_url(route_to('ssl-payment-callback'));
                $postedData['value_a']     = $postedData['callback_url'];
                $postedData['value_b']     = $postedData['cus_id'];

                $paydata = $ssl->easyCheckout($postedData);

                if (!empty($ssl->error)) {
                    return ['status' => "failed", 'response' => 204, 'message' => $ssl->error];
                }

                return [
                    'message' => "Payment successfull",
                    'status' => "success",
                    'response' => 200,
                    'data' => $paydata
                ];

            } else {
                return [
                    'message' => "No Credential found for ssl commerz",
                    'status' => "failed",
                    'response' => 204,
                ];
            }
        } else {
            return [
                'message' => "SSL Commerz is Disable in System",
                'status' => "failed",
                'response' => 204,
            ];
        }
    }

    public function sslCommerzValidate()
    {
        $paymentGatewayStatus = $this->paymentGatewayModel->where('status', 1)->find(5);

        if (!empty($paymentGatewayStatus)) {
            $getPayData = $this->sslModel->first();

            if (!empty($getPayData)) {
                // Collect credintial from model
                $sslStoreId = $getPayData->ssl_store_id;
                $sslStorePassword = $getPayData->ssl_store_password;
                $sslPaymentEnvironment = $getPayData->environment;

                // initialize sslcommerz instance
                $ssl = new SSLCommerz($sslStoreId, $sslStorePassword, !$sslPaymentEnvironment);

                // build validation data
                $postedData = $this->request->getPost();

                if (!isset($postedData['data'])) {
                    // invalid posted data
                    return $this->response->setJSON(['status' => "failed", 'response' => 204, 'message' => 'data not found']);
                }

                try {
                    // parse jwt token
                    $validatedData = JWT::decode($postedData['data'], getenv('TOKEN_SECRET'), ["HS256"]);
                    $paydata = $ssl->validateResponse((array) $validatedData);
                } catch (\Exception $e) {
                    return $this->response->setJSON(['status' => "failed", 'response' => 204, 'message' => $e->getMessage()]);
                }

                if ($paydata === false) {
                    return $this->response->setJSON(['status' => "failed", 'response' => 204, 'message' => $ssl->error]);
                }

                return $this->response->setJSON(['status' => "success", 'response' => 200, 'valid' => true, 'data' => $ssl->getGatewayResponse()]);
            } else {
                $data = [
                    'message' => "No Credential found for ssl commerz",
                    'status' => "failed",
                    'response' => 204,
                ];

                return $this->response->setJSON($data);
            }
        } else {
            $data = [
                'message' => "SSL Commerz is Disable in System",
                'status' => "failed",
                'response' => 204,
            ];

            return $this->response->setJSON($data);
        }
    }

    public function sslCommerzCallback()
    {
        // collect posted data
        $postedData = $this->request->getPost();

        if (isset($postedData) && isset($postedData['tran_id']) && $postedData['status'] == 'VALID') { //success

            // Retrieve ticket information using transaction ID (booking_id)
            $ticketInfo = $this->ticketModel->where('booking_id', $postedData['tran_id'])->first();

            if (isset($ticketInfo)) {
                // Check if the ticket is already paid
                if ($ticketInfo->payment_status == 'paid') {
                    $redirectUrl  = $postedData['value_a'] . "?status=failed&message=Already paid";
                    return redirect()->to($redirectUrl);
                }

                // Check if the ticket has a round_id
                if (!empty($ticketInfo->round_id)) {
                    // Get all tickets related to the round trip
                    $tickets = $this->ticketModel->where('round_id', $ticketInfo->round_id)->where('cancel_status', 0)->where('payment_status', 'unpaid')->findAll();
                    if(empty($tickets) || $postedData['amount'] <= $ticketInfo->paidamount) {
                        $tickets = [$ticketInfo];
                    }
                } else {
                    // If no round_id, process only the single ticket
                    $tickets = [$ticketInfo];
                }

                // Start database transaction
                $this->db->transStart();

                foreach ($tickets as $ticket) {
                    // Update each ticket's payment status
                    $updateTicketData = [
                        "pay_type_id" => 3,
                        "pay_method_id" => 5,
                        "payment_status" => "paid",
                        "payment_detail" => $postedData['card_type']
                    ];

                    $ticketUpdate = $this->ticketModel->where('booking_id', $ticket->booking_id)->set($updateTicketData)->update();

                    if ($ticketUpdate) {
                        // Update corresponding payment details
                        $updatePaymentData = [
                            "paidamount" => $ticket->paidamount,
                            "pay_type_id" => 3,
                            "pay_method_id" => 5,
                            "payment_detail" => $postedData['card_type']
                        ];

                        $ticketPayment = $this->partialpaidModel->where('booking_id', $ticket->booking_id)->set($updatePaymentData)->update();

                        // Account
                        $type = "income";
                        $detail = "Ticket Booking (" . $ticket->booking_id . ") ";
                        accoutTranjection($type, $detail, $ticket->paidamount, $ticket->passanger_id);

                        if (!$ticketPayment) {
                            // If payment update fails, rollback and exit
                            $this->db->transRollback();
                            return redirect()->to($postedData['value_a'] . "?status=failed&message=Payment update failed");
                        }
                    } else {
                        // If ticket update fails, rollback and exit
                        $this->db->transRollback();
                        return redirect()->to($postedData['value_a'] . "?status=failed&message=Ticket update failed");
                    }
                }

                // Complete the transaction
                $this->db->transComplete();

                if ($this->db->transStatus() === false) {
                    // If transaction fails, return error
                    return redirect()->to($postedData['value_a'] . "?status=failed&message=Transaction failed");
                }

                // Sned email
                $ticketmailLibrary = new Ticketmail();
                $passenger_email = $this->userModel->select("login_email")->where('id', $ticket->passanger_id)->first();
                $emaildata = $ticketmailLibrary->getticketEmailData($ticket->booking_id);
                sendTicket($passenger_email->login_email, $emaildata);

                // Success redirect
                $redirectUrl = $postedData['value_a'] . "?booking_id=" . $postedData['tran_id'] . "&status=success&message=Payment successful";
                return redirect()->to($redirectUrl);
            } else {
                // If invalid transaction ID
                $redirectUrl  = $postedData['value_a'] . "?status=failed&message=Invalid transaction id";
                return redirect()->to($redirectUrl);
            }
        } elseif ($postedData['status'] == 'FAILED') {
            $redirectUrl  = $postedData['value_a'] . "?status=failed&message=Payment failed";
            return redirect()->to($redirectUrl);
        } elseif ($postedData['status'] == 'CANCELLED') {
            $redirectUrl  = $postedData['value_a'] . "?status=canceled&message=Payment canceled";
            return redirect()->to($redirectUrl);
        } else {
            $redirectUrl  = $postedData['value_a'] . "?status=failed&message=Invalid data parsed";
            return redirect()->to($redirectUrl);
        }
    }

    public function stripePayment($postedData)
    {
        $paydata = new stdClass();
        $paymentGatewayStatus = $this->paymentGatewayModel->where('status', 1)->find(3);

        if (empty($paymentGatewayStatus)) {
            return [
                'message' => "Stripe is disabled in the system",
                'status' => "failed",
                'response' => 204,
            ];
        }

        // Fetch Stripe credentials from the database
        $getPayData = $this->stripeModel->first();

        if (empty($getPayData)) {
            return [
                'message' => "No credentials found for Stripe",
                'status' => "failed",
                'response' => 204,
            ];
        }

        // Set Stripe API key based on environment (live or test)
        if ($getPayData->environment == 1) {
            $paydata->secret_key = $getPayData->live_s_kye;
            $paydata->public_key = $getPayData->live_p_kye;
        } else {
            $paydata->secret_key = $getPayData->test_s_kye;
            $paydata->public_key = $getPayData->test_p_kye;
        }

        // Initialize Stripe with the secret key
        Stripe::setApiKey($paydata->secret_key);

        // Add the callback_url parameter to the success and cancel URLs
        $callback_url = $postedData['callback_url'];
        $successUrl = base_url(route_to('stripe-payment-callback')) . '?callback_url=' . urlencode($callback_url) . '&session_id={CHECKOUT_SESSION_ID}&tran_id=' . $postedData['tran_id'] . '&cus_id=' . $postedData['cus_id'] . '&status=success';
        $cancelUrl = base_url(route_to('stripe-payment-callback')) . '?callback_url=' . urlencode($callback_url) . '&session_id={CHECKOUT_SESSION_ID}&tran_id=' . $postedData['tran_id'] . '&cus_id=' . $postedData['cus_id'] . '&status=cancelled';

        try {
            // Create a new Stripe Checkout session
            $session = Session::create([
                'payment_method_types' => ['card'],
                'line_items' => [[
                    'price_data' => [
                        'currency' => $postedData['currency'],
                        'product_data' => [
                            'name' => $postedData['product_name'],
                        ],
                        'unit_amount' => $postedData['total_amount'],
                    ],
                    'quantity' => 1,
                ]],
                'mode' => 'payment',
                'success_url' => $successUrl,
                'cancel_url' => $cancelUrl,
            ]);

            // Return url to frontend
            return [
                'message' => "Payment successfull",
                'status' => "success",
                'response' => 200,
                'data' => [
                    'url' => $session->url,
                ]
            ];

        } catch (\Exception $e) {
            return [
                'message' => "Failed to initiate payment",
                'status' => "failed",
                'error' => $e->getMessage(),
            ];
        }
    }

    public function stripeCallback()
    {
        // collect get data
        $callbackUrl = $this->request->getGet('callback_url');
        $sessionId = $this->request->getGet('session_id');
        $tranId = $this->request->getGet('tran_id');
        $cusId = $this->request->getGet('cus_id');
        $status = $this->request->getGet('status');

        if ($sessionId) {

            try {
                // Retrieve the session from Stripe
                $getPayData = $this->stripeModel->first();
                if ($getPayData->environment == 1) {
                    Stripe::setApiKey($this->stripeModel->first()->live_s_kye);
                } else {
                    Stripe::setApiKey($this->stripeModel->first()->test_s_kye);
                }
                
                $session = Session::retrieve($sessionId);

                // Check payment status
                if ($session->payment_status === 'paid' && $tranId && $cusId && $status=='success') {
                    
                    $ticketInfo = $this->ticketModel->where('booking_id', $tranId)->first();

                    if (isset($ticketInfo)) {
                        // Check if the ticket is already paid
                        if ($ticketInfo->payment_status == 'paid') {
                            $redirectUrl  = $callbackUrl . "?status=failed&message=Already paid";
                            return redirect()->to($redirectUrl);
                        }
        
                        // Check if the ticket has a round_id
                        if (!empty($ticketInfo->round_id)) {
                            // Get all tickets related to the round trip
                            $tickets = $this->ticketModel->where('round_id', $ticketInfo->round_id)->where('cancel_status', 0)->where('payment_status', 'unpaid')->findAll();
                            if(empty($tickets) || ($session->amount_total / 100) <= $ticketInfo->paidamount) {
                                $tickets = [$ticketInfo];
                            }

                        } else {
                            // If no round_id, process only the single ticket
                            $tickets = [$ticketInfo];
                        }
        
                        // Start database transaction
                        $this->db->transStart();
        
                        foreach ($tickets as $ticket) {
                            // Update each ticket's payment status
                            $updateTicketData = [
                                "pay_type_id" => 3,
                                "pay_method_id" => 3,
                                "payment_status" => "paid",
                                "payment_detail" => "Stripe Payment"
                            ];
        
                            $ticketUpdate = $this->ticketModel->where('booking_id', $ticket->booking_id)->set($updateTicketData)->update();
        
                            if ($ticketUpdate) {
                                // Update corresponding payment details
                                $updatePaymentData = [
                                    "paidamount" => $ticket->paidamount,
                                    "pay_type_id" => 3,
                                    "pay_method_id" => 3,
                                    "payment_detail" => "Stripe Payment"
                                ];
        
                                $ticketPayment = $this->partialpaidModel->where('booking_id', $ticket->booking_id)->set($updatePaymentData)->update();

                                // Account
                                $type = "income";
                                $detail = "Ticket Booking (" . $ticket->booking_id . ") ";
                                accoutTranjection($type, $detail, $ticket->paidamount, $ticket->passanger_id);
        
                                if (!$ticketPayment) {
                                    // If payment update fails, rollback and exit
                                    $this->db->transRollback();
                                    return redirect()->to($callbackUrl . "?status=failed&message=Payment update failed");
                                }
                            } else {
                                // If ticket update fails, rollback and exit
                                $this->db->transRollback();
                                return redirect()->to($callbackUrl . "?status=failed&message=Ticket update failed");
                            }
                        }
        
                        // Complete the transaction
                        $this->db->transComplete();
        
                        if ($this->db->transStatus() === false) {
                            // If transaction fails, return error
                            return redirect()->to($callbackUrl . "?status=failed&message=Transaction failed");
                        }

                        // Sned email
                        $ticketmailLibrary = new Ticketmail();
                        $passenger_email = $this->userModel->select("login_email")->where('id', $ticket->passanger_id)->first();
                        $emaildata = $ticketmailLibrary->getticketEmailData($ticket->booking_id);
                        sendTicket($passenger_email->login_email, $emaildata);
        
                        // Success redirect
                        $redirectUrl = $callbackUrl . "?booking_id=" . $tranId . "&status=success&message=Payment successful";
                        return redirect()->to($redirectUrl);
                    } else {
                        // If invalid transaction ID
                        $redirectUrl  = $callbackUrl . "?status=failed&message=Invalid transaction id";
                        return redirect()->to($redirectUrl);
                    }

                } else {
                    $redirectUrl  = $callbackUrl . "?status=failed&message=Payment failed";
                    return redirect()->to($redirectUrl);
                }
            } catch (\Exception $e) {
                $redirectUrl  = $callbackUrl . "?status=failed&message=Payment failed";
                return redirect()->to($redirectUrl);
            }

        } else {
            // If invalid transaction ID
            $redirectUrl  = $callbackUrl . "?status=failed&message=Session ID not provided";
            return redirect()->to($redirectUrl);
        }
    }


    /* ======================================================================
     * LinkWa (https://linkwa.co.zw/developer-apps/docs)
     * Hosted checkout: create a payment link, send the buyer to checkout_url,
     * confirm on return (status API) and by the signed payment.completed webhook.
     * Keys live in .env: LINKWA_ENVIRONMENT, LINKWA_API_KEY, LINKWA_WEBHOOK_SECRET.
     * ==================================================================== */

    const LINKWA_GATEWAY_ID = 7;

    /** Settings from admin (Payment gateways → LinkWa), falling back to .env. */
    private function linkwaConfig(): array
    {
        static $cfg = null;
        if ($cfg !== null) return $cfg;
        $row = $this->db->tableExists('linkwas') ? $this->db->table('linkwas')->get()->getRow() : null;
        $live = $row ? ((int) $row->environment === 1) : (env('LINKWA_ENVIRONMENT', 'sandbox') === 'live');
        $key = $row ? ($live ? $row->live_key : $row->sandbox_key) : null;
        return $cfg = [
            'live'   => $live,
            'key'    => $key ?: (string) env('LINKWA_API_KEY', ''),
            'secret' => ($row->webhook_secret ?? null) ?: (string) env('LINKWA_WEBHOOK_SECRET', ''),
        ];
    }

    private function linkwaBase(): string
    {
        // LINKWA_BASE_URL is only for local testing against a mock; production never sets it
        if (($base = (string) env('LINKWA_BASE_URL', '')) !== '' && ENVIRONMENT !== 'production') return rtrim($base, '/');
        return $this->linkwaConfig()['live']
            ? 'https://linkwa.co.zw/api/v1/third-party'
            : 'https://sandbox.linkwa.co.zw/api/v1/third-party';
    }

    /** @return array{0:int,1:?array} HTTP status and decoded JSON body */
    private function linkwaRequest(string $method, string $path, ?array $body = null): array
    {
        $ch = curl_init($this->linkwaBase() . $path);
        $headers = [
            'Authorization: Bearer ' . $this->linkwaConfig()['key'],
            'Accept: application/json',
            'Content-Type: application/json',
        ];
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_CUSTOMREQUEST  => $method,
            CURLOPT_HTTPHEADER     => $headers,
            CURLOPT_TIMEOUT        => 20,
            CURLOPT_CONNECTTIMEOUT => 8,
        ]);
        if ($body !== null) {
            curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($body));
        }
        $raw = curl_exec($ch);
        $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $err = curl_error($ch);
        curl_close($ch);
        if ($raw === false) {
            log_message('error', 'LinkWa request failed: ' . $err);
            return [0, null];
        }
        return [$code, json_decode($raw, true)];
    }

    /** Only send buyers back to our own sites (no open redirect). */
    private function safeCallbackUrl(?string $url): string
    {
        $fallback = rtrim(preg_replace('#/backend/?$#', '', rtrim(base_url(), '/')), '/') . '/ticket-tracking';
        $host = strtolower((string) parse_url((string) $url, PHP_URL_HOST));
        $allowed = ['localhost', '127.0.0.1', 'bus.co.zw', 'www.bus.co.zw', 'bus263.com', 'www.bus263.com'];
        return ($url && in_array($host, $allowed, true)) ? $url : $fallback;
    }

    private static function linkwaIsPaid(?string $status): bool
    {
        return in_array(strtoupper((string) $status), ['PAID', 'COMPLETED', 'SUCCESS', 'SUCCESSFUL'], true);
    }

    /** Tickets covered by one booking (both legs of a return trip) that are still unpaid. */
    private function unpaidTicketsFor(string $bookingId): array
    {
        $ticket = $this->ticketModel->where('booking_id', $bookingId)->first();
        if (!$ticket) return [];
        if (!empty($ticket->round_id)) {
            return $this->ticketModel->where('round_id', $ticket->round_id)->where('cancel_status', 0)->where('payment_status', 'unpaid')->findAll();
        }
        return $ticket->payment_status === 'unpaid' ? [$ticket] : [];
    }

    /** LinkWa is switched on and has a key for the current mode. */
    private function linkwaReady(): bool
    {
        return (bool) $this->paymentGatewayModel->where('status', 1)->find(self::LINKWA_GATEWAY_ID) && $this->linkwaConfig()['key'] !== '';
    }

    /** Online payment is possible (Finivex, else LinkWa). Name kept for existing callers. */
    public function linkwaAvailable(): bool
    {
        return $this->finivexReady() || $this->linkwaReady();
    }

    /** % added to the customer's total for the gateway's fee (Finivex; LinkWa adds its own 3% on its page). */
    public function paymentFeePct(): float
    {
        return $this->finivexReady() ? $this->finivexFeePct() : 0.0;
    }

    /**
     * Start an online payment for a booking (bus, car, pass, operator top-up).
     * Finivex is the main gateway; LinkWa is the fallback. Name kept for existing callers.
     */
    public function linkwaPayment(array $postedData): array
    {
        if ($this->finivexReady() && $this->paymentGatewayModel->where('status', 1)->find(self::LINKWA_GATEWAY_ID)) {
            return $this->finivexPayment($postedData);
        }
        return $this->linkwaCreate($postedData);
    }

    /** Create the LinkWa payment link for a booking. */
    private function linkwaCreate(array $postedData): array
    {
        if (!$this->paymentGatewayModel->where('status', 1)->find(self::LINKWA_GATEWAY_ID)) {
            return ['message' => 'LinkWa is disabled in the system', 'status' => 'failed', 'response' => 204];
        }
        if ($this->linkwaConfig()['key'] === '') {
            return ['message' => 'Online payments are not set up yet. Please try again later.', 'status' => 'failed', 'response' => 503];
        }

        $amount = round((float) $postedData['total_amount'], 2);
        $returnUrl = base_url(route_to('linkwa-payment-callback'))
            . '?tran_id=' . rawurlencode($postedData['tran_id'])
            . '&callback_url=' . rawurlencode($this->safeCallbackUrl($postedData['callback_url'] ?? null));

        $contact = array_filter([
            'full_name'    => trim((string) ($postedData['cus_name'] ?? '')),
            'email'        => trim((string) ($postedData['cus_email'] ?? '')),
            'phone_number' => trim((string) ($postedData['cus_phone'] ?? '')),
        ]);

        [$code, $res] = $this->linkwaRequest('POST', '/payment-links', [
            'amount'                   => $amount,
            'currency_code'            => 'USD',
            'payment_link_name'        => $postedData['name'] ?? ('Bus ticket ' . $postedData['tran_id']),
            'item_type'                => 'service',
            'description'              => $postedData['description'] ?? 'Bus ticket',
            'return_url'               => $returnUrl,
            'autofill_contact_details' => $contact ?: null,
            'skip_contact_step'        => count($contact) === 3,
        ]);

        $product = $res['product'] ?? null;
        if ($code !== 200 || empty($product['checkout_url'])) {
            log_message('error', 'LinkWa create link failed (' . $code . '): ' . json_encode($res));
            return [
                'message' => $res['message'] ?? 'Could not start the payment. Please try again.',
                'status'  => 'failed',
                'response'=> $code ?: 502,
            ];
        }

        $shortUrl = $product['short_url'] ?? basename((string) parse_url($product['checkout_url'], PHP_URL_PATH));
        $this->db->table('linkwa_payments')->insert([
            'booking_id'               => $postedData['tran_id'],
            'short_url'                => $shortUrl,
            'external_payment_link_id' => $product['external_payment_link_id'] ?? null,
            'checkout_url'             => $product['checkout_url'],
            'amount'                   => $amount,
            'currency'                 => 'USD',
            'status'                   => 'pending',
            'created_at'               => date('Y-m-d H:i:s'),
            'updated_at'               => date('Y-m-d H:i:s'),
        ]);

        return [
            'message'  => 'Redirecting to LinkWa',
            'status'   => 'success',
            'response' => 200,
            'data'     => ['url' => $product['checkout_url']],
        ];
    }

    /**
     * Mark every unpaid ticket of a booking as paid, once. Safe to call from both
     * the buyer's return and the webhook. Returns [ok, message].
     */
    private function linkwaSettle(string $bookingId, float $amountPaid, array $meta): array
    {
        $payment = $this->db->table('linkwa_payments')->where('booking_id', $bookingId)->orderBy('id', 'DESC')->get()->getRow();
        if (!$payment) return [false, 'Unknown booking'];
        if ($payment->status === 'paid') return [true, 'Already paid'];

        // Coach operator paying an amount due on their Bus263 for Business account.
        if (str_starts_with($bookingId, 'SUB-')) {
            if ($amountPaid + 0.01 < (float) $payment->amount) return [false, 'Amount paid does not match'];
            (new \Modules\Business\Libraries\Coach())->recordTopup((int) explode('-', $bookingId)[1], $bookingId, $amountPaid);
            $this->db->table('linkwa_payments')->where('id', $payment->id)->update(['status' => 'paid', 'payment_reference' => $meta['reference'] ?? null, 'paid_at' => date('Y-m-d H:i:s'), 'updated_at' => date('Y-m-d H:i:s')]);
            return [true, 'Payment successful'];
        }

        // Car, train and pass bookings (refs like CAR-7F3K9Q) live in mobility_requests.
        if ($this->db->table('mobility_requests')->where('ref', $bookingId)->countAllResults() > 0) {
            [$ok, $msg] = (new \Modules\Mobility\Libraries\Bookings())->markPaid($bookingId, $amountPaid, $meta);
            if ($ok) {
                $this->db->table('linkwa_payments')->where('id', $payment->id)->update([
                    'status' => 'paid', 'payment_reference' => $meta['reference'] ?? null, 'receipt_id' => $meta['receipt_id'] ?? null,
                    'paid_at' => date('Y-m-d H:i:s'), 'updated_at' => date('Y-m-d H:i:s'),
                ]);
            }
            return [$ok, $msg];
        }

        $tickets = $this->unpaidTicketsFor($bookingId);
        if (!$tickets) return [true, 'Already paid'];

        $due = array_sum(array_map(fn($t) => (float) $t->paidamount, $tickets));
        if ($amountPaid + 0.01 < min($due, (float) $payment->amount)) {
            log_message('error', "LinkWa underpayment for $bookingId: paid $amountPaid, due $due");
            return [false, 'Amount paid does not match the booking'];
        }

        $detail = ($meta['gateway'] ?? 'LinkWa') . ' ' . ($meta['reference'] ?? '');
        $this->db->transStart();
        foreach ($tickets as $ticket) {
            $this->ticketModel->where('booking_id', $ticket->booking_id)->set([
                'pay_type_id'    => self::LINKWA_GATEWAY_ID,
                'pay_method_id'  => self::LINKWA_GATEWAY_ID,
                'payment_status' => 'paid',
                'payment_detail' => trim($detail),
            ])->update();
            $this->partialpaidModel->where('booking_id', $ticket->booking_id)->set([
                'paidamount'     => $ticket->paidamount,
                'pay_type_id'    => self::LINKWA_GATEWAY_ID,
                'pay_method_id'  => self::LINKWA_GATEWAY_ID,
                'payment_detail' => trim($detail),
            ])->update();
            accoutTranjection('income', 'Ticket Booking (' . $ticket->booking_id . ') ', $ticket->paidamount, $ticket->passanger_id);
            // the coach company's share goes to its Bus263 for Business ledger
            (new \Modules\Business\Libraries\Coach())->recordSale($ticket);
        }
        $this->db->table('linkwa_payments')->where('id', $payment->id)->update([
            'status'            => 'paid',
            'payment_reference' => $meta['reference'] ?? null,
            'receipt_id'        => $meta['receipt_id'] ?? null,
            'paid_at'           => date('Y-m-d H:i:s'),
            'updated_at'        => date('Y-m-d H:i:s'),
        ]);
        $this->db->transComplete();
        if ($this->db->transStatus() === false) return [false, 'Could not save the payment'];

        try {
            $ticketmailLibrary = new Ticketmail();
            $first = $tickets[0];
            $email = $this->userModel->select('login_email')->where('id', $first->passanger_id)->first();
            if ($email) sendTicket($email->login_email, $ticketmailLibrary->getticketEmailData($first->booking_id));
        } catch (\Throwable $e) {
            log_message('error', 'LinkWa ticket email failed: ' . $e->getMessage());
        }
        try {
            $this->notifyBusTicket($bookingId, $tickets, (float) $amountPaid);
        } catch (\Throwable $e) {
            log_message('error', 'Bus ticket WhatsApp failed: ' . $e->getMessage());
        }
        return [true, 'Payment successful'];
    }

    /** WhatsApp the passenger (and alert admin) once a bus ticket is paid. */
    private function notifyBusTicket(string $bookingId, array $tickets, float $amount): void
    {
        if (!$this->db->tableExists('app_settings')) return;
        $first = $tickets[0];
        $u = $this->db->query('SELECT u.login_mobile, u.login_email, d.first_name, d.last_name FROM users u LEFT JOIN user_details d ON d.user_id = u.id WHERE u.id = ?', [$first->passanger_id])->getRow();
        $trip = $this->db->query('SELECT t.company_name FROM trips t WHERE t.id = ?', [$first->trip_id ?? 0])->getRow();
        $site = \Modules\Mobility\Libraries\AppSettings::siteUrl();
        $what = trim(($trip->company_name ?? 'Bus263') . ' · ' . ($first->journeydata ?? $first->booking_date ?? ''), ' ·');
        $paid = '$' . number_format($amount, 2);
        if ($u && $u->login_mobile) {
            \Modules\Mobility\Libraries\Notify::whatsapp($u->login_mobile, 'bus_ticket_paid', [$u->first_name ?: 'there', $bookingId, $what . ' · ' . $paid, $site . '/ticket-tracking?booking_id=' . rawurlencode($bookingId)], $bookingId);
        }
        \Modules\Mobility\Libraries\Notify::admin('Bus ticket paid: ' . $bookingId, "Bus ticket $bookingId paid $paid ($what)", [], $bookingId);
    }

    /** Buyer returns from LinkWa: ?tran_id&callback_url (ours) + short_url&payment_reference (LinkWa's). */
    public function linkwaCallback()
    {
        $tranId    = (string) $this->request->getGet('tran_id');
        $back      = $this->safeCallbackUrl($this->request->getGet('callback_url'));
        $back     .= str_contains($back, '?') ? '&' : '?';
        $shortUrl  = (string) $this->request->getGet('short_url');
        $reference = (string) $this->request->getGet('payment_reference');
        $fail = fn($m) => redirect()->to($back . 'status=failed&message=' . rawurlencode($m));

        $payment = $this->db->table('linkwa_payments')->where('booking_id', $tranId)->orderBy('id', 'DESC')->get()->getRow();
        if (!$payment) return $fail('Invalid transaction id');
        if ($payment->status === 'paid') {
            return redirect()->to($back . 'booking_id=' . rawurlencode($tranId) . '&status=success&message=Payment successful');
        }
        if ($shortUrl === '' || $reference === '' || ($payment->short_url && !hash_equals($payment->short_url, $shortUrl))) {
            return $fail('Payment was not completed');
        }

        [$code, $res] = $this->linkwaRequest('GET', '/payment-links/' . rawurlencode($shortUrl) . '/payments/' . rawurlencode($reference) . '/status');
        if ($code !== 200 || !self::linkwaIsPaid($res['status'] ?? null)) {
            $s = strtoupper((string) ($res['status'] ?? ''));
            return $fail($s === 'CANCELLED' ? 'Payment cancelled' : ($s === 'EXPIRED' ? 'Payment timed out' : 'Payment failed'));
        }

        [$ok, $msg] = $this->linkwaSettle($tranId, (float) ($res['amount'] ?? 0), ['reference' => $reference]);
        return $ok
            ? redirect()->to($back . 'booking_id=' . rawurlencode($tranId) . '&status=success&message=' . rawurlencode('Payment successful'))
            : $fail($msg);
    }

    /** LinkWa webhook: payment.completed, signed with HMAC-SHA256 in X-Linkwa-Signature. */
    public function linkwaWebhook()
    {
        $secret = $this->linkwaConfig()['secret'];
        $raw = (string) $this->request->getBody();
        $sig = (string) $this->request->getHeaderLine('X-Linkwa-Signature');
        if ($secret === '' || $sig === '' || !hash_equals(hash_hmac('sha256', $raw, $secret), strtolower(trim($sig)))) {
            return $this->response->setStatusCode(401)->setJSON(['message' => 'Invalid signature']);
        }

        $event = json_decode($raw, true) ?: [];
        if (($event['event'] ?? '') !== 'payment.completed' || !self::linkwaIsPaid($event['status'] ?? null)) {
            return $this->response->setStatusCode(200)->setJSON(['message' => 'Ignored']);
        }

        $q = $this->db->table('linkwa_payments');
        if (!empty($event['external_payment_link_id'])) {
            $q->where('external_payment_link_id', $event['external_payment_link_id']);
        } else {
            $q->where('checkout_url', $event['checkout_url'] ?? '-');
        }
        $payment = $q->orderBy('id', 'DESC')->get()->getRow();
        if (!$payment) {
            return $this->response->setStatusCode(200)->setJSON(['message' => 'Unknown payment link']);
        }

        [$ok, $msg] = $this->linkwaSettle($payment->booking_id, (float) ($event['amount'] ?? 0), [
            'reference'  => $event['reference'] ?? null,
            'receipt_id' => $event['receipt_id'] ?? null,
        ]);
        // 5xx makes LinkWa retry; a mismatch is logged and acknowledged so it is not retried forever.
        return $this->response->setStatusCode($ok || $msg !== 'Could not save the payment' ? 200 : 500)->setJSON(['message' => $msg]);
    }

    /* ======================================================================
     * Finivex (https://finivex.online/docs)
     * Hosted checkout: POST /v1/payments/hosted-checkout, send the buyer to redirectUrl,
     * confirm with GET /v1/payments/status on return and on the webhook. Nothing is
     * marked paid without that server-side status check.
     * The customer pays Finivex's fee: amount = total / (1 - fee%), so Bus263 receives the total.
     * Keys live in .env: FINIVEX_API_KEY, FINIVEX_API_SECRET, FINIVEX_WEBHOOK_SECRET, FINIVEX_FEE_PCT.
     * Payments are stored in linkwa_payments with gateway = 'finivex'.
     * ==================================================================== */

    private const FINIVEX_BASE = 'https://gateway.finivex.online/api/pg';

    private function finivexReady(): bool
    {
        return (string) env('FINIVEX_API_KEY', '') !== '' && (string) env('FINIVEX_API_SECRET', '') !== '';
    }

    private function finivexFeePct(): float
    {
        return max(0.0, min(10.0, (float) env('FINIVEX_FEE_PCT', '2')));
    }

    /** @return array{0:int,1:?array} */
    private function finivexRequest(string $method, string $path, ?array $body = null): array
    {
        $ch = curl_init(self::FINIVEX_BASE . $path);
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_CUSTOMREQUEST  => $method,
            CURLOPT_HTTPHEADER     => ['Content-Type: application/json', 'Accept: application/json',
                'X-API-Key: ' . env('FINIVEX_API_KEY', ''), 'X-API-Secret: ' . env('FINIVEX_API_SECRET', '')],
            CURLOPT_TIMEOUT        => 25,
            CURLOPT_CONNECTTIMEOUT => 8,
        ]);
        if ($body !== null) curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($body));
        $raw = curl_exec($ch);
        $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $err = curl_error($ch);
        curl_close($ch);
        if ($raw === false) {
            log_message('error', 'Finivex request failed: ' . $err);
            return [0, null];
        }
        return [$code, json_decode($raw, true)];
    }

    private function finivexPayment(array $postedData): array
    {
        $total = round((float) $postedData['total_amount'], 2);
        $amount = round($total / (1 - $this->finivexFeePct() / 100), 2);
        // a fresh id per attempt, so a retried payment is not refused as a duplicate
        $txn = substr($postedData['tran_id'], 0, 40) . '-' . strtoupper(bin2hex(random_bytes(3)));
        $back = rawurlencode($this->safeCallbackUrl($postedData['callback_url'] ?? null));
        $returnUrl = base_url(route_to('finivex-payment-callback')) . '?tran_id=' . rawurlencode($postedData['tran_id']) . '&callback_url=' . $back;

        [$code, $res] = $this->finivexRequest('POST', '/v1/payments/hosted-checkout', [
            'transactionId' => $txn,
            'amount'        => $amount,
            'currency'      => 'USD',
            'description'   => mb_substr((string) ($postedData['description'] ?? 'Bus263 booking ' . $postedData['tran_id']), 0, 120),
            'returnUrl'     => $returnUrl,
            'cancelUrl'     => $returnUrl . '&cancelled=1',
            'callbackUrl'   => base_url(route_to('finivex-webhook')),
        ]);
        $data = $res['data'] ?? null;
        if (empty($res['success']) || empty($data['redirectUrl'])) {
            log_message('error', 'Finivex hosted checkout failed (' . $code . '): ' . json_encode($res));
            return ['message' => $res['errorMessage'] ?? $res['message'] ?? 'Could not start the payment. Please try again.', 'status' => 'failed', 'response' => $code ?: 502];
        }

        $this->db->table('linkwa_payments')->insert([
            'gateway'                  => 'finivex',
            'booking_id'               => $postedData['tran_id'],
            'short_url'                => $txn,
            'external_payment_link_id' => mb_substr((string) ($data['reference'] ?? $data['transactionRef'] ?? ''), 0, 64) ?: null,
            'checkout_url'             => mb_substr((string) $data['redirectUrl'], 0, 255),
            'amount'                   => $amount,
            'currency'                 => 'USD',
            'status'                   => 'pending',
            'created_at'               => date('Y-m-d H:i:s'),
            'updated_at'               => date('Y-m-d H:i:s'),
        ]);
        return ['message' => 'Redirecting to secure payment', 'status' => 'success', 'response' => 200, 'data' => ['url' => $data['redirectUrl'], 'amount' => $amount, 'fee' => round($amount - $total, 2)]];
    }

    /** Ask Finivex for the payment's status and settle it if completed. Returns [ok, message, status]. */
    private function finivexConfirm(object $payment): array
    {
        if ($payment->status === 'paid') return [true, 'Already paid', 'COMPLETED'];
        [$code, $res] = $this->finivexRequest('GET', '/v1/payments/status?transactionId=' . rawurlencode($payment->short_url));
        $d = $res['data'] ?? [];
        $status = strtoupper((string) ($d['status'] ?? ''));
        if ($code !== 200 || empty($res['success']) || $status !== 'COMPLETED') return [false, 'Not paid', $status];
        [$ok, $msg] = $this->linkwaSettle($payment->booking_id, (float) ($d['amount'] ?? 0), ['gateway' => 'Finivex', 'reference' => $payment->short_url . ' ' . ($d['paymentMethod'] ?? '')]);
        return [$ok, $msg, $status];
    }

    /** Buyer returns from Finivex: ?tran_id&callback_url (ours). */
    public function finivexCallback()
    {
        $tranId = (string) $this->request->getGet('tran_id');
        $back = $this->safeCallbackUrl($this->request->getGet('callback_url'));
        $back .= str_contains($back, '?') ? '&' : '?';
        $fail = fn($m) => redirect()->to($back . 'status=failed&message=' . rawurlencode($m));
        $payment = $this->db->table('linkwa_payments')->where('booking_id', $tranId)->where('gateway', 'finivex')->orderBy('id', 'DESC')->get()->getRow();
        if (!$payment) return $fail('Invalid transaction id');
        // mobile money can take a few seconds to confirm
        for ($i = 0; $i < 4; $i++) {
            [$ok, $msg, $status] = $this->finivexConfirm($payment);
            if ($ok) return redirect()->to($back . 'booking_id=' . rawurlencode($tranId) . '&status=success&message=' . rawurlencode('Payment successful'));
            if (in_array($status, ['FAILED', 'CANCELLED', 'EXPIRED', 'REFUNDED'], true) || $this->request->getGet('cancelled')) break;
            sleep(3);
        }
        $s = $status ?? '';
        return $fail($s === 'CANCELLED' || $this->request->getGet('cancelled') ? 'Payment cancelled' : ($s === 'EXPIRED' ? 'Payment timed out' : ($s === 'FAILED' ? 'Payment failed' : 'Payment not confirmed yet. If you paid, your ticket will arrive by WhatsApp and email in a few minutes.')));
    }

    /** Finivex webhook. Signature checked when FINIVEX_WEBHOOK_SECRET is set; the status is always re-checked with Finivex. */
    public function finivexWebhook()
    {
        $raw = (string) $this->request->getBody();
        $secret = (string) env('FINIVEX_WEBHOOK_SECRET', '');
        if ($secret !== '') {
            $ts = (string) $this->request->getHeaderLine('X-PG-Timestamp');
            $sig = (string) $this->request->getHeaderLine('X-PG-Signature');
            if (!ctype_digit($ts) || abs(time() - (int) $ts) > 300 || !hash_equals('v1=' . hash_hmac('sha256', $ts . '.' . $raw, $secret), $sig)) {
                return $this->response->setStatusCode(401)->setJSON(['message' => 'Invalid signature']);
            }
        }
        $event = json_decode($raw, true) ?: [];
        $txn = (string) ($event['transactionId'] ?? $event['merchantReference'] ?? '');
        $payment = $txn !== '' ? $this->db->table('linkwa_payments')->where('gateway', 'finivex')->where('short_url', $txn)->get()->getRow() : null;
        if (!$payment) return $this->response->setStatusCode(200)->setJSON(['message' => 'Unknown payment']);
        [$ok, $msg] = $this->finivexConfirm($payment);
        return $this->response->setStatusCode($ok || $msg !== 'Could not save the payment' ? 200 : 500)->setJSON(['message' => $msg]);
    }
}
