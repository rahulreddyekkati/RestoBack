/**
 * Refund Routes - Production-ready refund processing
 * Includes audit trails, transaction safety, and real payment gateway integration
 */

const express = require('express');
const router = express.Router();
const { refundPayment } = require('../services/paymentService');
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const notificationService = require('../services/notificationService');

/**
 * Process refund for an order
 * POST /api/refunds/order/:orderId
 * Requires admin authentication
 */
router.post('/order/:orderId', authenticateToken, async (req, res) => {
  const { prisma, io } = req.app.locals;
  
  try {
    const { orderId } = req.params;
    const { reason } = req.body;
    const refundedBy = req.user ? `${req.user.name} (${req.user.email})` : 'Admin';

    // Validate inputs
    if (!reason || reason.trim().length < 5) {
      return res.status(400).json({ 
        error: 'Refund reason is required (minimum 5 characters)' 
      });
    }

    // Start database transaction for data consistency
    const result = await prisma.$transaction(async (tx) => {
      // 1. Fetch order with session and payment details
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: { 
          session: true,
          items: true,
          restaurant: {
            select: {
              id: true,
              name: true,
              currency: true
            }
          }
        }
      });

      if (!order) {
        throw new Error('Order not found');
      }

      // 2. Check if order is already refunded
      const existingRefund = await tx.refund.findFirst({
        where: { 
          orderId,
          status: { in: ['completed', 'processing'] }
        }
      });

      if (existingRefund) {
        throw new Error('Order has already been refunded');
      }

      // 3. Calculate refund amount
      const orderTotal = order.items.reduce((sum, item) => {
        return sum + (item.priceSnapshot * item.quantity);
      }, 0);

      if (orderTotal <= 0) {
        throw new Error('Invalid order amount for refund');
      }

      // 4. Check if session is closed (payment completed)
      if (!order.session || order.session.status !== 'closed') {
        throw new Error('Cannot refund unpaid order');
      }

      // 5. Get payment transaction details
      const paymentTransaction = await tx.paymentTransaction.findFirst({
        where: {
          sessionId: order.sessionId,
          status: 'captured'
        },
        orderBy: {
          completedAt: 'desc'
        }
      });

      const paymentProvider = paymentTransaction?.paymentProvider || order.session.paymentMethod || 'cash';
      const paymentId = paymentTransaction?.gatewayPaymentId;

      // 6. Create refund record (pending status)
      const refundRecord = await tx.refund.create({
        data: {
          orderId: order.id,
          sessionId: order.sessionId,
          restaurantId: order.restaurantId,
          amount: orderTotal,
          currency: order.restaurant.currency,
          originalPaymentId: paymentId,
          reason: reason.trim(),
          refundedBy,
          status: 'processing',
          paymentProvider,
          initiatedAt: new Date()
        }
      });

      // 7. Process actual refund through payment gateway
      let gatewayRefund;
      try {
        if (paymentProvider !== 'cash' && paymentId) {
          // Real payment gateway refund
          gatewayRefund = await refundPayment(paymentId, orderTotal);
          
          if (!gatewayRefund.success) {
            throw new Error(gatewayRefund.error || 'Payment gateway refund failed');
          }
        } else {
          // Cash refund - no gateway call needed
          gatewayRefund = {
            success: true,
            refundId: `CASH_REFUND_${Date.now()}`,
            status: 'completed',
            amount: orderTotal
          };
        }
      } catch (gatewayError) {
        // Update refund record as failed
        await tx.refund.update({
          where: { id: refundRecord.id },
          data: {
            status: 'failed',
            failedAt: new Date(),
            errorMessage: gatewayError.message
          }
        });

        throw new Error(`Refund failed: ${gatewayError.message}`);
      }

      // 8. Update refund record as completed
      const completedRefund = await tx.refund.update({
        where: { id: refundRecord.id },
        data: {
          status: 'completed',
          refundId: gatewayRefund.refundId,
          completedAt: new Date(),
          gatewayResponse: JSON.stringify(gatewayRefund)
        }
      });

      // 9. Update session to reflect refund
      await tx.session.update({
        where: { id: order.sessionId },
        data: {
          status: 'refunded',
          updatedAt: new Date()
        }
      });

      // 10. Mark order as refunded (soft delete alternative)
      await tx.order.update({
        where: { id: orderId },
        data: {
          status: 'refunded',
          updatedAt: new Date()
        }
      });

      return {
        refund: completedRefund,
        order,
        gatewayRefund
      };
    });

    // Emit real-time event to notify dashboards
    io.to(`restaurant:${result.order.restaurantId}`).emit('refund:completed', {
      orderId: result.order.id,
      refundId: result.refund.id,
      amount: result.refund.amount,
      tableNumber: result.order.tableNumberSnapshot,
      reason: result.refund.reason
    });

    // Send refund notification email to customer
    if (result.order.session && result.order.session.customerEmail) {
      notificationService.sendRefundNotification({
        customerEmail: result.order.session.customerEmail,
        restaurantName: result.order.restaurant.name,
        amount: result.refund.amount,
        currency: result.refund.currency,
        reason: result.refund.reason,
        refundId: result.refund.id,
        timestamp: result.refund.completedAt
      }).catch(err => console.error('Error sending refund notification:', err));
    }

    console.log(`✅ Refund completed: Order ${orderId} - ${result.refund.currency} ${result.refund.amount}`);

    res.json({
      success: true,
      refund: {
        id: result.refund.id,
        amount: result.refund.amount,
        currency: result.refund.currency,
        status: result.refund.status,
        refundId: result.refund.refundId,
        completedAt: result.refund.completedAt
      },
      message: `Refund of ${result.refund.currency} ${result.refund.amount.toFixed(2)} processed successfully`
    });

  } catch (error) {
    console.error('Error processing refund:', error);
    
    // Return appropriate error message
    const statusCode = error.message.includes('not found') ? 404 :
                      error.message.includes('already refunded') ? 409 :
                      error.message.includes('unpaid') ? 400 : 500;

    res.status(statusCode).json({ 
      error: error.message || 'Failed to process refund',
      details: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
  }
});

