'use client';

// src/hooks/useRazorpay.ts
//
// Drop-in hook for any Vite/React landing page and Next.js applications.
// Works with the multi-tenant Next.js backend.
//
// SETUP in your .env:
//   VITE_API_BASE_URL=https://backend.adxai.in
//   VITE_TENANT_ID=test

import { useState, useCallback } from "react";

const API_BASE_URL =
  (typeof process !== "undefined" && (process.env.NEXT_PUBLIC_API_BASE_URL || process.env.VITE_API_BASE_URL)) ||
  "https://backend.adxai.in";

const TENANT_ID =
  (typeof process !== "undefined" && (process.env.NEXT_PUBLIC_TENANT_ID || process.env.VITE_TENANT_ID)) ||
  "test";

export interface PaymentOptions {
  amount: number; // e.g. 1499 (Rupees)
  currency?: string;
  productName?: string;
  description?: string;
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  };
  notes?: Record<string, string>;
  themeColor?: string;
}

export interface PaymentResult {
  status: "success" | "failure";
  paymentId?: string;
  orderId?: string;
  error?: string;
}

interface RazorpaySuccessResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayErrorResponse {
  error?: {
    code?: string;
    description?: string;
    source?: string;
    step?: string;
    reason?: string;
  };
}

interface RazorpayInstance {
  open: () => void;
  on: (event: string, callback: (response: RazorpayErrorResponse) => void) => void;
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") {
      resolve(false);
      return;
    }
    if (document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]')) {
      resolve(true);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

/** Shared headers for all API calls — includes tenant identification */
function apiHeaders(): Record<string, string> {
  return {
    "Content-Type": "application/json",
    "x-tenant-id": TENANT_ID,
  };
}

