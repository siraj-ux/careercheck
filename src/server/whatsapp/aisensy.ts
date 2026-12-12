/**
 * AiSensy WhatsApp OTP integration service.
 * Used when OTP_MOCK_ENABLED=false to dispatch real WhatsApp OTPs via AiSensy Campaign API v2.
 */

const DEFAULT_AISENSY_API_URL = 'https://backend.aisensy.com/campaign/t1/api/v2';
const DEFAULT_AISENSY_CAMPAIGN_NAME = 'sign_in_otp';

export interface SendAiSensyWhatsAppOtpOptions {
  phone: string;
  code: string;
  userName?: string | null;
}

export interface SendAiSensyWhatsAppOtpResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

/**
 * Normalizes a phone number into E.164 format expected by AiSensy (`+919744849679`).
 */
export function normalizeWhatsAppDestination(rawPhone: string): string | null {
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.length === 10) {
    return `+91${digits}`;
  }
  if (digits.length >= 8 && digits.length <= 15) {
    return `+${digits}`;
  }
  return null;
}

/**
 * Dispatches a 6-digit OTP to a WhatsApp number via AiSensy Campaign API v2.
 */
export async function sendAiSensyWhatsAppOtp(
  options: SendAiSensyWhatsAppOtpOptions
): Promise<SendAiSensyWhatsAppOtpResult> {
  const apiKey = process.env.AISENSY_API_KEY?.trim();
  const apiUrl = process.env.AISENSY_API_URL?.trim() || DEFAULT_AISENSY_API_URL;
  const campaignName = process.env.AISENSY_CAMPAIGN_NAME?.trim() || DEFAULT_AISENSY_CAMPAIGN_NAME;

  if (!apiKey || apiKey === 'your_aisensy_api_key') {
    const errorMsg = 'AiSensy credentials not configured. Please set AISENSY_API_KEY.';
    console.error(`[AiSensy] ${errorMsg}`);
    return { success: false, error: errorMsg };
  }

  const destination = normalizeWhatsAppDestination(options.phone);
  if (!destination) {
    return {
      success: false,
      error: 'Please enter a valid WhatsApp number with country code.',
    };
  }

  const userName = options.userName?.trim() || 'CareerChecks User';

  try {
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        apiKey,
        campaignName,
        destination,
        userName,
        templateParams: [options.code],
        buttons: [
          {
            type: 'button',
            sub_type: 'url',
            index: 0,
            parameters: [
              {
                type: 'text',
                text: options.code,
              },
            ],
          },
        ],
      }),
    });

    const data = await response.json().catch(() => null);

    if (!response.ok || data?.success === false || data?.status === 'error') {
      const errorMsg =
        (typeof data?.message === 'string' && data.message) ||
        (typeof data?.error === 'string' && data.error) ||
        `AiSensy responded with HTTP ${response.status}`;
      console.error('[AiSensy] Send WhatsApp OTP failed:', errorMsg);
      return {
        success: false,
        error: errorMsg,
      };
    }

    return {
      success: true,
      messageId:
        (typeof data?.submitted_message_id === 'string' && data.submitted_message_id) ||
        (typeof data?.messageId === 'string' && data.messageId) ||
        (typeof data?.id === 'string' && data.id) ||
        undefined,
    };
  } catch (err: unknown) {
    const errorMsg =
      err instanceof Error ? err.message : 'Network error communicating with AiSensy';
    console.error('[AiSensy] Exception sending WhatsApp OTP:', errorMsg);
    return { success: false, error: errorMsg };
  }
}
