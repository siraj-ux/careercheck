/**
 * Fast2SMS Smart OTP integration service.
 * Used when OTP_MOCK_ENABLED=false to dispatch real SMS OTPs to Indian mobile numbers.
 */

export interface SendFast2SmsOptions {
  phone: string;
  code: string;
}

export interface SendFast2SmsResult {
  success: boolean;
  requestId?: string;
  error?: string;
}

/**
 * Dispatches a 6-digit OTP to a mobile number via Fast2SMS Smart OTP API.
 * Uses FAST2SMS_API_KEY (in Authorization header) and FAST2SMS_OTP_ID (template ID in payload).
 */
export async function sendFast2SmsOtp(options: SendFast2SmsOptions): Promise<SendFast2SmsResult> {
  const apiKey = process.env.FAST2SMS_API_KEY;
  const otpId = process.env.FAST2SMS_OTP_ID;

  if (!apiKey || !otpId || apiKey === 'your_fast2sms_api_key' || otpId === 'your_fast2sms_otp_id') {
    const errorMsg = 'Fast2SMS credentials not configured. Please set FAST2SMS_API_KEY and FAST2SMS_OTP_ID.';
    console.error(`[Fast2SMS] ${errorMsg}`);
    return { success: false, error: errorMsg };
  }

  // Fast2SMS requires a 10-digit Indian phone number (e.g., '9876543210')
  const cleanMobile = options.phone.replace(/\D/g, '').slice(-10);
  if (cleanMobile.length !== 10) {
    return { success: false, error: 'Please enter a valid 10-digit mobile number.' };
  }

  try {
    const response = await fetch('https://www.fast2sms.com/dev/otp/send', {
      method: 'POST',
      headers: {
        'Authorization': apiKey,
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify({
        mobile: cleanMobile,
        otp_id: otpId,
        otp: options.code,
      }),
    });

    const data = await response.json().catch(() => null);

    if (!response.ok || !data || data.return === false) {
      const errorMsg = data?.message || `Fast2SMS responded with HTTP ${response.status}`;
      console.error('[Fast2SMS] Send OTP failed:', errorMsg, data);
      return {
        success: false,
        error: typeof errorMsg === 'string' ? errorMsg : 'Failed to deliver SMS OTP via Fast2SMS',
      };
    }

    return {
      success: true,
      requestId: data.request_id,
    };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Network error communicating with Fast2SMS';
    console.error('[Fast2SMS] Exception sending OTP:', errorMsg);
    return { success: false, error: errorMsg };
  }
}
