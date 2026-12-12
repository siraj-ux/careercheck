import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  normalizeWhatsAppDestination,
  sendAiSensyWhatsAppOtp,
} from '../src/server/whatsapp/aisensy';
import { isOtpMockEnabled, sendOtp, verifyOtpAndLogin } from '../src/server/auth/session';
import {
  formatOtpCountdown,
  formatOtpWaitLabel,
  getOtpCooldownSeconds,
} from '../src/lib/auth/otpCooldown';
import { db } from '../src/server/db/client';
import { otpCodes } from '../src/server/db/schema/system';
import { users } from '../src/server/db/schema/users';
import { eq } from 'drizzle-orm';

describe('AiSensy WhatsApp OTP & Mock Switch Suite', () => {
  const originalEnv = { ...process.env };
  const createdPhones: string[] = [];

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(async () => {
    process.env = { ...originalEnv };
    for (const p of createdPhones.splice(0, createdPhones.length)) {
      await db.delete(otpCodes).where(eq(otpCodes.phone, p));
      await db.delete(users).where(eq(users.phone, p));
    }
  });

  describe('1. Mock Mode Flag Control', () => {
    it('returns true when OTP_MOCK_ENABLED="true"', () => {
      process.env.OTP_MOCK_ENABLED = 'true';
      expect(isOtpMockEnabled()).toBe(true);
    });

    it('returns false when OTP_MOCK_ENABLED="false"', () => {
      process.env.OTP_MOCK_ENABLED = 'false';
      expect(isOtpMockEnabled()).toBe(false);
    });
  });

  describe('2. AiSensy WhatsApp OTP Service Unit Tests', () => {
    it('normalizes 10-digit and E.164 WhatsApp destinations cleanly', () => {
      expect(normalizeWhatsAppDestination('9744849679')).toBe('+919744849679');
      expect(normalizeWhatsAppDestination('+91 97448-49679')).toBe('+919744849679');
      expect(normalizeWhatsAppDestination('123')).toBeNull();
    });

    it('fails gracefully when AISENSY_API_KEY is missing or placeholder', async () => {
      process.env.AISENSY_API_KEY = 'your_aisensy_api_key';

      const result = await sendAiSensyWhatsAppOtp({
        phone: '+919744849679',
        code: '654321',
      });

      expect(result.success).toBe(false);
      expect(result.error).toContain('AiSensy credentials not configured');
    });

    it('rejects invalid WhatsApp numbers', async () => {
      process.env.AISENSY_API_KEY = 'live_aisensy_api_key';

      const result = await sendAiSensyWhatsAppOtp({
        phone: '1234',
        code: '654321',
      });

      expect(result.success).toBe(false);
      expect(result.error).toContain('valid WhatsApp number');
    });

    it('sends POST request to AiSensy v2 API with campaign, destination, templateParams, and url button', async () => {
      process.env.AISENSY_API_KEY = 'valid_aisensy_key';
      process.env.AISENSY_CAMPAIGN_NAME = 'sign_in_otp';

      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          submitted_message_id: 'aisensy_msg_123',
        }),
      });
      global.fetch = mockFetch;

      const result = await sendAiSensyWhatsAppOtp({
        phone: '+919744849679',
        code: '839201',
        userName: 'Siraj',
      });

      expect(result.success).toBe(true);
      expect(result.messageId).toBe('aisensy_msg_123');

      expect(mockFetch).toHaveBeenCalledTimes(1);
      const [url, requestOptions] = mockFetch.mock.calls[0];
      expect(url).toBe('https://backend.aisensy.com/campaign/t1/api/v2');
      expect(requestOptions.method).toBe('POST');

      const body = JSON.parse(requestOptions.body);
      expect(body).toEqual({
        apiKey: 'valid_aisensy_key',
        campaignName: 'sign_in_otp',
        destination: '+919744849679',
        userName: 'Siraj',
        templateParams: ['839201'],
        buttons: [
          {
            type: 'button',
            sub_type: 'url',
            index: 0,
            parameters: [{ type: 'text', text: '839201' }],
          },
        ],
      });
    });

    it('returns error when AiSensy responds with failure', async () => {
      process.env.AISENSY_API_KEY = 'valid_aisensy_key';

      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        json: async () => ({
          success: false,
          message: 'Invalid API key',
        }),
      });

      const result = await sendAiSensyWhatsAppOtp({
        phone: '+919744849679',
        code: '123456',
      });

      expect(result.success).toBe(false);
      expect(result.error).toContain('Invalid API key');
    });
  });

  describe('3. sendOtp and verifyOtpAndLogin Flow with AiSensy', () => {
    it('when OTP_MOCK_ENABLED=true: returns mockCode "123456" without calling AiSensy', async () => {
      process.env.OTP_MOCK_ENABLED = 'true';
      const mockFetch = vi.fn();
      global.fetch = mockFetch;

      const testPhone = `+919111${Math.floor(100000 + Math.random() * 900000)}`;
      createdPhones.push(testPhone);

      const result = await sendOtp(testPhone, 'Mock Student');
      expect(result.success).toBe(true);
      expect(result.mockCode).toBe('123456');
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('when OTP_MOCK_ENABLED=false: calls AiSensy and saves random 6-digit code', async () => {
      process.env.OTP_MOCK_ENABLED = 'false';
      process.env.AISENSY_API_KEY = 'test_aisensy_key';
      process.env.AISENSY_CAMPAIGN_NAME = 'sign_in_otp';

      let dispatchedCode = '';
      let sentBody: {
        campaignName?: string;
        destination?: string;
        userName?: string;
        templateParams?: string[];
      } = {};
      const mockFetch = vi.fn().mockImplementation(async (_url, options) => {
        const body = JSON.parse(options.body);
        sentBody = body;
        dispatchedCode = body.templateParams[0];
        return {
          ok: true,
          status: 200,
          json: async () => ({ success: true, submitted_message_id: 'wa_msg_test_1' }),
        };
      });
      global.fetch = mockFetch;

      const testPhone = `+919222${Math.floor(100000 + Math.random() * 900000)}`;
      createdPhones.push(testPhone);

      const sendResult = await sendOtp(testPhone, 'test1');

      expect(sendResult.success).toBe(true);
      expect(sendResult.mockCode).toBeUndefined();
      expect(mockFetch).toHaveBeenCalledTimes(1);
      expect(sentBody.campaignName).toBe('sign_in_otp');
      expect(sentBody.destination).toBe(testPhone);
      expect(sentBody.userName).toBe('test1');
      expect(dispatchedCode.length).toBe(6);

      const verifySuccess = await verifyOtpAndLogin(testPhone, dispatchedCode);
      expect(verifySuccess.success).toBe(true);
      expect(verifySuccess.user).toBeDefined();
    });

    it('when OTP_MOCK_ENABLED=false: rejects unmatching code "123456"', async () => {
      process.env.OTP_MOCK_ENABLED = 'false';
      process.env.AISENSY_API_KEY = 'test_aisensy_key';

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ success: true, submitted_message_id: 'wa_msg_test_2' }),
      });

      const testPhone = `+919333${Math.floor(100000 + Math.random() * 900000)}`;
      createdPhones.push(testPhone);

      await sendOtp(testPhone);

      const verifyFail = await verifyOtpAndLogin(testPhone, '123456');
      expect(verifyFail.success).toBe(false);
      expect(verifyFail.error).toContain('Incorrect 6-digit code');
    });
  });

  describe('4. Progressive OTP Cooldown Timer Schedule (30s, 1m, 5m, 10m)', () => {
    it('computes 30s, 1m, 5m, 10m cooldown schedule and formatting cleanly', () => {
      expect(getOtpCooldownSeconds(1)).toBe(30);
      expect(getOtpCooldownSeconds(2)).toBe(60);
      expect(getOtpCooldownSeconds(3)).toBe(300);
      expect(getOtpCooldownSeconds(4)).toBe(600);
      expect(getOtpCooldownSeconds(5)).toBe(600);

      expect(formatOtpCountdown(30)).toBe('0:30');
      expect(formatOtpCountdown(60)).toBe('1:00');
      expect(formatOtpCountdown(300)).toBe('5:00');
      expect(formatOtpCountdown(600)).toBe('10:00');

      expect(formatOtpWaitLabel(30)).toBe('30 seconds');
      expect(formatOtpWaitLabel(60)).toBe('1 minute');
      expect(formatOtpWaitLabel(300)).toBe('5 minutes');
      expect(formatOtpWaitLabel(600)).toBe('10 minutes');
    });

    it('enforces 30s -> 1m -> 5m -> 10m progression in DB and returns retryAfterSeconds', async () => {
      process.env.OTP_MOCK_ENABLED = 'true';
      const cooldownPhone = `+919444${Math.floor(100000 + Math.random() * 900000)}`;
      createdPhones.push(cooldownPhone);

      const first = await sendOtp(cooldownPhone);
      expect(first.success).toBe(true);
      expect(first.cooldownSeconds).toBe(30);

      // Push all prior OTP timestamps back by 35s -> 2nd send gets 60s (1 minute)
      await db
        .update(otpCodes)
        .set({ createdAt: new Date(Date.now() - 35 * 1000).toISOString() })
        .where(eq(otpCodes.phone, cooldownPhone));
      const second = await sendOtp(cooldownPhone);
      expect(second.success).toBe(true);
      expect(second.cooldownSeconds).toBe(60);

      // Push all prior OTP timestamps back by 65s -> 3rd send gets 300s (5 minutes)
      await db
        .update(otpCodes)
        .set({ createdAt: new Date(Date.now() - 65 * 1000).toISOString() })
        .where(eq(otpCodes.phone, cooldownPhone));
      const third = await sendOtp(cooldownPhone);
      expect(third.success).toBe(true);
      expect(third.cooldownSeconds).toBe(300);

      // Push all prior OTP timestamps back by 305s -> 4th send gets 600s (10 minutes)
      await db
        .update(otpCodes)
        .set({ createdAt: new Date(Date.now() - 305 * 1000).toISOString() })
        .where(eq(otpCodes.phone, cooldownPhone));
      const fourth = await sendOtp(cooldownPhone);
      expect(fourth.success).toBe(true);
      expect(fourth.cooldownSeconds).toBe(600);

      // Immediate 5th send is blocked with ~10m retryAfterSeconds
      const fifthBlocked = await sendOtp(cooldownPhone);
      expect(fifthBlocked.success).toBe(false);
      expect(fifthBlocked.rateLimited).toBe(true);
      expect(fifthBlocked.retryAfterSeconds).toBeGreaterThan(550);
      expect(fifthBlocked.retryAfterSeconds).toBeLessThanOrEqual(600);
    });
  });
});
