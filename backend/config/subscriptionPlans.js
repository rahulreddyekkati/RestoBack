// Subscription Plan Configuration

const SUBSCRIPTION_PLANS = {
  free: {
    id: 'free',
    name: 'Free Plan',
    price: 0,
    currency: 'INR',
    limits: {
      menuItems: 8,
      qrCodes: 4,
      billing: false,
      kitchenDashboard: false,
      employees: 3,
      analytics: false,
      customization: true
    },
    features: [
      '8 menu items',
      '4 QR codes',
      'Basic menu display',
      'Order management',
      'Up to 3 employees',
      'Menu customization',
      'No billing integration',
      'No kitchen dashboard'
    ]
  },
  basic: {
    id: 'basic-monthly',
    name: 'Basic Plan',
    price: 499,
    currency: 'INR',
    interval: 'monthly',
    limits: {
      menuItems: 50,
      qrCodes: 20,
      billing: true,
      kitchenDashboard: true,
      employees: 3,
      analytics: true,
      customization: false
    },
    features: [
      '50 menu items',
      '20 QR codes',
      'Online billing',
      'Kitchen dashboard',
      'Up to 3 employees',
      'Basic analytics',
      'Email support'
    ]
  },
  pro: {
    id: 'pro-monthly',
    name: 'Pro Plan',
    price: 999,
    currency: 'INR',
    interval: 'monthly',
    limits: {
      menuItems: 200,
      qrCodes: 100,
      billing: true,
      kitchenDashboard: true,
      employees: 10,
      analytics: true,
      customization: true
    },
    features: [
      '200 menu items',
      '100 QR codes',
      'Online billing',
      'Kitchen dashboard',
      'Up to 10 employees',
      'Advanced analytics',
      'Menu customization',
      'Priority support'
    ]
  },
  enterprise: {
    id: 'enterprise-monthly',
    name: 'Enterprise Plan',
    price: 2499,
    currency: 'INR',
    interval: 'monthly',
    limits: {
      menuItems: -1, // Unlimited
      qrCodes: -1, // Unlimited
      billing: true,
      kitchenDashboard: true,
      employees: -1, // Unlimited
      analytics: true,
      customization: true
    },
    features: [
      'Unlimited menu items',
      'Unlimited QR codes',
      'Online billing',
      'Kitchen dashboard',
      'Unlimited employees',
      'Advanced analytics',
      'Full customization',
      'Dedicated support',
      'Custom integrations'
    ]
  }
};

// Get plan by ID
function getPlan(planId) {
  if (!planId || planId === 'free') {
    return SUBSCRIPTION_PLANS.free;
  }
  
  const plan = Object.values(SUBSCRIPTION_PLANS).find(p => p.id === planId);
  return plan || SUBSCRIPTION_PLANS.free;
}

// Check if limit is exceeded
function isLimitExceeded(plan, limitType, currentCount) {
  const limit = plan.limits[limitType];
  
  // -1 means unlimited
  if (limit === -1) return false;
  
  return currentCount >= limit;
}

// Get current plan for restaurant
async function getRestaurantPlan(restaurant) {
  if (!restaurant.subscriptionPlan || restaurant.subscriptionStatus !== 'active') {
    return SUBSCRIPTION_PLANS.free;
  }
  
  return getPlan(restaurant.subscriptionPlan);
}

module.exports = {
  SUBSCRIPTION_PLANS,
  getPlan,
  isLimitExceeded,
  getRestaurantPlan
};
