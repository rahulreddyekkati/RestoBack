import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { useNavigate, useLocation } from 'react-router-dom'
import { Check, Tag, Loader2 } from 'lucide-react'
import { SUBSCRIPTION_PLANS, getPlansForCountry } from '../lib/subscriptionPlans'
import { validateCoupon } from '../lib/subscriptionPlans'
import { detectLocation, formatCurrencyByLocation, LocationInfo } from '../lib/locationUtils'
import RazorpayCheckout from '../components/RazorpayCheckout'
import toast, { Toaster } from 'react-hot-toast'

export default function SubscriptionPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const userInfo = location.state?.userInfo // Passed from signup
  
  const [selectedPlan, setSelectedPlan] = useState<string>('pro-monthly')
  const [couponCode, setCouponCode] = useState('')
  const [appliedCoupon, setAppliedCoupon] = useState<any>(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const [showRazorpay, setShowRazorpay] = useState(false)
  const [razorpayOrderId, setRazorpayOrderId] = useState<string | null>(null)
  const [locationInfo, setLocationInfo] = useState<LocationInfo | null>(null)
  const [loadingLocation, setLoadingLocation] = useState(true)

  // Detect location on mount
  useEffect(() => {
    const fetchLocation = async () => {
      try {
        const location = await detectLocation()
        setLocationInfo(location)
        console.log('Location detected:', location)
      } catch (error) {
        console.error('Failed to detect location:', error)
      } finally {
        setLoadingLocation(false)
      }
    }
    fetchLocation()
  }, [])

  const currency = locationInfo?.currency || 'INR'
  
  // Get plans available for the detected country
  const availablePlans = locationInfo ? getPlansForCountry(locationInfo.country) : SUBSCRIPTION_PLANS

  const handleApplyCoupon = () => {
    const plan = SUBSCRIPTION_PLANS.find(p => p.id === selectedPlan)
    if (!plan) return

    const price = currency === 'INR' ? plan.priceINR : plan.priceUSD
    const result = validateCoupon(couponCode, price)

    if (result.valid) {
      setAppliedCoupon(result)
      toast.success(result.message)
    } else {
      toast.error(result.message)
      setAppliedCoupon(null)
    }
  }

  const handleSubscribe = async () => {
    if (!userInfo) {
      toast.error('User information missing. Please sign up again.')
      navigate('/signup')
      return
    }

    setIsProcessing(true)

    try {
      const plan = SUBSCRIPTION_PLANS.find(p => p.id === selectedPlan)
      if (!plan) throw new Error('Plan not found')

      const price = currency === 'INR' ? plan.priceINR : plan.priceUSD
      const finalPrice = appliedCoupon ? appliedCoupon.finalPrice : price

      // Create payment intent
      const response = await fetch('http://localhost:5001/api/payments/create-intent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: finalPrice,
          currency: currency.toLowerCase(),
          metadata: {
            type: 'subscription',
            planId: selectedPlan,
            userId: userInfo.userId,
            restaurantId: userInfo.restaurantId,
            couponCode: appliedCoupon ? couponCode : null
          }
        })
      })

      if (!response.ok) throw new Error('Failed to create payment')

      const paymentData = await response.json()

      // Open Razorpay checkout
      setRazorpayOrderId(paymentData.orderId)
      setShowRazorpay(true)

    } catch (error: any) {
      console.error('Subscription error:', error)
      toast.error(error.message || 'Failed to process subscription')
      setIsProcessing(false)
    }
  }

  const handlePaymentSuccess = async (paymentId: string) => {
    try {
      setShowRazorpay(false)

      // Activate subscription
      const response = await fetch('http://localhost:5001/api/subscriptions/activate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: userInfo.userId,
          restaurantId: userInfo.restaurantId,
          planId: selectedPlan,
          paymentId,
          couponCode: appliedCoupon ? couponCode : null
        })
      })

      if (!response.ok) throw new Error('Failed to activate subscription')

      toast.success('Subscription activated! Welcome aboard! 🎉')
      
      // Redirect to admin dashboard
      setTimeout(() => {
        navigate(`/admin/${userInfo.restaurantSlug}`)
      }, 2000)

    } catch (error: any) {
      console.error('Activation error:', error)
      toast.error('Payment succeeded but activation failed. Please contact support.')
    } finally {
      setIsProcessing(false)
    }
  }

  const handlePaymentError = (error: string) => {
    setShowRazorpay(false)
    setIsProcessing(false)
    toast.error(error)
  }

  const handlePaymentDismiss = () => {
    setShowRazorpay(false)
    setIsProcessing(false)
  }

  const selectedPlanData = SUBSCRIPTION_PLANS.find(p => p.id === selectedPlan)
  const planPrice = selectedPlanData ? (currency === 'INR' ? selectedPlanData.priceINR : selectedPlanData.priceUSD) : 0
  const finalPrice = appliedCoupon ? appliedCoupon.finalPrice : planPrice

  // Show loading while detecting location
  if (loadingLocation) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 via-orange-50/30 to-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-12 h-12 text-orange-500 animate-spin mx-auto mb-4" />
          <p className="text-gray-600">Detecting your location...</p>
        </div>
      </div>
    )
  }

  return (
    <>
      <Toaster position="top-center" />
      <div className="min-h-screen bg-gradient-to-br from-gray-50 via-orange-50/30 to-gray-50 py-12 px-4">
        <div className="max-w-6xl mx-auto">
          {/* Location Info */}
          {locationInfo && (
            <div className="text-center mb-4">
              <p className="text-sm text-gray-600">
                🌍 Detected location: <span className="font-semibold">{locationInfo.country}</span> | Currency: <span className="font-semibold">{locationInfo.currency}</span>
              </p>
            </div>
          )}
          
          {/* Header */}
          <div className="text-center mb-12">
            <h1 className="text-4xl font-bold text-gray-900 mb-4">
              Choose Your Plan
            </h1>
            <p className="text-lg text-gray-600">
              Complete your registration by selecting a subscription plan
            </p>
          </div>

          {/* Plans Grid */}
          <div className="grid md:grid-cols-3 gap-6 mb-8">
            {availablePlans.map((plan) => {
              const price = currency === 'INR' ? plan.priceINR : plan.priceUSD
              const isSelected = selectedPlan === plan.id

              return (
                <motion.div
                  key={plan.id}
                  whileHover={{ scale: 1.02 }}
                  className={`relative bg-white rounded-2xl p-6 border-2 cursor-pointer transition-all ${
                    isSelected
                      ? 'border-orange-500 shadow-xl'
                      : 'border-gray-200 hover:border-orange-300 shadow-lg'
                  }`}
                  onClick={() => setSelectedPlan(plan.id)}
                >
                  {plan.popular && (
                    <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-orange-500 text-white px-4 py-1 rounded-full text-sm font-semibold">
                      Most Popular
                    </div>
                  )}

                  <div className="text-center mb-6">
                    <h3 className="text-2xl font-bold text-gray-900 mb-2">{plan.name}</h3>
                    <div className="text-4xl font-bold text-orange-500 mb-1">
                      {formatCurrencyByLocation(price, currency)}
                    </div>
                    <div className="text-gray-600">per {plan.interval}</div>
                  </div>

                  <ul className="space-y-3 mb-6">
                    {plan.features.map((feature, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <Check className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" />
                        <span className="text-gray-700 text-sm">{feature}</span>
                      </li>
                    ))}
                  </ul>

                  <button
                    className={`w-full py-3 rounded-lg font-semibold transition-colors ${
                      isSelected
                        ? 'bg-orange-500 text-white'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                  >
                    {isSelected ? 'Selected' : 'Select Plan'}
                  </button>
                </motion.div>
              )
            })}
          </div>

          {/* Coupon Code */}
          <div className="max-w-2xl mx-auto mb-8">
            <div className="bg-white rounded-xl p-6 shadow-lg border border-gray-200">
              <div className="flex items-center gap-2 mb-4">
                <Tag className="w-5 h-5 text-orange-500" />
                <h3 className="text-lg font-semibold text-gray-900">Have a coupon code?</h3>
              </div>
              
              <div className="flex gap-3">
                <input
                  type="text"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                  placeholder="Enter coupon code"
                  className="flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                />
                <button
                  onClick={handleApplyCoupon}
                  disabled={!couponCode}
                  className="px-6 py-3 bg-orange-500 text-white rounded-lg font-semibold hover:bg-orange-600 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed"
                >
                  Apply
                </button>
              </div>

              {appliedCoupon && (
                <div className="mt-4 p-3 bg-green-50 border border-green-200 rounded-lg">
                  <p className="text-green-700 font-medium">{appliedCoupon.message}</p>
                  <p className="text-green-600 text-sm mt-1">
                    You save {formatCurrencyByLocation(appliedCoupon.discount, currency)}!
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Payment Summary */}
          <div className="max-w-2xl mx-auto">
            <div className="bg-white rounded-xl p-6 shadow-lg border border-gray-200">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Payment Summary</h3>
              
              <div className="space-y-3 mb-6">
                <div className="flex justify-between text-gray-700">
                  <span>{selectedPlanData?.name} Plan</span>
                  <span>{formatCurrencyByLocation(planPrice, currency)}</span>
                </div>
                
                {appliedCoupon && (
                  <div className="flex justify-between text-green-600">
                    <span>Discount ({couponCode})</span>
                    <span>-{formatCurrencyByLocation(appliedCoupon.discount, currency)}</span>
                  </div>
                )}
                
                <div className="border-t pt-3 flex justify-between text-xl font-bold text-gray-900">
                  <span>Total</span>
                  <span className="text-orange-500">{formatCurrencyByLocation(finalPrice, currency)}</span>
                </div>
              </div>

              <button
                onClick={handleSubscribe}
                disabled={isProcessing}
                className="w-full py-4 bg-orange-500 text-white rounded-lg font-semibold hover:bg-orange-600 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Processing...
                  </>
                ) : (
                  'Complete Subscription'
                )}
              </button>

              <p className="text-xs text-gray-500 text-center mt-4">
                🔒 Secure payment powered by Razorpay
              </p>
            </div>
          </div>
        </div>

        {/* Razorpay Checkout */}
        {showRazorpay && razorpayOrderId && (
          <RazorpayCheckout
            orderId={razorpayOrderId}
            amount={finalPrice}
            currency={currency}
            onSuccess={handlePaymentSuccess}
            onError={handlePaymentError}
            onDismiss={handlePaymentDismiss}
            customerEmail={userInfo?.email}
            customerName={userInfo?.name}
          />
        )}
      </div>
    </>
  )
}
