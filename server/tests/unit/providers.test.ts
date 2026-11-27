import crypto from 'node:crypto';
import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  RazorpayPaymentProvider,
  verifyRazorpaySignature,
} from '../../src/modules/payments/providers/razorpay.provider.js';
import { env } from '../../src/config/env.js';
import { S3StorageProvider } from '../../src/lib/storage/s3.storage.js';

describe('Cloud Storage & Razorpay Provider Unit Checks', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('verifies valid and rejects invalid Razorpay HMAC-SHA256 signatures', () => {
    const secret = 'rzp_test_secret_24chars00';
    const payload = 'order_test123|pay_test456';
    const validSig = crypto.createHmac('sha256', secret).update(payload).digest('hex');

    expect(verifyRazorpaySignature(payload, validSig, secret)).toBe(true);
    expect(verifyRazorpaySignature(payload, '0'.repeat(validSig.length), secret)).toBe(false);
    expect(verifyRazorpaySignature(payload, validSig, 'wrong_secret')).toBe(false);
  });

  it('creates a Razorpay Order for Standard Checkout when RAZORPAY_KEY_ID & secret are configured', async () => {
    const origKeyId = env.RAZORPAY_KEY_ID;
    const origKeySecret = env.RAZORPAY_KEY_SECRET;
    env.RAZORPAY_KEY_ID = 'rzp_test_unit123456';
    env.RAZORPAY_KEY_SECRET = 'unit_secret_24chars_0000';

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          id: 'order_unit_987654',
          amount: 250000,
          currency: 'INR',
          status: 'created',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    try {
      const provider = new RazorpayPaymentProvider();
      const result = await provider.createCheckoutSession({
        auctionId: 'auc_123',
        paymentId: 'pay_123',
        title: 'Vintage Rolex',
        amount: 250000,
        buyerId: 'buyer_123',
        buyerEmail: 'buyer@nilami.local',
        buyerName: 'Buyer One',
        attemptsCount: 0,
      });

      expect(fetchSpy).toHaveBeenCalledWith(
        'https://api.razorpay.com/v1/orders',
        expect.objectContaining({ method: 'POST' }),
      );
      expect(result.mode).toBe('razorpay_order');
      expect(result.sessionId).toBe('order_unit_987654');
      expect(result.razorpay?.orderId).toBe('order_unit_987654');
      expect(result.razorpay?.keyId).toBe('rzp_test_unit123456');
      expect(result.razorpay?.amount).toBe(250000);
    } finally {
      env.RAZORPAY_KEY_ID = origKeyId;
      env.RAZORPAY_KEY_SECRET = origKeySecret;
    }
  });

  it('falls back to sandbox confirmation flow with diagnostic reason when RAZORPAY_KEY_ID is missing', async () => {
    const origKeyId = env.RAZORPAY_KEY_ID;
    const origViteKeyId = env.VITE_RAZORPAY_KEY_ID;
    env.RAZORPAY_KEY_ID = '';
    env.VITE_RAZORPAY_KEY_ID = '';

    try {
      const provider = new RazorpayPaymentProvider();
      const result = await provider.createCheckoutSession({
        auctionId: 'auc_123',
        paymentId: 'pay_123',
        title: 'Vintage Rolex',
        amount: 250000,
        buyerId: 'buyer_123',
        buyerEmail: 'buyer@nilami.local',
        buyerName: 'Buyer One',
        attemptsCount: 0,
      });

      expect(result.mode).toBe('mock');
      expect(result.checkoutUrl).toContain('mock=true');
      expect(result.sandboxReason).toContain('RAZORPAY_KEY_ID');
    } finally {
      env.RAZORPAY_KEY_ID = origKeyId;
      env.VITE_RAZORPAY_KEY_ID = origViteKeyId;
    }
  });

  it('constructs S3 provider safely and falls back in test mode when bucket is placeholder', async () => {
    const s3 = new S3StorageProvider();
    // 1x1 valid PNG pixel buffer
    const tinyPng = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      'base64',
    );
    const result = await s3.upload(tinyPng, 'pixel.png', 'image/png');
    expect(result.url).toMatch(/^\/uploads\/.+\.webp$/);
    await s3.delete(result.publicId);
  });
});
