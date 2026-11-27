export interface CreateCheckoutSessionParams {
  auctionId: string;
  paymentId: string;
  title: string;
  amount: number; // in integer paise
  buyerId: string;
  buyerEmail: string;
  buyerName?: string;
  attemptsCount: number;
}

export interface RazorpayOrderCheckoutData {
  keyId: string;
  orderId: string;
  amount: number; // in integer paise
  currency: string;
  name: string;
  description: string;
  prefill: {
    name: string;
    email: string;
  };
  notes: Record<string, string>;
}

export interface CheckoutSessionResult {
  sessionId: string;
  checkoutUrl: string;
  provider?: 'stripe' | 'razorpay' | 'mock';
  mode?: 'razorpay_order' | 'razorpay_link' | 'stripe_checkout' | 'mock';
  razorpay?: RazorpayOrderCheckoutData;
  sandboxReason?: string;
}

export interface CreateSetupSessionParams {
  userId: string;
  email: string;
  name?: string;
}

export interface SetupSessionResult {
  sessionId: string;
  setupUrl: string;
}

export interface IPaymentProvider {
  createCheckoutSession(params: CreateCheckoutSessionParams): Promise<CheckoutSessionResult>;
  createSetupSession(params: CreateSetupSessionParams): Promise<SetupSessionResult>;
}