export function useRazorpay() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const initiatePayment = useCallback(
    async (options: PaymentOptions): Promise<PaymentResult> => {
      setLoading(true);
      setError(null);

      try {
        // Check server-side payment config (`test_payment` env flag)
        let isTestPayment =
          typeof process !== "undefined" &&
          (process.env.NEXT_PUBLIC_test_payment?.trim().toLowerCase() === "true" ||
            process.env.NEXT_PUBLIC_TEST_PAYMENT?.trim().toLowerCase() === "true");

        try {
          const configRes = await fetch("/api/payments/config", { cache: "no-store" });
          if (configRes.ok) {
            const configData = await configRes.json();
            if (typeof configData?.testPayment === "boolean") {
              isTestPayment = configData.testPayment;
            }
          }
        } catch {
          // Fall back to standard Razorpay flow if config check fails
        }

        // If `test_payment=true`, bypass Razorpay redirect/checkout and mark order paid locally
        if (isTestPayment) {
          const localOrderRes = await fetch("/api/payments/create-order", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
          });

          if (!localOrderRes.ok) {
            const err = await localOrderRes.json().catch(() => ({ error: "Order creation failed" }));
            throw new Error(err.error || err.message || `HTTP ${localOrderRes.status}`);
          }

          const localOrder = await localOrderRes.json();
          const randomSuffix =
            typeof crypto !== "undefined" && "randomUUID" in crypto
              ? crypto.randomUUID().replace(/-/g, "").slice(0, 12)
              : `${Date.now()}`;
          const testPaymentId = `pay_test_${randomSuffix}`;

          const verifyRes = await fetch("/api/payments/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              razorpay_order_id: localOrder.orderId,
              razorpay_payment_id: testPaymentId,
              razorpay_signature: "test_payment_bypass",
              testPayment: true,
            }),
          });

          const verifyData = await verifyRes.json().catch(() => ({}));
          if (!verifyRes.ok || !verifyData.success) {
            throw new Error(verifyData.error || "Test payment verification failed");
          }

          setLoading(false);
          return {
            status: "success",
            paymentId: testPaymentId,
            orderId: localOrder.orderId,
          };
        }

        if (!TENANT_ID) {
          const msg = "VITE_TENANT_ID is not set. Add it to your .env file.";
          setError(msg);
          setLoading(false);
          return { status: "failure", error: msg };
        }

        // 1. Load Razorpay checkout script
        const scriptLoaded = await loadRazorpayScript();
        if (!scriptLoaded) throw new Error("Failed to load Razorpay SDK");

        // 2. Create order via the multi-tenant backend
        const orderRes = await fetch(`${API_BASE_URL}/api/razorpay/create-order`, {
          method: "POST",
          headers: apiHeaders(),
          body: JSON.stringify({
            amount: options.amount,
            currency: options.currency || "INR",
            notes: options.notes,
          }),
        });

        if (!orderRes.ok) {
          const err = await orderRes.json().catch(() => ({ error: "Request failed" }));
          throw new Error(err.error || err.message || `HTTP ${orderRes.status}`);
        }

        const order = await orderRes.json();

        // 3. Open Razorpay Checkout
        //    The backend returns keyId per tenant — no need to hardcode it
        return new Promise<PaymentResult>((resolve) => {
          const rzpOptions = {
            key: order.keyId, // Public key from backend (tenant-specific)
            amount: order.amount,
            currency: order.currency,
            name: options.productName || "CareerChecks",
            description: options.description || "Career Plan - ₹1,499",
            order_id: order.id,
            handler: async (response: RazorpaySuccessResponse) => {
              try {
                // 4. Verify payment signature via backend
                const verifyRes = await fetch(
                  `${API_BASE_URL}/api/razorpay/verify-payment`,
                  {
                    method: "POST",
                    headers: apiHeaders(),
                    body: JSON.stringify({
                      razorpay_order_id: response.razorpay_order_id,
                      razorpay_payment_id: response.razorpay_payment_id,
                      razorpay_signature: response.razorpay_signature,
                    }),
                  }
                );

                const result = await verifyRes.json();

                if (result.status === "success") {
                  // 5. Also sync with CareerChecks local session to upgrade student to paid plan
                  try {
                    await fetch('/api/payments/verify', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        razorpay_order_id: response.razorpay_order_id,
                        razorpay_payment_id: response.razorpay_payment_id,
                        razorpay_signature: response.razorpay_signature,
                        verifiedByTenant: true,
                      }),
                    });
                  } catch (syncErr) {
                    console.warn('Local account plan upgrade sync note:', syncErr);
                  }

                  resolve({
                    status: "success",
                    paymentId: result.paymentId || response.razorpay_payment_id,
                    orderId: result.orderId || response.razorpay_order_id,
                  });
                } else {
                  resolve({
                    status: "failure",
                    error: result.error || "Verification failed",
                  });
                }
              } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Verification request failed";
                resolve({
                  status: "failure",
                  error: errorMsg,
                });
              } finally {
                setLoading(false);
              }
            },
            prefill: options.prefill || {},
            theme: { color: options.themeColor || "#4f46e5" },
            modal: {
              ondismiss: () => {
                setLoading(false);
                resolve({
                  status: "failure",
                  error: "Payment cancelled by user",
                });
              },
            },
          };

          interface WindowWithRazorpay extends Window {
            Razorpay?: new (opts: typeof rzpOptions) => RazorpayInstance;
          }

          const RazorpayClass = (window as unknown as WindowWithRazorpay).Razorpay;
          if (!RazorpayClass) {
            resolve({ status: "failure", error: "Razorpay SDK not available" });
            return;
          }

          const rzp = new RazorpayClass(rzpOptions);
          rzp.on("payment.failed", (response: RazorpayErrorResponse) => {
            setLoading(false);
            resolve({
              status: "failure",
              error: response.error?.description || "Payment failed",
            });
          });
          rzp.open();
        });
      } catch (err: unknown) {
        setLoading(false);
        const errorMsg = err instanceof Error ? err.message : "Payment initiation failed";
        setError(errorMsg);
        return { status: "failure", error: errorMsg };
      }
    },
    []
  );

  return { initiatePayment, loading, error };
}
