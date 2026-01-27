/**
 * Authentication and Authorization Middleware
 * Ensures only authorized users can access protected endpoints
 */

const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';

/**
 * Verify JWT token and attach user to request
 */
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid or expired token' });
    }
    req.user = user;
    next();
  });
};

/**
 * Verify user has admin role for the restaurant
 */
const requireAdmin = async (req, res, next) => {
  const { prisma } = req.app.locals;
  
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  try {
    const { restaurantId } = req.params.restaurantId 
      ? req.params 
      : req.body;

    if (!restaurantId) {
      return res.status(400).json({ error: 'Restaurant ID required' });
    }

    // Check if user is admin/owner of this restaurant
    const membership = await prisma.restaurantMember.findFirst({
      where: {
        userId: req.user.id,
        restaurantId: restaurantId,
        role: {
          in: ['OWNER', 'MANAGER']
        }
      }
    });

    if (!membership) {
      return res.status(403).json({ error: 'Admin access required for this restaurant' });
    }

    req.restaurantMembership = membership;
    next();
  } catch (error) {
    console.error('Error checking admin access:', error);
    res.status(500).json({ error: 'Failed to verify permissions' });
  }
};

/**
 * Verify kitchen PIN for kitchen access
 */
const verifyKitchenPin = async (req, res, next) => {
  const { prisma } = req.app.locals;
  const bcrypt = require('bcryptjs');
  
  try {
    const { restaurantId, pin } = req.body;

    if (!restaurantId || !pin) {
      return res.status(400).json({ error: 'Restaurant ID and PIN required' });
    }

    const restaurant = await prisma.restaurant.findUnique({
      where: { id: restaurantId },
      select: { kitchenPinHash: true }
    });

    if (!restaurant || !restaurant.kitchenPinHash) {
      return res.status(403).json({ error: 'Kitchen access not configured' });
    }

    const isValid = await bcrypt.compare(pin, restaurant.kitchenPinHash);

    if (!isValid) {
      return res.status(403).json({ error: 'Invalid kitchen PIN' });
    }

    req.kitchenAccess = { restaurantId };
    next();
  } catch (error) {
    console.error('Error verifying kitchen PIN:', error);
    res.status(500).json({ error: 'Failed to verify PIN' });
  }
};

/**
 * Generate JWT token for user
 */
const generateToken = (user) => {
  return jwt.sign(
    { 
      id: user.id, 
      email: user.email,
      name: user.name 
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
};

/**
 * Optional authentication - attaches user if token present, but doesn't require it
 */
const optionalAuth = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return next();
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (!err) {
      req.user = user;
    }
    next();
  });
};

module.exports = {
  authenticateToken,
  requireAdmin,
  verifyKitchenPin,
  generateToken,
  optionalAuth,
  JWT_SECRET
};
