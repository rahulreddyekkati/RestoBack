// Cash payment request endpoints
const express = require('express');
const router = express.Router();

/**
 * Create cash payment request (notifies admin)
 * POST /api/cash-payments/request
 */
router.post('/request', async (req, res) => {
  const { prisma, io } = req.app.locals;
  
  try {
    const { restaurantId, sessionId, tableNumber, amount } = req.body;

    if (!restaurantId || !sessionId || !tableNumber || !amount) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Create cash payment request
    const request = await prisma.cashPaymentRequest.create({
      data: {
        restaurantId,
        sessionId,
        tableNumber,
        amount,
        status: 'pending',
        notifiedAt: new Date()
      }
    });

    // Emit real-time notification to admin
    io.to(`restaurant:${restaurantId}`).emit('cash-payment-request', {
      requestId: request.id,
      tableNumber,
      amount,
      sessionId,
      timestamp: new Date()
    });

    console.log(`💵 Cash payment request: Table ${tableNumber} - ₹${amount}`);

    res.json({
      success: true,
      request,
      message: 'Admin has been notified'
    });

  } catch (error) {
    console.error('Error creating cash payment request:', error);
    res.status(500).json({ error: 'Failed to create payment request' });
  }
});

/**
 * Get pending cash payment requests for restaurant
 * GET /api/cash-payments/:restaurantId/pending
 */
router.get('/:restaurantId/pending', async (req, res) => {
  const { prisma } = req.app.locals;
  
  try {
    const { restaurantId } = req.params;

    const requests = await prisma.cashPaymentRequest.findMany({
      where: {
        restaurantId,
        status: 'pending'
      },
      orderBy: {
        createdAt: 'desc'
      }
    });

    res.json(requests);

  } catch (error) {
    console.error('Error fetching cash payment requests:', error);
    res.status(500).json({ error: 'Failed to fetch requests' });
  }
});

/**
 * Approve cash payment request
 * POST /api/cash-payments/:requestId/approve
 */
router.post('/:requestId/approve', async (req, res) => {
  const { prisma, io } = req.app.locals;
  
  try {
    const { requestId } = req.params;
    const { approvedBy } = req.body;

    const request = await prisma.cashPaymentRequest.update({
      where: { id: requestId },
      data: {
        status: 'approved',
        approvedAt: new Date(),
        approvedBy
      }
    });

    // Emit notification to customer
    io.to(`session:${request.sessionId}`).emit('cash-payment-approved', {
      requestId: request.id,
      tableNumber: request.tableNumber
    });

    res.json({
      success: true,
      request,
      message: 'Payment approved'
    });

  } catch (error) {
    console.error('Error approving cash payment:', error);
    res.status(500).json({ error: 'Failed to approve payment' });
  }
});

/**
 * Decline cash payment request
 * POST /api/cash-payments/:requestId/decline
 */
router.post('/:requestId/decline', async (req, res) => {
  const { prisma, io } = req.app.locals;
  
  try {
    const { requestId } = req.params;

    const request = await prisma.cashPaymentRequest.update({
      where: { id: requestId },
      data: {
        status: 'declined'
      }
    });

    // Emit notification to customer
    io.to(`session:${request.sessionId}`).emit('cash-payment-declined', {
      requestId: request.id,
      tableNumber: request.tableNumber
    });

    console.log(`❌ Cash payment declined: Table ${request.tableNumber}`);

    res.json({
      success: true,
      request,
      message: 'Payment request declined'
    });

  } catch (error) {
    console.error('Error declining cash payment:', error);
    res.status(500).json({ error: 'Failed to decline payment' });
  }
});

/**
 * Complete cash payment
 * POST /api/cash-payments/:requestId/complete
 */
router.post('/:requestId/complete', async (req, res) => {
  const { prisma } = req.app.locals;
  
  try {
    const { requestId } = req.params;

    const request = await prisma.cashPaymentRequest.update({
      where: { id: requestId },
      data: {
        status: 'completed'
      }
    });

    res.json({
      success: true,
      request,
      message: 'Payment completed'
    });

  } catch (error) {
    console.error('Error completing cash payment:', error);
    res.status(500).json({ error: 'Failed to complete payment' });
  }
});

module.exports = router;