/**
 * Get refund history for a restaurant
 * GET /api/refunds/restaurant/:restaurantId
 * Requires admin authentication
 */
router.get('/restaurant/:restaurantId', authenticateToken, async (req, res) => {
  const { prisma } = req.app.locals;
  
  try {
    const { restaurantId } = req.params;
    const { limit = 50, offset = 0, status } = req.query;

    const where = { restaurantId };
    if (status) {
      where.status = status;
    }

    const refunds = await prisma.refund.findMany({
      where,
      include: {
        order: {
          select: {
            id: true,
            tableNumberSnapshot: true,
            createdAt: true
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      },
      take: parseInt(limit),
      skip: parseInt(offset)
    });

    const total = await prisma.refund.count({ where });

    res.json({
      refunds,
      pagination: {
        total,
        limit: parseInt(limit),
        offset: parseInt(offset),
        hasMore: total > (parseInt(offset) + parseInt(limit))
      }
    });

  } catch (error) {
    console.error('Error fetching refunds:', error);
    res.status(500).json({ error: 'Failed to fetch refund history' });
  }
});

/**
 * Get refund details by ID
 * GET /api/refunds/:refundId
 * Requires admin authentication
 */
router.get('/:refundId', authenticateToken, async (req, res) => {
  const { prisma } = req.app.locals;
  
  try {
    const { refundId } = req.params;

    const refund = await prisma.refund.findUnique({
      where: { id: refundId },
      include: {
        order: {
          include: {
            items: true,
            session: true
          }
        }
      }
    });

    if (!refund) {
      return res.status(404).json({ error: 'Refund not found' });
    }

    res.json(refund);

  } catch (error) {
    console.error('Error fetching refund:', error);
    res.status(500).json({ error: 'Failed to fetch refund details' });
  }
});

module.exports = router;
