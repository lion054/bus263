<?php

use Modules\Website\Models\EmailModel;


function sendemail($sendMail,$data)
{
	$emailDetails = new EmailModel();

	$emailinfo =  $emailDetails->first();
    $email = \Config\Services::email();

        $config['userAgent'] = "company Name";
		$config['protocol'] = $emailinfo->protocol;
		$config['mailPath'] = '/usr/sbin/sendmail';
		$config['SMTPHost'] = $emailinfo->smtphost;
		$config['SMTPUser'] = $emailinfo->smtpuser;
		$config['SMTPPass'] = $emailinfo->smtppass;
		$config['SMTPPort'] = $emailinfo->smtpport;
		$config['SMTPTimeout'] = 5;
		$config['SMTPKeepAlive'] = false;
		$config['SMTPCrypto'] = $emailinfo->smtpcrypto;
		$config['wrapChars'] = 76;
		$config['mailType'] = 'html';
		$config['charset'] = 'UTF-8';
		$config['validate'] = false;
		$config['priority'] = 3;
		$config['CRLF'] = "\r\n";
		$config['newline'] = "\r\n";
		$config['BCCBatchMode'] = false;
		$config['BCCBatchSize'] = 200;
		$config['DSN'] = false;

		$email->initialize($config);
		$email->setNewline("\r\n");
		
			$to = $sendMail;
			$subject ="password reset";
			$template = view("rpassemail", $data);

			
			
			
			$email->setTo($to);
			$email->setFrom($emailinfo->smtpuser, 'Reset Password');
			
			$email->setSubject($subject);
			$email->setMessage($template);

			if ($email->send(false)) 
			{
				return true;

				
				
			} 
			else 
			{
				// exit($email->printDebugger(['headers', 'subject', 'body']));
				// return $data;
				return false;
			}


}





function sendTicket($sendMail,$data)
{
	// Mailtrap (admin → Mobility → Payments & messages) when set up; else the SMTP settings below.
	if (\Modules\Mobility\Libraries\Notify::emailReady()) {
		$ref = is_array($data) ? (string) ($data['ticket']->booking_id ?? $data['booking_id'] ?? '') : '';
		// branded boarding-pass e-ticket; the old invoice template only if the booking can't be read
		$t = null;
		try { $t = $ref !== '' ? \Modules\Mobility\Libraries\Emails::busTicket($ref) : null; } catch (\Throwable $e) { log_message('error', 'E-ticket email: ' . $e->getMessage()); }
		if ($t) return \Modules\Mobility\Libraries\Notify::rawEmail($sendMail, $t['subject'], $t['html'], 'bus_ticket', $ref, $t['attachments'] ?? []);
		$html = view("Modules\Ticket\Views\invoice/email", $data);
		return \Modules\Mobility\Libraries\Notify::rawEmail($sendMail, 'Your bus ticket', $html, 'bus_ticket', $ref ?: null);
	}

	$emailDetails = new EmailModel();

	$emailinfo =  $emailDetails->first();
    $email = \Config\Services::email();

        $config['userAgent'] = "company Name";
		$config['protocol'] = $emailinfo->protocol;
		$config['mailPath'] = '/usr/sbin/sendmail';
		$config['SMTPHost'] = $emailinfo->smtphost;
		$config['SMTPUser'] = $emailinfo->smtpuser;
		$config['SMTPPass'] = $emailinfo->smtppass;
		$config['SMTPPort'] = $emailinfo->smtpport;
		$config['SMTPTimeout'] = 5;
		$config['SMTPKeepAlive'] = false;
		$config['SMTPCrypto'] = $emailinfo->smtpcrypto;
		$config['wrapChars'] = 76;
		$config['mailType'] = 'html';
		$config['charset'] = 'UTF-8';
		$config['validate'] = false;
		$config['priority'] = 3;
		$config['CRLF'] = "\r\n";
		$config['newline'] = "\r\n";
		$config['BCCBatchMode'] = false;
		$config['BCCBatchSize'] = 200;
		$config['DSN'] = false;

		$email->initialize($config);
		
			$to = $sendMail;
			$subject ="Ticket Booking Details";
			
			
			
			$email->setTo($to);
			$email->setFrom($emailinfo->smtpuser, 'Ticket Booking');
			
			$email->setSubject($subject);

			$template = view("Modules\Ticket\Views\invoice/email", $data);

			$email->setMessage($template);
			if ($email->send()) 
			{
				return true;

				
				
			} 
			else 
			{
				$data = $email->printDebugger(['headers']);
				return $data;
				print_r($data);
			}


}
// function sendTicket($sendMail,$data)
// {
// 	$emailDetails = new EmailModel();

// 	$emailinfo =  $emailDetails->first();
//     $email = \Config\Services::email();

// 		$config['protocol'] = 'mail';
// 		$config['mailType'] = 'html';
// 		$config['charset'] = 'UTF-8';
// 		$config['validate'] = false;

// 		$email->initialize($config);
		
// 			$to = $sendMail;
// 			$subject ="Ticket Booking Details";

			
// 			$email->setTo($to);
// 			$email->setFrom($emailinfo->smtpuser, 'Ticket Booking');
			
// 			$email->setSubject($subject);

// 			$template = view("Modules\Ticket\Views\invoice/email", $data);

// 			$email->setMessage($template);
// 			if ($email->send()) 
// 			{
// 				return true;
				
// 			} 
// 			else 
// 			{
// 				$data = $email->printDebugger(['headers']);
// 				return $data;
// 				print_r($data);
// 			}


// }


?>