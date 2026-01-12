const Stripe = require('stripe');
const Razorpay = require('razorpay');

// Initialize payment providers
let stripe = null;
let razorpay = null;

// Payment provider configuration
const PAYMENT_PROVIDER = process.env.PAYMENT_PROVIDER || 'mock'; // stripe, razorpay, or mock

// Initialize Stripe
if (process.env.STRIPE_SECRET_KEY && PAYMENT_PROVIDER === 'stripe') {
  stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  console.log('✅ Stripe initialized');
} else {
  console.log('⚠️  Stripe not configured - using mock mode');
}

// Initialize Razorpay
if (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET && PAYMENT_PROVIDER === 'razorpay') {
  razorpay = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET
  });
  console.log('✅ Razorpay initialized');
} else {
  console.log('⚠️  Razorpay not configured - using mock mode');
}

/**
 * Create a payment intent for order payment
 */
async function createPaymentIntent(amount, currency = 'usd', metadata = {}) {
  try {
    if (PAYMENT_PROVIDER === 'stripe' && stripe) {
      // Stripe Payment Intent
      const paymentIntent = await stripe.paymentIntents.create({
        amount: Math.round(amount * 100), // Convert to cents
        currency: currency,
        metadata: metadata,
        automatic_payment_methods: {
          enabled: true,
        },
      });

      return {
        provider: 'stripe',
        clientSecret: paymentIntent.client_secret,
        paymentIntentId: paymentIntent.id,
        amount: amount,
        currency: currency
      };
    } else if (PAYMENT_PROVIDER === 'razorpay' && razorpay) {
      // Razorpay Order
      const order = await razorpay.orders.create({
        amount: Math.round(amount * 100), // Convert to paise
        currency: currency.toUpperCase(),
        receipt: `receipt_${Date.now()}`,
        notes: metadata
      });

      return {
        provider: 'razorpay',
        orderId: order.id,
        amount: amount,
        currency: currency,
        key: process.env.RAZORPAY_KEY_ID
      };
    } else {
      // Mock mode - simulate payment intent
      console.log('💳 Mock payment intent created:', { amount, currency, metadata });
      return {
        provider: 'mock',
        clientSecret: `mock_secret_${Date.now()}`,
        paymentIntentId: `mock_pi_${Date.now()}`,
        amount: amount,
        currency: currency
      };
    }
  } catch (error) {
    console.error('Error creating payment intent:', error);
    throw new Error('Failed to create payment intent');
  }
}

/**
 * Verify payment (for webhook or manual verification)
 */
async function verifyPayment(paymentId, provider = PAYMENT_PROVIDER) {
  try {
    if (provider === 'stripe' && stripe) {
      const paymentIntent = await stripe.paymentIntents.retrieve(paymentId);
      return {
        success: paymentIntent.status === 'succeeded',
        status: paymentIntent.status,
        amount: paymentIntent.amount / 100,
        currency: paymentIntent.currency
      };
    } else if (provider === 'razorpay' && razorpay) {
      const payment = await razorpay.payments.fetch(paymentId);
      return {
        success: payment.status === 'captured',
        status: payment.status,
        amount: payment.amount / 100,
        currency: payment.currency
      };
    } else {
      // Mock mode - always return success
      console.log('💳 Mock payment verified:', paymentId);
      return {
        success: true,
        status: 'succeeded',
        amount: 0,
        currency: 'usd'
      };
    }
  } catch (error) {
    console.error('Error verifying payment:', error);
    return {
      success: false,
      status: 'failed',
      error: error.message
    };
  }
}

/**
 * Create a subscription for restaurant
 */
