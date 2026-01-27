const { getRestaurantPlan, isLimitExceeded } = require('../config/subscriptionPlans');

// Middleware to check menu item limit
async function checkMenuItemLimit(req, res, next) {
  try {
    const { restaurantSlug } = req.params;
    const prisma = req.app.locals.prisma;
    
    const restaurant = await prisma.restaurant.findUnique({
      where: { slug: restaurantSlug },
      include: {
        _count: {
          select: { menuItems: true }
        }
      }
    });
    
    if (!restaurant) {
      return res.status(404).json({ error: 'Restaurant not found' });
    }
    
    const plan = await getRestaurantPlan(restaurant);
    const currentCount = restaurant._count.menuItems;
    
    if (isLimitExceeded(plan, 'menuItems', currentCount)) {
      return res.status(403).json({
        error: 'Menu item limit reached',
        message: `Your ${plan.name} allows up to ${plan.limits.menuItems} menu items. Please upgrade to add more.`,
        currentCount,
        limit: plan.limits.menuItems,
        planId: plan.id
      });
    }
    
    req.restaurant = restaurant;
    req.plan = plan;
    next();
  } catch (error) {
    console.error('Error checking menu item limit:', error);
    res.status(500).json({ error: 'Failed to check subscription limits' });
  }
}

// Middleware to check QR code limit
async function checkQRCodeLimit(req, res, next) {
  try {
    const { restaurantSlug } = req.params;
    const prisma = req.app.locals.prisma;
    
    const restaurant = await prisma.restaurant.findUnique({
      where: { slug: restaurantSlug },
      include: {
        _count: {
          select: { tables: true }
        }
      }
    });
    
    if (!restaurant) {
      return res.status(404).json({ error: 'Restaurant not found' });
    }
    
    const plan = await getRestaurantPlan(restaurant);
    const currentCount = restaurant._count.tables;
    const requestedCount = req.body.count || 1;
    
    if (isLimitExceeded(plan, 'qrCodes', currentCount + requestedCount - 1)) {
      return res.status(403).json({
        error: 'QR code limit reached',
        message: `Your ${plan.name} allows up to ${plan.limits.qrCodes} QR codes. Please upgrade to add more.`,
        currentCount,
        limit: plan.limits.qrCodes,
        planId: plan.id
      });
    }
    
    req.restaurant = restaurant;
    req.plan = plan;
    next();
  } catch (error) {
    console.error('Error checking QR code limit:', error);
    res.status(500).json({ error: 'Failed to check subscription limits' });
  }
}

// Middleware to check employee limit
async function checkEmployeeLimit(req, res, next) {
  try {
    const { restaurantId } = req.body;
    const prisma = req.app.locals.prisma;
    
    const restaurant = await prisma.restaurant.findUnique({
      where: { id: restaurantId },
      include: {
        _count: {
          select: { members: true }
        }
      }
    });
    
    if (!restaurant) {
      return res.status(404).json({ error: 'Restaurant not found' });
    }
    
    const plan = await getRestaurantPlan(restaurant);
    const currentCount = restaurant._count.members - 1; // Exclude owner
    
    if (isLimitExceeded(plan, 'employees', currentCount)) {
      return res.status(403).json({
        error: 'Employee limit reached',
        message: `Your ${plan.name} allows up to ${plan.limits.employees} employees. Please upgrade to add more.`,
        currentCount,
        limit: plan.limits.employees,
        planId: plan.id
      });
    }
    
    req.restaurant = restaurant;
    req.plan = plan;
    next();
  } catch (error) {
    console.error('Error checking employee limit:', error);
    res.status(500).json({ error: 'Failed to check subscription limits' });
  }
}

// Middleware to check feature access
function checkFeatureAccess(feature) {
  return async (req, res, next) => {
    try {
      const restaurantId = req.params.restaurantId || req.body.restaurantId || req.query.restaurantId;
      const prisma = req.app.locals.prisma;
      
      const restaurant = await prisma.restaurant.findUnique({
        where: { id: restaurantId }
      });
      
      if (!restaurant) {
        return res.status(404).json({ error: 'Restaurant not found' });
      }
      
      const plan = await getRestaurantPlan(restaurant);
      
      if (!plan.limits[feature]) {
        return res.status(403).json({
          error: 'Feature not available',
          message: `${feature} is not available in your ${plan.name}. Please upgrade to access this feature.`,
          planId: plan.id
        });
      }
      
      req.restaurant = restaurant;
      req.plan = plan;
      next();
    } catch (error) {
      console.error('Error checking feature access:', error);
      res.status(500).json({ error: 'Failed to check feature access' });
    }
  };
}

module.exports = {
  checkMenuItemLimit,
  checkQRCodeLimit,
  checkEmployeeLimit,
  checkFeatureAccess
};
