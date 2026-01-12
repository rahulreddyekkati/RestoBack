import { loadStripe, Stripe, StripeElements } from '@stripe/stripe-js'

// Payment provider configuration
const PAYMENT_PROVIDER = import.meta.env.VITE_PAYMENT_PROVIDER || 'mock'
const STRIPE_KEY = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY
const RAZORPAY_KEY = import.meta.env.VITE_RAZORPAY_KEY_ID

// Initialize Stripe
let stripePromise: Promise<Stripe | null> | null = null
if (STRIPE_KEY && PAYMENT_PROVIDER === 'stripe') {
  stripePromise = loadStripe(STRIPE_KEY)
}

export interface PaymentIntentResponse {
  provider: string
  clientSecret?: string
  paymentIntentId?: string
  orderId?: string
  amount: number
  currency: string
  key?: string
}

export interface PaymentResult {
  success: boolean
  error?: string
  paymentId?: string
}

/**
 * Create a payment intent for order payment
 */
export async function createPaymentIntent(
  amount: number,
  currency: string,
  sessionId: string,
  restaurantId: string
): Promise<PaymentIntentResponse> {
  const response = await fetch('http://localhost:5001/api/payments/create-intent', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      amount,
      currency,
      sessionId,
      restaurantId
    })
  })

  if (!response.ok) {
    throw new Error('Failed to create payment intent')
  }

  return response.json()
}

/**
 * Process card payment with Stripe
 */
export async function processStripeCardPayment(
  clientSecret: string,
  cardElement: any
): Promise<PaymentResult> {
  try {
    if (!stripePromise) {
      throw new Error('Stripe not initialized')
    }

    const stripe = await stripePromise
    if (!stripe) {
      throw new Error('Failed to load Stripe')
    }

    const { error, paymentIntent } = await stripe.confirmCardPayment(clientSecret, {
      payment_method: {
        card: cardElement
      }
    })

    if (error) {
      return {
        success: false,
        error: error.message
      }
    }

    return {
      success: paymentIntent?.status === 'succeeded',
      paymentId: paymentIntent?.id
    }
  } catch (error: any) {
    return {
      success: false,
      error: error.message || 'Payment failed'
    }
  }
}

/**
 * Process payment with Razorpay (UPI, Cards, Net Banking, etc.)
 * Note: This function is used by the RazorpayCheckout component
 * The actual checkout is handled by the component which loads the Razorpay script
 */
export async function processRazorpayPayment(
  orderId: string,
  amount: number,
  currency: string = 'INR'
): Promise<PaymentResult> {
  // This is a placeholder - actual payment is handled by RazorpayCheckout component
  // which opens the Razorpay hosted checkout modal
  return new Promise((resolve) => {
    resolve({
      success: false,
      error: 'Use RazorpayCheckout component for payment processing'
    })
  })
}

/**
 * Process mock payment (for testing without API keys)
 */
export async function processMockPayment(
  paymentMethod: 'card' | 'upi' | 'cash',
  amount: number
): Promise<PaymentResult> {
  console.log('💳 Mock payment processing:', { paymentMethod, amount })
  
  // Simulate payment processing delay
  await new Promise(resolve => setTimeout(resolve, 2000))
  
  return {
    success: true,
    paymentId: `mock_payment_${Date.now()}`
  }
}

/**
 * Verify payment status
 */
export async function verifyPayment(
  paymentId: string,
  provider: string
): Promise<{ success: boolean; status: string }> {
  const response = await fetch('http://localhost:5001/api/payments/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ paymentId, provider })
  })

  if (!response.ok) {
    throw new Error('Failed to verify payment')
  }

  return response.json()
}

/**
 * Close session after successful payment
 */
export async function closeSession(
  sessionId: string,
  paymentMethod: string
): Promise<void> {
  const response = await fetch(`http://localhost:5001/api/sessions/${sessionId}/close`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ paymentMethod })
  })

  if (!response.ok) {
    throw new Error('Failed to close session')
  }
}

/**
 * Get Stripe instance for Elements
 */
export async function getStripe(): Promise<Stripe | null> {
  if (!stripePromise) {
    return null
  }
  return stripePromise
}

/**
 * Get payment provider
 */
export function getPaymentProvider(): string {
  return PAYMENT_PROVIDER
}
