import { apiClient, type CheckoutSessionResponse } from '../api/client.js';

interface RazorpayHandlerResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

interface RazorpayFailedResponse {
  error?: {
    description?: string;
    reason?: string;
  };
}

interface RazorpayCheckoutOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  image?: string;
  order_id: string;
  prefill?: {
    name?: string;
    email?: string;
  };
  notes?: Record<string, string>;
  theme?: {
    color?: string;
  };
  handler: (response: RazorpayHandlerResponse) => void | Promise<void>;
  modal?: {
    ondismiss?: () => void;
  };
}

interface RazorpayInstance {
  open: () => void;
  on: (event: string, cb: (resp: RazorpayFailedResponse) => void) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayCheckoutOptions) => RazorpayInstance;
  }
}

let scriptLoadPromise: Promise<void> | null = null;

export function loadRazorpayScript(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Razorpay checkout requires a browser environment'));
  }
  if (window.Razorpay) {
    return Promise.resolve();
  }
  if (scriptLoadPromise) {
    return scriptLoadPromise;
  }

  scriptLoadPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]',
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener(
        'error',
        () => {
          scriptLoadPromise = null;
          reject(new Error('Failed to load Razorpay Checkout SDK'));
        },
        { once: true },
      );
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      scriptLoadPromise = null;
      reject(new Error('Failed to load Razorpay Checkout SDK'));
    };
    document.head.appendChild(script);
  });

  return scriptLoadPromise;
}

export interface StartAuctionCheckoutCallbacks {
  onSuccessPath: (path: string) => void;
  onError: (message: string) => void;
  onSettled?: () => void;
}

/**
 * Initiates verified escrow checkout for a won auction.
 * Launches the embedded Razorpay Checkout modal when an Order payload is returned,
 * or redirects to hosted checkout / sandbox confirmation URLs otherwise.
 */
export async function startAuctionCheckout(
  auctionId: string,
  callbacks: StartAuctionCheckoutCallbacks,
): Promise<void> {
  try {
    const session: CheckoutSessionResponse = await apiClient.createCheckoutSession(auctionId);

    if (session.mode === 'razorpay_order' && session.razorpay) {
      await loadRazorpayScript();
      const RazorpayCtor = window.Razorpay;
      if (!RazorpayCtor) {
        throw new Error('Razorpay SDK unavailable after load');
      }

      const rzp = new RazorpayCtor({
        key: session.razorpay.keyId,
        amount: session.razorpay.amount,
        currency: session.razorpay.currency,
        name: session.razorpay.name,
        description: session.razorpay.description,
        image: `${window.location.origin}/favicon.svg`,
        order_id: session.razorpay.orderId,
        prefill: session.razorpay.prefill,
        notes: session.razorpay.notes,
        theme: {
          color: '#3F5F4B',
        },
        handler: async (response) => {
          try {
            await apiClient.verifyRazorpayPayment(auctionId, {
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_signature: response.razorpay_signature,
            });
            callbacks.onSuccessPath(`/payments/success?auction=${encodeURIComponent(auctionId)}&provider=razorpay`);
          } catch (err) {
            callbacks.onError(
              err instanceof Error
                ? err.message
                : 'Payment received, awaiting Razorpay webhook confirmation.',
            );
          } finally {
            callbacks.onSettled?.();
          }
        },
        modal: {
          ondismiss: () => {
            callbacks.onSettled?.();
          },
        },
      });

      rzp.on('payment.failed', (resp) => {
        callbacks.onError(resp.error?.description || 'Razorpay payment failed. Please try again.');
        callbacks.onSettled?.();
      });

      rzp.open();
      return;
    }

    if (session.checkoutUrl) {
      let targetUrl = session.checkoutUrl;
      if (session.sandboxReason && targetUrl.includes('mock=true')) {
        const sep = targetUrl.includes('?') ? '&' : '?';
        targetUrl = `${targetUrl}${sep}reason=${encodeURIComponent(session.sandboxReason)}`;
      }
      window.location.href = targetUrl;
      return;
    }

    callbacks.onError('Checkout URL unavailable. Please try again.');
    callbacks.onSettled?.();
  } catch (err) {
    callbacks.onError(
      err instanceof Error ? err.message : 'Failed to initiate checkout. Please try again.',
    );
    callbacks.onSettled?.();
  }
}
