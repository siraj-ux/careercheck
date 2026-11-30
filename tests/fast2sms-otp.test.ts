import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { sendFast2SmsOtp } from '../src/server/sms/fast2sms';
import { isOtpMockEnabled, sendOtp, verifyOtpAndLogin } from '../src/server/auth/session';
import { db } from '../src/server/db/client';
import { otpCodes } from '../src/server/db/schema/system';
import { eq } from 'drizzle-orm';

describe('Fast2SMS Integration & OTP Mock Switch Suite', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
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

  describe('2. Fast2SMS Service Unit Tests', () => {
    it('fails gracefully when FAST2SMS credentials are not configured or are placeholder', async () => {
      process.env.FAST2SMS_API_KEY = 'your_fast2sms_api_key';
      process.env.FAST2SMS_OTP_ID = 'your_fast2sms_otp_id';

      const result = await sendFast2SmsOtp({
        phone: '+919876543210',
        code: '654321',
      });

      expect(result.success).toBe(false);
      expect(result.error).toContain('Fast2SMS credentials not configured');
    });

    it('rejects phone numbers that do not have 10 digits', async () => {
      process.env.FAST2SMS_API_KEY = 'live_test_api_key_12345';
      process.env.FAST2SMS_OTP_ID = 'live_otp_id_67890';

      const result = await sendFast2SmsOtp({
        phone: '1234',
        code: '654321',
      });

      expect(result.success).toBe(false);
      expect(result.error).toContain('valid 10-digit mobile number');
    });

    it('sends POST request to Fast2SMS Smart OTP API with correct headers and body', async () => {
      process.env.FAST2SMS_API_KEY = 'valid_api_key_fast2sms';
      process.env.FAST2SMS_OTP_ID = 'valid_template_otp_id';

      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          return: true,
          status_code: 200,
          request_id: 'fast2sms_req_abc123',
          message: 'OTP sent successfully',
        }),
      });
      global.fetch = mockFetch;

      const result = await sendFast2SmsOtp({
        phone: '+91 98765 43210',
        code: '839201',
      });

      expect(result.success).toBe(true);
      expect(result.requestId).toBe('fast2sms_req_abc123');

      expect(mockFetch).toHaveBeenCalledTimes(1);
      const [url, requestOptions] = mockFetch.mock.calls[0];
      expect(url).toBe('https://www.fast2sms.com/dev/otp/send');
      expect(requestOptions.method).toBe('POST');
      expect(requestOptions.headers).toEqual({
        'Authorization': 'valid_api_key_fast2sms',
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      });

      const body = JSON.parse(requestOptions.body);
      expect(body.mobile).toBe('9876543210');
      expect(body.otp_id).toBe('valid_template_otp_id');
      expect(body.otp).toBe('839201');
    });

    it('returns error when Fast2SMS responds with return: false', async () => {
      process.env.FAST2SMS_API_KEY = 'valid_api_key_fast2sms';
      process.env.FAST2SMS_OTP_ID = 'valid_template_otp_id';

      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          return: false,
          status_code: 412,
          message: 'Invalid Authentication, Check Authorization Key',
        }),
      });
      global.fetch = mockFetch;

      const result = await sendFast2SmsOtp({
        phone: '+919876543210',
        code: '123456',
      });

      expect(result.success).toBe(false);
      expect(result.error).toContain('Invalid Authentication');
    });
  });

  describe('3. sendOtp and verifyOtpAndLogin Flow with Fast2SMS', () => {
    it('when OTP_MOCK_ENABLED=true: returns mockCode "123456" without calling Fast2SMS', async () => {
      process.env.OTP_MOCK_ENABLED = 'true';
      const mockFetch = vi.fn();
      global.fetch = mockFetch;

      const testPhone = `+919111${Math.floor(100000 + Math.random() * 900000)}`;
      const result = await sendOtp(testPhone);

      expect(result.success).toBe(true);
      expect(result.mockCode).toBe('123456');
      expect(mockFetch).not.toHaveBeenCalled();

      // Clean up test entry
      await db.delete(otpCodes).where(eq(otpCodes.phone, testPhone));
    });

    it('when OTP_MOCK_ENABLED=false: calls Fast2SMS and saves random 6-digit code', async () => {
      process.env.OTP_MOCK_ENABLED = 'false';
      process.env.FAST2SMS_API_KEY = 'test_key';
      process.env.FAST2SMS_OTP_ID = 'test_otp_id';

      let dispatchedCode = '';
      const mockFetch = vi.fn().mockImplementation(async (_url, options) => {
        const body = JSON.parse(options.body);
        dispatchedCode = body.otp;
        return {
          ok: true,
          status: 200,
          json: async () => ({
            return: true,
            status_code: 200,
            request_id: 'req_test_123',
            message: 'OTP sent successfully',
          }),
        };
      });
      global.fetch = mockFetch;

      const testPhone = `+919222${Math.floor(100000 + Math.random() * 900000)}`;
      const sendResult = await sendOtp(testPhone);

      expect(sendResult.success).toBe(true);
      expect(sendResult.mockCode).toBeUndefined(); // Real SMS dispatched, no mock code exposed
      expect(mockFetch).toHaveBeenCalledTimes(1);
      expect(dispatchedCode.length).toBe(6);
      expect(dispatchedCode).not.toBe('123456'); // Real random code

      // Verify correct dispatched code logs in successfully
      const verifySuccess = await verifyOtpAndLogin(testPhone, dispatchedCode);
      expect(verifySuccess.success).toBe(true);
      expect(verifySuccess.user).toBeDefined();

      // Clean up test entry
      await db.delete(otpCodes).where(eq(otpCodes.phone, testPhone));
    });

    it('when OTP_MOCK_ENABLED=false: rejects mock code "123456" if not matching the generated code', async () => {
      process.env.OTP_MOCK_ENABLED = 'false';
      process.env.FAST2SMS_API_KEY = 'test_key';
      process.env.FAST2SMS_OTP_ID = 'test_otp_id';

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          return: true,
          status_code: 200,
          request_id: 'req_test_456',
          message: 'OTP sent successfully',
        }),
      });

      const testPhone = `+919333${Math.floor(100000 + Math.random() * 900000)}`;
      await sendOtp(testPhone);

      // Attempt verification with mock backdoor '123456'
      const verifyFail = await verifyOtpAndLogin(testPhone, '123456');
      expect(verifyFail.success).toBe(false);
      expect(verifyFail.error).toContain('Incorrect 6-digit code');

      // Clean up test entry
      await db.delete(otpCodes).where(eq(otpCodes.phone, testPhone));
    });
  });
});
