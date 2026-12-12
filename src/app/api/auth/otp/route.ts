import { NextResponse } from 'next/server';
import { z } from 'zod';
import { eq } from 'drizzle-orm';
import { db } from '@/server/db/client';
import { users } from '@/server/db/schema/users';
import { sendOtp, verifyOtpAndLogin } from '@/server/auth/session';
import { signupDataSchema, SignupData } from '@/lib/auth/signupSchema';

const sendOtpSchema = z.object({
  phone: z.string().regex(/^\+?[1-9]\d{7,14}$/, 'Invalid phone number format'),
  signupData: signupDataSchema.optional(),
});

const verifyOtpSchema = z.object({
  phone: z.string().regex(/^\+?[1-9]\d{7,14}$/, 'Invalid phone number format'),
  code: z.string().length(6, 'OTP must be 6 digits'),
  signupData: signupDataSchema.optional(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const action = body.action;

    if (action === 'send') {
      const parsed = sendOtpSchema.safeParse(body);
      if (!parsed.success) {
        const firstSignupErr = parsed.error.issues.find((i) => i.path[0] === 'signupData')?.message;
        return NextResponse.json(
          {
            success: false,
            error:
              firstSignupErr ||
              'Please enter a valid WhatsApp number with country code (e.g. +91 98765 43210)',
          },
          { status: 400 }
        );
      }
      const [existingUser] = await db
        .select({ id: users.id, name: users.name })
        .from(users)
        .where(eq(users.phone, parsed.data.phone))
        .limit(1);

      if (parsed.data.signupData && existingUser) {
        return NextResponse.json(
          {
            success: false,
            alreadyExists: true,
            error: 'An account with this WhatsApp number already exists. Redirecting to sign in...',
          },
          { status: 409 }
        );
      }

      if (!parsed.data.signupData && !existingUser) {
        return NextResponse.json(
          {
            success: false,
            notRegistered: true,
            error: 'No account found with this WhatsApp number. Redirecting to sign up...',
          },
          { status: 404 }
        );
      }

      const otpRecipientName = parsed.data.signupData?.name || existingUser?.name || null;
      const result = await sendOtp(parsed.data.phone, otpRecipientName);
      if (!result.success) {
        return NextResponse.json(result, {
          status: result.rateLimited ? 429 : 502,
          headers:
            result.rateLimited && result.retryAfterSeconds
              ? { 'Retry-After': String(result.retryAfterSeconds) }
              : undefined,
        });
      }
      return NextResponse.json(result);
    }

    if (action === 'verify') {
      const parsed = verifyOtpSchema.safeParse(body);
      if (!parsed.success) {
        const firstSignupErr = parsed.error.issues.find((i) => i.path[0] === 'signupData')?.message;
        return NextResponse.json(
          { success: false, error: firstSignupErr || 'Please enter a valid 6-digit code' },
          { status: 400 }
        );
      }
      const signupPayload: SignupData | undefined = parsed.data.signupData;
      const result = await verifyOtpAndLogin(parsed.data.phone, parsed.data.code, signupPayload);
      if (!result.success) {
        return NextResponse.json(result, { status: 400 });
      }
      return NextResponse.json(result);
    }

    return NextResponse.json({ success: false, error: 'Invalid action' }, { status: 400 });
  } catch (error) {
    console.error('OTP API error:', error);
    return NextResponse.json({ success: false, error: 'Failed to process OTP request' }, { status: 500 });
  }
}
