// Subscription plans and pricing

export interface SubscriptionPlan {
  id: string
  name: string
  priceINR: number
  priceUSD: number
  interval: 'month' | 'year'
  features: string[]
  popular?: boolean
  availableIn?: string[] // Countries where this plan is available
}

export const SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  {
    id: 'basic-monthly',
    name: 'Basic',
    priceINR: 499,
    priceUSD: 29,
    interval: 'month',
    availableIn: ['IN', 'USA', 'Canada', 'UK', 'Australia'], // Available in all countries
    features: [
      'Up to 10 tables',
      'Basic menu management',
      'Order tracking',
      'Email support'
    ]
  },
  {
    id: 'pro-monthly',
    name: 'Pro',
    priceINR: 799,
    priceUSD: 79,
    interval: 'month',
    popular: true,
    availableIn: ['IN', 'USA', 'Canada', 'UK', 'Australia'], // Available in all countries
    features: [
      'Up to 50 tables',
      'Advanced menu management',
      'Real-time order tracking',
      'Analytics dashboard',
      'Priority support',
      'Custom branding'
    ]
  },
  {
    id: 'enterprise-monthly',
    name: 'Enterprise',
    priceINR: 1299,
    priceUSD: 129,
    interval: 'month',
    availableIn: ['IN'], // Only available in India
    features: [
      'Unlimited tables',
      'Multi-location support',
      'Advanced analytics',
      'API access',
      'Dedicated support',
      'Custom integrations',
      'White-label solution'
    ]
  }
]

/**
 * Get plans available for a specific country
 */
export function getPlansForCountry(countryCode: string): SubscriptionPlan[] {
  return SUBSCRIPTION_PLANS.filter(plan => 
    !plan.availableIn || plan.availableIn.includes(countryCode)
  )
}

export interface CouponCode {
  code: string
  discountPercent: number
  discountAmount?: number
  validUntil?: Date
  maxUses?: number
  usedCount: number
}

/**
 * Validate and apply coupon code
 */
export function validateCoupon(code: string, planPrice: number): {
  valid: boolean
  discount: number
  finalPrice: number
  message: string
} {
  // Hardcoded coupons for demo - in production, fetch from backend
  const coupons: Record<string, CouponCode> = {
    'LAUNCH50': {
      code: 'LAUNCH50',
      discountPercent: 50,
      validUntil: new Date('2026-12-31'),
      maxUses: 100,
      usedCount: 0
    },
    'WELCOME25': {
      code: 'WELCOME25',
      discountPercent: 25,
      maxUses: 1000,
      usedCount: 0
    },
    'FIRSTMONTH': {
      code: 'FIRSTMONTH',
      discountPercent: 100,
      maxUses: 50,
      usedCount: 0
    }
  }

  const coupon = coupons[code.toUpperCase()]

  if (!coupon) {
    return {
      valid: false,
      discount: 0,
      finalPrice: planPrice,
      message: 'Invalid coupon code'
    }
  }

  if (coupon.validUntil && new Date() > coupon.validUntil) {
    return {
      valid: false,
      discount: 0,
      finalPrice: planPrice,
      message: 'Coupon has expired'
    }
  }

  if (coupon.maxUses && coupon.usedCount >= coupon.maxUses) {
    return {
      valid: false,
      discount: 0,
      finalPrice: planPrice,
      message: 'Coupon usage limit reached'
    }
  }

  const discount = Math.round((planPrice * coupon.discountPercent) / 100)
  const finalPrice = planPrice - discount

  return {
    valid: true,
    discount,
    finalPrice,
    message: `${coupon.discountPercent}% discount applied!`
  }
}
