// Subscription management endpoints
const express = require('express');
const router = express.Router();

/**
 * Activate subscription after payment
 * POST /api/subscriptions/activate
 */
router.post('/activate', async (req, res) => {
  const { prisma } = req.app.locals;
  
  try {
    const { userId, restaurantId, planId, paymentId, couponCode } = req.body;

    if (!userId || !restaurantId || !planId || !paymentId) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Get plan details
    const plans = {
      'basic-monthly': { priceINR: 499, priceUSD: 6 },
      'pro-monthly': { priceINR: 799, priceUSD: 10 },
      'enterprise-monthly': { priceINR: 1299, priceUSD: 16 }
    };

    const plan = plans[planId];
    if (!plan) {
      return res.status(400).json({ error: 'Invalid plan' });
    }

    // Calculate expiry date (30 days from now)
    const expiryDate = new Date();
    expiryDate.setDate(expiryDate.getDate() + 30);

    // Create subscription record
    const subscription = await prisma.subscription.create({
      data: {
        restaurantId,
        userId,
        planId,
        status: 'active',
        amount: plan.priceINR,
        currency: 'INR',
        couponCode: couponCode || null,
        paymentId,
        paymentProvider: 'razorpay',
        startDate: new Date(),
        expiryDate
      }
    });

    // Update restaurant subscription status
    await prisma.restaurant.update({
      where: { id: restaurantId },
      data: {
        subscriptionId: subscription.id,
        subscriptionStatus: 'active',
        subscriptionPlan: planId,
        subscriptionStartedAt: new Date(),
        subscriptionExpiresAt: expiryDate
      }
    });

    res.json({
      success: true,
      subscription,
      message: 'Subscription activated successfully'
    });

  } catch (error) {
    console.error('Error activating subscription:', error);
    res.status(500).json({ error: 'Failed to activate subscription' });
  }
});

/**
 * Get subscription status
 * GET /api/subscriptions/:restaurantId
 */
router.get('/:restaurantId', async (req, res) => {
  const { prisma } = req.app.locals;
  
  try {
    const { restaurantId } = req.params;

    const subscription = await prisma.subscription.findFirst({
      where: {
        restaurantId,
        status: 'active'
      },
      orderBy: {
        createdAt: 'desc'
      }
    });

    if (!subscription) {
      return res.json({ subscription: null, status: 'inactive' });
    }

    // Check if expired
    const now = new Date();
    if (subscription.expiryDate < now) {
      await prisma.subscription.update({
        where: { id: subscription.id },
        data: { status: 'expired' }
      });

      await prisma.restaurant.update({
        where: { id: restaurantId },
        data: { subscriptionStatus: 'expired' }
      });

      return res.json({ subscription, status: 'expired' });
    }

    res.json({ subscription, status: 'active' });

  } catch (error) {
    console.error('Error fetching subscription:', error);
    res.status(500).json({ error: 'Failed to fetch subscription' });
  }
});

/**
 * Cancel subscription
 * POST /api/subscriptions/:subscriptionId/cancel
 */
router.post('/:subscriptionId/cancel', async (req, res) => {
  const { prisma } = req.app.locals;
  
  try {
    const { subscriptionId } = req.params;

    const subscription = await prisma.subscription.update({
      where: { id: subscriptionId },
      data: {
        status: 'canceled',
        canceledAt: new Date()
      }
    });

    await prisma.restaurant.update({
      where: { id: subscription.restaurantId },
      data: { subscriptionStatus: 'canceled' }
    });

    res.json({
      success: true,
      message: 'Subscription canceled successfully'
    });

  } catch (error) {
    console.error('Error canceling subscription:', error);
    res.status(500).json({ error: 'Failed to cancel subscription' });
  }
});

module.exports = router;
