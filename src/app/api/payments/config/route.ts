import { NextResponse } from 'next/server';
import { isTestPaymentEnabled } from '@/server/payments/testPayment';

export async function GET() {
  return NextResponse.json(
    { testPayment: isTestPaymentEnabled() },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    }
  );
}
