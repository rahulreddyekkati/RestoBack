// Location and currency utilities

export interface LocationInfo {
  country: string
  currency: string
  currencySymbol: string
  paymentMethods: ('card' | 'upi' | 'cash' | 'apple-pay')[]
}

// Cache for location to avoid multiple API calls
let cachedLocation: LocationInfo | null = null

/**
 * Detect user's location using backend proxy endpoint
 * This avoids ad-blocker issues by routing through our backend
 */
export async function detectLocation(): Promise<LocationInfo> {
  // Return cached location if available
  if (cachedLocation) {
    return cachedLocation
  }

  try {
    // Use our backend endpoint to detect location
    const response = await fetch('http://localhost:5001/api/detect-location')
    
    if (!response.ok) {
      throw new Error('Location detection failed')
    }

    const locationInfo: LocationInfo = await response.json()

    console.log('🌍 Detected location:', locationInfo.country, locationInfo.currency)

    // Cache the result
    cachedLocation = locationInfo
    return locationInfo

  } catch (error) {
    console.error('Location detection failed, using fallback:', error)
    
    // Fallback to India if detection fails
    const fallback: LocationInfo = {
      country: 'IN',
      currency: 'INR',
      currencySymbol: '₹',
      paymentMethods: ['upi', 'card', 'cash']
    }
    
    cachedLocation = fallback
    return fallback
  }
}

/**
 * Synchronous version that returns cached location or default
 * Use this for immediate access, but call detectLocation() first
 */
export function getLocationSync(): LocationInfo {
  return cachedLocation || {
    country: 'IN',
    currency: 'INR',
    currencySymbol: '₹',
    paymentMethods: ['upi', 'card', 'cash']
  }
}

/**
 * Get location-specific payment methods
 */
export function getPaymentMethodsForLocation(country: string): ('card' | 'upi' | 'cash' | 'apple-pay')[] {
  switch (country) {
    case 'IN':
      return ['upi', 'card', 'cash']
    case 'US':
    case 'CA':
      return ['apple-pay', 'card', 'cash']
    default:
      return ['card', 'cash']
  }
}

/**
 * Format currency based on location
 */
export function formatCurrencyByLocation(amount: number, currency: string = 'INR'): string {
  const formatters: Record<string, Intl.NumberFormat> = {
    INR: new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }),
    USD: new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })
  }

  const formatter = formatters[currency] || formatters.INR
  return formatter.format(amount)
}

/**
 * Convert USD to INR (approximate rate)
 */
export function convertToINR(usdAmount: number): number {
  const exchangeRate = 83 // Approximate USD to INR rate
  return Math.round(usdAmount * exchangeRate)
}