async function createSubscription(customerId, priceId, metadata = {}) {
  try {
    if (PAYMENT_PROVIDER === 'stripe' && stripe) {
      const subscription = await stripe.subscriptions.create({
        customer: customerId,
        items: [{ price: priceId }],
        metadata: metadata,
        payment_behavior: 'default_incomplete',
        payment_settings: { save_default_payment_method: 'on_subscription' },
        expand: ['latest_invoice.payment_intent'],
      });

      return {
        provider: 'stripe',
        subscriptionId: subscription.id,
        clientSecret: subscription.latest_invoice.payment_intent.client_secret,
        status: subscription.status
      };
    } else if (PAYMENT_PROVIDER === 'razorpay' && razorpay) {
      // Razorpay Subscription
      const subscription = await razorpay.subscriptions.create({
        plan_id: priceId,
        customer_notify: 1,
        total_count: 12, // 12 months
        notes: metadata
      });

      return {
        provider: 'razorpay',
        subscriptionId: subscription.id,
        status: subscription.status
      };
    } else {
      // Mock mode
      console.log('💳 Mock subscription created:', { customerId, priceId, metadata });
      return {
        provider: 'mock',
        subscriptionId: `mock_sub_${Date.now()}`,
        status: 'active'
      };
    }
  } catch (error) {
    console.error('Error creating subscription:', error);
    throw new Error('Failed to create subscription');
  }
}

/**
 * Create a customer
 */
async function createCustomer(email, name, metadata = {}) {
  try {
    if (PAYMENT_PROVIDER === 'stripe' && stripe) {
      const customer = await stripe.customers.create({
        email: email,
        name: name,
        metadata: metadata
      });

      return {
        provider: 'stripe',
        customerId: customer.id,
        email: customer.email
      };
    } else if (PAYMENT_PROVIDER === 'razorpay' && razorpay) {
      const customer = await razorpay.customers.create({
        email: email,
        name: name,
        notes: metadata
      });

      return {
        provider: 'razorpay',
        customerId: customer.id,
        email: customer.email
      };
    } else {
      // Mock mode
      console.log('💳 Mock customer created:', { email, name, metadata });
      return {
        provider: 'mock',
        customerId: `mock_cus_${Date.now()}`,
        email: email
      };
    }
  } catch (error) {
    console.error('Error creating customer:', error);
    throw new Error('Failed to create customer');
  }
}

/**
 * Cancel a subscription
 */
async function cancelSubscription(subscriptionId) {
  try {
    if (PAYMENT_PROVIDER === 'stripe' && stripe) {
      const subscription = await stripe.subscriptions.cancel(subscriptionId);
      return {
        success: true,
        status: subscription.status
      };
    } else if (PAYMENT_PROVIDER === 'razorpay' && razorpay) {
      const subscription = await razorpay.subscriptions.cancel(subscriptionId);
      return {
        success: true,
        status: subscription.status
      };
    } else {
      // Mock mode
      console.log('💳 Mock subscription cancelled:', subscriptionId);
      return {
        success: true,
        status: 'canceled'
      };
    }
  } catch (error) {
    console.error('Error cancelling subscription:', error);
    throw new Error('Failed to cancel subscription');
  }
}

/**
 * Refund a payment
 */
async function refundPayment(paymentId, amount = null) {
  try {
    if (PAYMENT_PROVIDER === 'stripe' && stripe) {
      const refund = await stripe.refunds.create({
        payment_intent: paymentId,
        amount: amount ? Math.round(amount * 100) : undefined
      });

      return {
        success: true,
        refundId: refund.id,
        status: refund.status,
        amount: refund.amount / 100
      };
    } else if (PAYMENT_PROVIDER === 'razorpay' && razorpay) {
      const refund = await razorpay.payments.refund(paymentId, {
        amount: amount ? Math.round(amount * 100) : undefined
      });

      return {
        success: true,
        refundId: refund.id,
        status: refund.status,
        amount: refund.amount / 100
      };
    } else {
      // Mock mode
      console.log('💳 Mock refund processed:', { paymentId, amount });
      return {
        success: true,
        refundId: `mock_refund_${Date.now()}`,
        status: 'succeeded',
        amount: amount || 0
      };
    }
  } catch (error) {
    console.error('Error processing refund:', error);
    throw new Error('Failed to process refund');
  }
}

module.exports = {
  createPaymentIntent,
  verifyPayment,
  createSubscription,
  createCustomer,
  cancelSubscription,
  refundPayment,
  PAYMENT_PROVIDER,
  stripe,
  razorpay
};
