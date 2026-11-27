import crypto from 'node:crypto';
import { env } from '../../../config/env.js';
import { logger } from '../../../config/logger.js';
import type {
  IPaymentProvider,
  CreateCheckoutSessionParams,
  CheckoutSessionResult,
  CreateSetupSessionParams,
  SetupSessionResult,
} from './payment-provider.interface.js';

interface RazorpayOrderResponse {
  id: string;
  amount: number;
  currency: string;
  status: string;
}

interface RazorpayPaymentLinkResponse {
  id: string;
  short_url: string;
  status: string;
}

export function getRazorpayCredentials(): {
  keyId: string;
  keySecret: string;
  webhookSecret: string;
} {
  const keyId = (env.RAZORPAY_KEY_ID || env.VITE_RAZORPAY_KEY_ID).trim();
  const keySecret = (
    env.RAZORPAY_KEY_SECRET ||
    (env.PAYMENT_PROVIDER === 'razorpay' ? env.STRIPE_SECRET_KEY : '')
  ).trim();
  const webhookSecret = (
    env.RAZORPAY_WEBHOOK_SECRET ||
    (env.PAYMENT_PROVIDER === 'razorpay' ? env.STRIPE_WEBHOOK_SECRET : '')
  ).trim();

  return { keyId, keySecret, webhookSecret };
}

export function verifyRazorpaySignature(
  payload: string | Buffer,
  signature: string,
  secret: string,
): boolean {
  if (!secret || !signature) return false;
  const expected = crypto.createHmac('sha256', secret).update(payload).digest('hex');
  const expectedBuf = Buffer.from(expected, 'utf8');
  const sigBuf = Buffer.from(signature.trim(), 'utf8');
  if (expectedBuf.length !== sigBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, sigBuf);
}

export class RazorpayPaymentProvider implements IPaymentProvider {
  public async createCheckoutSession(
    params: CreateCheckoutSessionParams,
  ): Promise<CheckoutSessionResult> {
    const { keyId, keySecret } = getRazorpayCredentials();

    const isPlaceholderKeyId =
      !keyId || keyId === 'rzp_test_xxx' || keyId === 'rzp_test_xxxxxxxxxxxxx';

    if (isPlaceholderKeyId || !keySecret) {
      if (env.NODE_ENV === 'production') {
        throw new Error('Razorpay payment provider requires RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET');
      }
      logger.warn(
        { paymentId: params.paymentId, hasKeyId: !isPlaceholderKeyId, hasKeySecret: Boolean(keySecret) },
        'RAZORPAY_KEY_ID or RAZORPAY_KEY_SECRET is not configured; falling back to sandbox payment confirmation flow in non-production',
      );
      return {
        sessionId: `rzp_sandbox_${params.paymentId}_${Date.now()}`,
        checkoutUrl: `${env.CLIENT_URL}/payments/success?auction=${params.auctionId}&provider=razorpay&mock=true`,
        provider: 'razorpay',
        mode: 'mock',
        sandboxReason: isPlaceholderKeyId
          ? 'RAZORPAY_KEY_ID is not set in .env'
          : 'RAZORPAY_KEY_SECRET is not set in .env',
      };
    }

    const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const currency = (env.CURRENCY || 'INR').toUpperCase();
    const receipt = `nilami_${params.paymentId}_${params.attemptsCount}`.slice(0, 40);
    const notes = {
      auctionId: params.auctionId,
      paymentId: params.paymentId,
      buyerId: params.buyerId,
    };

    // Prefer Razorpay Orders + Standard Checkout modal for embedded UPI/Card/Netbanking flow
    try {
      const orderResponse = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: params.amount, // integer paise
          currency,
          receipt,
          notes,
        }),
      });

      if (orderResponse.ok) {
        const orderData = (await orderResponse.json()) as RazorpayOrderResponse;
        return {
          sessionId: orderData.id,
          checkoutUrl: `${env.CLIENT_URL}/payments/success?auction=${params.auctionId}&provider=razorpay`,
          provider: 'razorpay',
          mode: 'razorpay_order',
          razorpay: {
            keyId,
            orderId: orderData.id,
            amount: orderData.amount ?? params.amount,
            currency: orderData.currency || currency,
            name: 'Nilami Live Auctions',
            description: `Winning Lot: ${params.title}`.slice(0, 255),
            prefill: {
              name: params.buyerName || 'Nilami Buyer',
              email: params.buyerEmail,
            },
            notes,
          },
        };
      }

      const orderErrorText = await orderResponse.text();
      logger.warn(
        { status: orderResponse.status, body: orderErrorText.slice(0, 300), paymentId: params.paymentId },
        'Razorpay order creation returned non-2xx; trying Payment Links fallback',
      );
    } catch (err) {
      logger.warn(
        { err, paymentId: params.paymentId },
        'Razorpay order creation request threw; trying Payment Links fallback',
      );
    }

    const response = await fetch('https://api.razorpay.com/v1/payment_links', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: params.amount, // integer paise
        currency,
        description: `Nilami Auction Lot: ${params.title}`,
        reference_id: `${params.paymentId}_${params.attemptsCount}`,
        customer: {
          name: params.buyerName || 'Nilami Buyer',
          email: params.buyerEmail,
        },
        notify: {
          sms: false,
          email: false,
        },
        notes,
        callback_url: `${env.CLIENT_URL}/payments/success?auction=${params.auctionId}&provider=razorpay`,
        callback_method: 'get',
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      logger.error(
        { status: response.status, body: errorText.slice(0, 300), paymentId: params.paymentId },
        'Razorpay payment link creation failed',
      );
      if (env.NODE_ENV !== 'production') {
        return {
          sessionId: `rzp_fallback_${params.paymentId}_${Date.now()}`,
          checkoutUrl: `${env.CLIENT_URL}/payments/success?auction=${params.auctionId}&provider=razorpay&mock=true`,
          provider: 'razorpay',
          mode: 'mock',
          sandboxReason: `Razorpay API returned HTTP ${response.status}; verify RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in .env`,
        };
      }
      throw new Error(`Razorpay checkout failed (${response.status})`);
    }

    const data = (await response.json()) as RazorpayPaymentLinkResponse;
    return {
      sessionId: data.id,
      checkoutUrl:
        data.short_url ||
        `${env.CLIENT_URL}/payments/success?auction=${params.auctionId}&provider=razorpay`,
      provider: 'razorpay',
      mode: 'razorpay_link',
    };
  }

  public async createSetupSession(
    params: CreateSetupSessionParams,
  ): Promise<SetupSessionResult> {
    return {
      sessionId: `rzp_setup_${params.userId}_${Date.now()}`,
      setupUrl: `${env.CLIENT_URL}/settings/payments?setup=success&provider=razorpay`,
    };
  }
}
