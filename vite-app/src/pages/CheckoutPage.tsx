import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowLeft, CreditCard, Lock, Check, Building2, Tag, Loader2 } from 'lucide-react'
import { getPlansForCountry, validateCoupon } from '../lib/subscriptionPlans'
import { detectLocation, formatCurrencyByLocation } from '../lib/locationUtils'
import RazorpayCheckout from '../components/RazorpayCheckout'
import toast, { Toaster } from 'react-hot-toast'

// Plan emoji mapping
const planEmojis: Record<string, string> = {
    'basic-monthly': '🍔',
    'pro-monthly': '🍽️',
    'enterprise-monthly': '🏢'
}

export default function CheckoutPage() {
    const [searchParams] = useSearchParams()
    const navigate = useNavigate()
    const planId = searchParams.get('plan') || 'basic-monthly'
    
    const [loadingLocation, setLoadingLocation] = useState(true)
    const [selectedPlan, setSelectedPlan] = useState(planId)
    const [couponCode, setCouponCode] = useState('')
    const [appliedCoupon, setAppliedCoupon] = useState<any>(null)
    const [showRazorpay, setShowRazorpay] = useState(false)
    const [razorpayOrderId, setRazorpayOrderId] = useState<string | null>(null)

    // Detect location on mount
    useEffect(() => {
        const fetchLocation = async () => {
            try {
                await detectLocation()
                console.log('Location detected')
            } catch (error) {
                console.error('Failed to detect location:', error)
            } finally {
                setLoadingLocation(false)
            }
        }
        fetchLocation()
    }, [])

    const [formData, setFormData] = useState({
        restaurantName: '',
        ownerName: '',
        email: '',
        phone: '',
        cardNumber: '',
        expiryDate: '',
        cvv: '',
        billingAddress: '',
        city: '',
        zipCode: '',
        country: 'India'
    })

    const [processing, setProcessing] = useState(false)
    const [errors, setErrors] = useState<Record<string, string>>({})

    // Map country names to country codes
    const countryCodeMap: Record<string, string> = {
        'India': 'IN',
        'USA': 'USA',
        'Canada': 'Canada',
        'UK': 'UK',
        'Australia': 'Australia'
    }

    // Reset selected plan if it's not available in the new country
    useEffect(() => {
        const countryCode = countryCodeMap[formData.country] || 'IN'
        const plans = getPlansForCountry(countryCode)
        const isPlanAvailable = plans.some(p => p.id === selectedPlan)
        
        if (!isPlanAvailable && plans.length > 0) {
            // Select the first available plan (or pro-monthly if available)
            const defaultPlan = plans.find(p => p.id === 'pro-monthly') || plans[0]
            setSelectedPlan(defaultPlan.id)
        }
    }, [formData.country])

    // Determine currency and pricing based on selected country in form
    const isIndia = formData.country === 'India'
    const currency = isIndia ? 'INR' : 'USD'
    
    const countryCode = countryCodeMap[formData.country] || 'IN'
    const availablePlans = getPlansForCountry(countryCode)
    const plan = availablePlans.find(p => p.id === selectedPlan) || availablePlans[0]
    
    const displayPrice = plan ? (isIndia ? plan.priceINR : plan.priceUSD) : 0
    const planPrice = appliedCoupon ? appliedCoupon.finalPrice : displayPrice

    const handleApplyCoupon = () => {
        if (!plan) return

        const price = isIndia ? plan.priceINR : plan.priceUSD
        const result = validateCoupon(couponCode, price)

        if (result.valid) {
            setAppliedCoupon(result)
            toast.success(result.message)
        } else {
            toast.error(result.message)
            setAppliedCoupon(null)
        }
    }

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value } = e.target
        setFormData(prev => ({ ...prev, [name]: value }))
        // Clear error when user starts typing
        if (errors[name]) {
            setErrors(prev => ({ ...prev, [name]: '' }))
        }
    }

    const formatCardNumber = (value: string) => {
        const v = value.replace(/\s+/g, '').replace(/[^0-9]/gi, '')
        const matches = v.match(/\d{4,16}/g)
        const match = (matches && matches[0]) || ''
        const parts = []

        for (let i = 0, len = match.length; i < len; i += 4) {
            parts.push(match.substring(i, i + 4))
        }

        if (parts.length) {
            return parts.join(' ')
        } else {
            return value
        }
    }

    const formatExpiryDate = (value: string) => {
        const v = value.replace(/\s+/g, '').replace(/[^0-9]/gi, '')
        if (v.length >= 2) {
            return v.slice(0, 2) + '/' + v.slice(2, 4)
        }
        return v
    }

    const handleCardNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const formatted = formatCardNumber(e.target.value)
        setFormData(prev => ({ ...prev, cardNumber: formatted }))
    }

    const handleExpiryDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const formatted = formatExpiryDate(e.target.value)
        setFormData(prev => ({ ...prev, expiryDate: formatted }))
    }

    const validateForm = () => {
        const newErrors: Record<string, string> = {}

        if (!formData.restaurantName.trim()) newErrors.restaurantName = 'Restaurant name is required'
        if (!formData.ownerName.trim()) newErrors.ownerName = 'Owner name is required'
        if (!formData.email.trim()) newErrors.email = 'Email is required'
        else if (!/\S+@\S+\.\S+/.test(formData.email)) newErrors.email = 'Email is invalid'
        if (!formData.phone.trim()) newErrors.phone = 'Phone number is required'
        if (!formData.cardNumber.trim()) newErrors.cardNumber = 'Card number is required'
        else if (formData.cardNumber.replace(/\s/g, '').length < 16) newErrors.cardNumber = 'Card number is invalid'
        if (!formData.expiryDate.trim()) newErrors.expiryDate = 'Expiry date is required'
        else if (!/^\d{2}\/\d{2}$/.test(formData.expiryDate)) newErrors.expiryDate = 'Expiry date is invalid'
        if (!formData.cvv.trim()) newErrors.cvv = 'CVV is required'
        else if (formData.cvv.length < 3) newErrors.cvv = 'CVV is invalid'
        if (!formData.billingAddress.trim()) newErrors.billingAddress = 'Billing address is required'
        if (!formData.city.trim()) newErrors.city = 'City is required'
        if (!formData.zipCode.trim()) newErrors.zipCode = 'ZIP code is required'

        setErrors(newErrors)
        return Object.keys(newErrors).length === 0
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()

        if (!validateForm()) {
            return
        }

        if (!plan) {
            toast.error('Please select a plan')
            return
        }

        setProcessing(true)

        try {
            // Create payment intent
            const response = await fetch('http://localhost:5001/api/payments/create-intent', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    amount: planPrice,
                    currency: currency.toLowerCase(),
                    metadata: {
                        type: 'subscription',
                        planId: selectedPlan,
                        restaurantName: formData.restaurantName,
                        ownerName: formData.ownerName,
                        email: formData.email,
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
            console.error('Payment error:', error)
            toast.error(error.message || 'Failed to process payment')
            setProcessing(false)
        }
    }

    const handlePaymentSuccess = async (paymentId: string) => {
        try {
            setShowRazorpay(false)
            toast.success('Payment successful! Redirecting to signup...')
            
            // Redirect to signup with payment info
            setTimeout(() => {
                navigate(`/signup?plan=${selectedPlan}&payment=success&paymentId=${paymentId}`)
            }, 2000)

        } catch (error: any) {
            console.error('Error:', error)
            toast.error('Payment succeeded but there was an issue. Please contact support.')
        } finally {
            setProcessing(false)
        }
    }

    const handlePaymentError = (error: string) => {
        setShowRazorpay(false)
        setProcessing(false)
        toast.error(error)
    }

    const handlePaymentDismiss = () => {
        setShowRazorpay(false)
        setProcessing(false)
    }

    if (loadingLocation) {
        return (
            <div className="min-h-screen bg-gradient-to-br from-gray-50 via-orange-50/20 to-gray-50 flex items-center justify-center">
                <div className="text-center">
                    <Loader2 className="w-12 h-12 text-orange-500 animate-spin mx-auto mb-4" />
                    <p className="text-gray-600">Detecting your location...</p>
                </div>
            </div>
        )
    }

    if (!plan) {
        return (
            <div className="min-h-screen bg-gradient-to-br from-gray-50 via-orange-50/20 to-gray-50 flex items-center justify-center">
                <div className="text-center">
                    <p className="text-gray-600">Loading plans...</p>
                </div>
            </div>
        )
    }

    return (
        <>
            <Toaster position="top-center" />
            <div className="min-h-screen bg-gradient-to-br from-gray-50 via-orange-50/20 to-gray-50">
                {/* Header */}
                <nav className="border-b bg-white/80 backdrop-blur-xl sticky top-0 z-50 shadow-sm">
                    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                        <div className="flex items-center justify-between h-20">
                            <Link to="/" className="flex items-center gap-3 group">
                                <div className="w-12 h-12 bg-gradient-to-br from-orange-500 to-orange-600 rounded-xl flex items-center justify-center shadow-lg group-hover:shadow-xl transition-all group-hover:scale-105">
                                    <span className="text-white font-bold text-2xl">R</span>
                                </div>
                                <span className="text-2xl font-bold bg-gradient-to-r from-gray-900 to-gray-700 bg-clip-text text-transparent">RestaurantOS</span>
                            </Link>
                            <div className="flex items-center gap-2 px-4 py-2 bg-green-50 border border-green-200 rounded-full">
                                <Lock size={16} className="text-green-600" />
                                <span className="text-sm font-medium text-green-700">Secure Checkout</span>
                            </div>
                        </div>
                    </div>
                </nav>

                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
                    <Link to="/" className="inline-flex items-center gap-2 text-gray-600 hover:text-orange-600 mb-8 group transition-colors">
                        <ArrowLeft size={20} className="group-hover:-translate-x-1 transition-transform" />
                        <span className="font-medium">Back to home</span>
                    </Link>

                    {/* Location Info */}
                    <div className="text-center mb-10">
                        <div className="inline-flex items-center gap-3 px-6 py-3 bg-gradient-to-r from-blue-50 to-indigo-50 border-2 border-blue-200 rounded-full shadow-md">
                            <span className="text-2xl">🌍</span>
                            <div className="text-left">
                                <p className="text-xs font-semibold text-blue-600 uppercase tracking-wide">Selected Country</p>
                                <p className="text-sm font-bold text-gray-900">
                                    {formData.country} • <span className="text-orange-600">{currency}</span>
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Plan Selection */}
                    <div className="mb-12">
                        <h2 className="text-4xl font-bold text-center text-gray-900 mb-3">Choose Your Plan</h2>
                        <p className="text-center text-gray-600 mb-10">Select the perfect plan for your restaurant</p>
                        <div className={`grid gap-8 ${availablePlans.length === 2 ? 'md:grid-cols-2 max-w-4xl' : 'md:grid-cols-3 max-w-5xl'} mx-auto`}>
                            {availablePlans.map((planOption) => {
                                const price = isIndia ? planOption.priceINR : planOption.priceUSD
                                const isSelected = selectedPlan === planOption.id
                                const isPopular = planOption.popular

                                return (
                                    <motion.div
                                        key={planOption.id}
                                        whileHover={{ scale: 1.03, y: -5 }}
                                        whileTap={{ scale: 0.98 }}
                                        className={`relative bg-white rounded-3xl p-8 border-2 cursor-pointer transition-all ${
                                            isSelected
                                                ? 'border-orange-500 shadow-2xl ring-4 ring-orange-100'
                                                : isPopular
                                                ? 'border-orange-300 shadow-xl'
                                                : 'border-gray-200 hover:border-orange-200 shadow-lg hover:shadow-xl'
                                        }`}
                                        onClick={() => setSelectedPlan(planOption.id)}
                                    >
                                        {isPopular && (
                                            <div className="absolute -top-5 left-1/2 -translate-x-1/2">
                                                <div className="bg-gradient-to-r from-orange-500 to-orange-600 text-white px-6 py-2 rounded-full text-sm font-bold shadow-lg flex items-center gap-2">
                                                    <span className="text-lg">⭐</span>
                                                    Most Popular
                                                </div>
                                            </div>
                                        )}

                                        {isSelected && (
                                            <div className="absolute -top-3 -right-3 bg-orange-500 text-white rounded-full p-3 shadow-lg">
                                                <Check className="w-5 h-5" />
                                            </div>
                                        )}

                                        <div className="text-center mb-8">
                                            <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-orange-100 to-orange-200 rounded-2xl mb-4">
                                                <span className="text-3xl">{planEmojis[planOption.id] || '🍽️'}</span>
                                            </div>
                                            <h3 className="text-2xl font-bold text-gray-900 mb-3">{planOption.name}</h3>
                                            <div className="flex items-baseline justify-center gap-1 mb-2">
                                                <span className="text-5xl font-bold bg-gradient-to-r from-orange-500 to-orange-600 bg-clip-text text-transparent">
                                                    {formatCurrencyByLocation(price, currency).replace(/\.00$/, '')}
                                                </span>
                                            </div>
                                            <div className="text-gray-500 font-medium">per {planOption.interval}</div>
                                        </div>

                                        <ul className="space-y-4 mb-8">
                                            {planOption.features.map((feature, idx) => (
                                                <li key={idx} className="flex items-start gap-3">
                                                    <div className="flex-shrink-0 w-5 h-5 bg-green-100 rounded-full flex items-center justify-center mt-0.5">
                                                        <Check className="w-3 h-3 text-green-600" />
                                                    </div>
                                                    <span className="text-gray-700 text-sm leading-relaxed">{feature}</span>
                                                </li>
                                            ))}
                                        </ul>

                                        <button
                                            type="button"
                                            className={`w-full py-4 rounded-xl font-bold text-base transition-all transform ${
                                                isSelected
                                                    ? 'bg-gradient-to-r from-orange-500 to-orange-600 text-white shadow-lg hover:shadow-xl hover:from-orange-600 hover:to-orange-700'
                                                    : isPopular
                                                    ? 'bg-orange-50 text-orange-600 hover:bg-orange-100 border-2 border-orange-200'
                                                    : 'bg-gray-50 text-gray-700 hover:bg-gray-100 border-2 border-gray-200'
                                            }`}
                                        >
                                            {isSelected ? (
                                                <span className="flex items-center justify-center gap-2">
                                                    <Check className="w-5 h-5" />
                                                    Selected
                                                </span>
                                            ) : (
                                                'Select Plan'
                                            )}
                                        </button>
                                    </motion.div>
                                )
                            })}
                        </div>
                    </div>

                    {/* Coupon Code Section */}
                    <div className="max-w-2xl mx-auto mb-12">
                        <div className="bg-gradient-to-br from-white to-orange-50/30 rounded-2xl p-8 shadow-xl border border-orange-100">
                            <div className="flex items-center gap-3 mb-6">
                                <div className="w-12 h-12 bg-gradient-to-br from-orange-500 to-orange-600 rounded-xl flex items-center justify-center shadow-lg">
                                    <Tag className="w-6 h-6 text-white" />
                                </div>
                                <div>
                                    <h3 className="text-xl font-bold text-gray-900">Have a coupon code?</h3>
                                    <p className="text-sm text-gray-600">Apply it to get instant savings</p>
                                </div>
                            </div>
                            
                            <div className="flex gap-3">
                                <input
                                    type="text"
                                    value={couponCode}
                                    onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                                    placeholder="Enter coupon code"
                                    className="flex-1 px-5 py-4 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition-all font-medium text-gray-900 placeholder:text-gray-400"
                                />
                                <button
                                    type="button"
                                    onClick={handleApplyCoupon}
                                    disabled={!couponCode}
                                    className="px-8 py-4 bg-gradient-to-r from-orange-500 to-orange-600 text-white rounded-xl font-bold hover:from-orange-600 hover:to-orange-700 transition-all shadow-lg hover:shadow-xl disabled:from-gray-300 disabled:to-gray-300 disabled:cursor-not-allowed disabled:shadow-none transform hover:scale-105 active:scale-95"
                                >
                                    Apply
                                </button>
                            </div>

                            {appliedCoupon && (
                                <motion.div
                                    initial={{ opacity: 0, y: -10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    className="mt-5 p-5 bg-gradient-to-r from-green-50 to-emerald-50 border-2 border-green-200 rounded-xl"
                                >
                                    <div className="flex items-start gap-3">
                                        <div className="w-8 h-8 bg-green-500 rounded-full flex items-center justify-center flex-shrink-0">
                                            <Check className="w-5 h-5 text-white" />
                                        </div>
                                        <div className="flex-1">
                                            <p className="text-green-800 font-bold text-lg">{appliedCoupon.message}</p>
                                            <p className="text-green-700 font-semibold mt-1">
                                                You save {formatCurrencyByLocation(appliedCoupon.discount, currency)}! 🎉
                                            </p>
                                        </div>
                                    </div>
                                </motion.div>
                            )}
                        </div>
                    </div>

                    <div className="grid lg:grid-cols-2 gap-10 max-w-7xl mx-auto">
                        {/* Checkout Form */}
                        <motion.div
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ duration: 0.5 }}
                        >
                            <div className="bg-white rounded-3xl shadow-2xl border border-gray-100 p-10 sticky top-24">
                                <div className="mb-8">
                                    <h2 className="text-4xl font-bold bg-gradient-to-r from-gray-900 to-gray-700 bg-clip-text text-transparent mb-3">Complete Your Order</h2>
                                    <p className="text-gray-600 text-lg">Fill in your details to get started with your subscription</p>
                                </div>

                                <form onSubmit={handleSubmit} className="space-y-8">
                                {/* Restaurant Information */}
                                <div>
                                    <h3 className="text-xl font-bold text-gray-900 mb-6 flex items-center gap-3 pb-3 border-b-2 border-gray-100">
                                        <div className="w-10 h-10 bg-gradient-to-br from-orange-500 to-orange-600 rounded-xl flex items-center justify-center">
                                            <Building2 size={20} className="text-white" />
                                        </div>
                                        Restaurant Information
                                    </h3>
                                    <div className="space-y-5">
                                        <div>
                                            <label className="block text-sm font-bold text-gray-700 mb-2">
                                                Restaurant Name *
                                            </label>
                                            <input
                                                type="text"
                                                name="restaurantName"
                                                value={formData.restaurantName}
                                                onChange={handleInputChange}
                                                className={`w-full px-5 py-4 border-2 ${errors.restaurantName ? 'border-red-500 focus:ring-red-500' : 'border-gray-200 focus:ring-orange-500 focus:border-orange-500'} rounded-xl transition-all font-medium text-gray-900 placeholder:text-gray-400`}
                                                placeholder="My Restaurant"
                                            />
                                            {errors.restaurantName && (
                                                <p className="text-red-500 text-sm mt-2 flex items-center gap-1">
                                                    <span>⚠️</span> {errors.restaurantName}
                                                </p>
                                            )}
                                        </div>

                                        <div>
                                            <label className="block text-sm font-bold text-gray-700 mb-2">
                                                Owner Name *
                                            </label>
                                            <input
                                                type="text"
                                                name="ownerName"
                                                value={formData.ownerName}
                                                onChange={handleInputChange}
                                                className={`w-full px-5 py-4 border-2 ${errors.ownerName ? 'border-red-500 focus:ring-red-500' : 'border-gray-200 focus:ring-orange-500 focus:border-orange-500'} rounded-xl transition-all font-medium text-gray-900 placeholder:text-gray-400`}
                                                placeholder="John Doe"
                                            />
                                            {errors.ownerName && (
                                                <p className="text-red-500 text-sm mt-2 flex items-center gap-1">
                                                    <span>⚠️</span> {errors.ownerName}
                                                </p>
                                            )}
                                        </div>

                                        <div className="grid md:grid-cols-2 gap-5">
                                            <div>
                                                <label className="block text-sm font-bold text-gray-700 mb-2">
                                                    Email *
                                                </label>
                                                <input
                                                    type="email"
                                                    name="email"
                                                    value={formData.email}
                                                    onChange={handleInputChange}
                                                    className={`w-full px-5 py-4 border-2 ${errors.email ? 'border-red-500 focus:ring-red-500' : 'border-gray-200 focus:ring-orange-500 focus:border-orange-500'} rounded-xl transition-all font-medium text-gray-900 placeholder:text-gray-400`}
                                                    placeholder="john@example.com"
                                                />
                                                {errors.email && (
                                                    <p className="text-red-500 text-sm mt-2 flex items-center gap-1">
                                                        <span>⚠️</span> {errors.email}
                                                    </p>
                                                )}
                                            </div>

                                            <div>
                                                <label className="block text-sm font-bold text-gray-700 mb-2">
                                                    Phone *
                                                </label>
                                                <input
                                                    type="tel"
                                                    name="phone"
                                                    value={formData.phone}
                                                    onChange={handleInputChange}
                                                    className={`w-full px-5 py-4 border-2 ${errors.phone ? 'border-red-500 focus:ring-red-500' : 'border-gray-200 focus:ring-orange-500 focus:border-orange-500'} rounded-xl transition-all font-medium text-gray-900 placeholder:text-gray-400`}
                                                    placeholder="+1 (555) 123-4567"
                                                />
                                                {errors.phone && (
                                                    <p className="text-red-500 text-sm mt-2 flex items-center gap-1">
                                                        <span>⚠️</span> {errors.phone}
                                                    </p>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Payment Information */}
                                <div>
                                    <h3 className="text-xl font-bold text-gray-900 mb-6 flex items-center gap-3 pb-3 border-b-2 border-gray-100">
                                        <div className="w-10 h-10 bg-gradient-to-br from-orange-500 to-orange-600 rounded-xl flex items-center justify-center">
                                            <CreditCard size={20} className="text-white" />
                                        </div>
                                        Payment Information
                                    </h3>
                                    <div className="space-y-5">
                                        <div>
                                            <label className="block text-sm font-bold text-gray-700 mb-2">
                                                Card Number *
                                            </label>
                                            <input
                                                type="text"
                                                name="cardNumber"
                                                value={formData.cardNumber}
                                                onChange={handleCardNumberChange}
                                                maxLength={19}
                                                className={`w-full px-5 py-4 border-2 ${errors.cardNumber ? 'border-red-500 focus:ring-red-500' : 'border-gray-200 focus:ring-orange-500 focus:border-orange-500'} rounded-xl transition-all font-medium text-gray-900 placeholder:text-gray-400`}
                                                placeholder="1234 5678 9012 3456"
                                            />
                                            {errors.cardNumber && (
                                                <p className="text-red-500 text-sm mt-2 flex items-center gap-1">
                                                    <span>⚠️</span> {errors.cardNumber}
                                                </p>
                                            )}
                                        </div>

                                        <div className="grid grid-cols-2 gap-5">
                                            <div>
                                                <label className="block text-sm font-bold text-gray-700 mb-2">
                                                    Expiry Date *
                                                </label>
                                                <input
                                                    type="text"
                                                    name="expiryDate"
                                                    value={formData.expiryDate}
                                                    onChange={handleExpiryDateChange}
                                                    maxLength={5}
                                                    className={`w-full px-5 py-4 border-2 ${errors.expiryDate ? 'border-red-500 focus:ring-red-500' : 'border-gray-200 focus:ring-orange-500 focus:border-orange-500'} rounded-xl transition-all font-medium text-gray-900 placeholder:text-gray-400`}
                                                    placeholder="MM/YY"
                                                />
                                                {errors.expiryDate && (
                                                    <p className="text-red-500 text-sm mt-2 flex items-center gap-1">
                                                        <span>⚠️</span> {errors.expiryDate}
                                                    </p>
                                                )}
                                            </div>

                                            <div>
                                                <label className="block text-sm font-bold text-gray-700 mb-2">
                                                    CVV *
                                                </label>
                                                <input
                                                    type="text"
                                                    name="cvv"
                                                    value={formData.cvv}
                                                    onChange={handleInputChange}
                                                    maxLength={4}
                                                    className={`w-full px-5 py-4 border-2 ${errors.cvv ? 'border-red-500 focus:ring-red-500' : 'border-gray-200 focus:ring-orange-500 focus:border-orange-500'} rounded-xl transition-all font-medium text-gray-900 placeholder:text-gray-400`}
                                                    placeholder="123"
                                                />
                                                {errors.cvv && (
                                                    <p className="text-red-500 text-sm mt-2 flex items-center gap-1">
                                                        <span>⚠️</span> {errors.cvv}
                                                    </p>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Billing Address */}
                                <div>
                                    <h3 className="text-xl font-bold text-gray-900 mb-6 pb-3 border-b-2 border-gray-100">Billing Address</h3>
                                    <div className="space-y-5">
                                        <div>
                                            <label className="block text-sm font-bold text-gray-700 mb-2">
                                                Street Address *
                                            </label>
                                            <input
                                                type="text"
                                                name="billingAddress"
                                                value={formData.billingAddress}
                                                onChange={handleInputChange}
                                                className={`w-full px-5 py-4 border-2 ${errors.billingAddress ? 'border-red-500 focus:ring-red-500' : 'border-gray-200 focus:ring-orange-500 focus:border-orange-500'} rounded-xl transition-all font-medium text-gray-900 placeholder:text-gray-400`}
                                                placeholder="123 Main St"
                                            />
                                            {errors.billingAddress && (
                                                <p className="text-red-500 text-sm mt-2 flex items-center gap-1">
                                                    <span>⚠️</span> {errors.billingAddress}
                                                </p>
                                            )}
                                        </div>

                                        <div className="grid md:grid-cols-3 gap-5">
                                            <div>
                                                <label className="block text-sm font-bold text-gray-700 mb-2">
                                                    City *
                                                </label>
                                                <input
                                                    type="text"
                                                    name="city"
                                                    value={formData.city}
                                                    onChange={handleInputChange}
                                                    className={`w-full px-5 py-4 border-2 ${errors.city ? 'border-red-500 focus:ring-red-500' : 'border-gray-200 focus:ring-orange-500 focus:border-orange-500'} rounded-xl transition-all font-medium text-gray-900 placeholder:text-gray-400`}
                                                    placeholder="New York"
                                                />
                                                {errors.city && (
                                                    <p className="text-red-500 text-sm mt-2 flex items-center gap-1">
                                                        <span>⚠️</span> {errors.city}
                                                    </p>
                                                )}
                                            </div>

                                            <div>
                                                <label className="block text-sm font-bold text-gray-700 mb-2">
                                                    ZIP Code *
                                                </label>
                                                <input
                                                    type="text"
                                                    name="zipCode"
                                                    value={formData.zipCode}
                                                    onChange={handleInputChange}
                                                    className={`w-full px-5 py-4 border-2 ${errors.zipCode ? 'border-red-500 focus:ring-red-500' : 'border-gray-200 focus:ring-orange-500 focus:border-orange-500'} rounded-xl transition-all font-medium text-gray-900 placeholder:text-gray-400`}
                                                    placeholder="10001"
                                                />
                                                {errors.zipCode && (
                                                    <p className="text-red-500 text-sm mt-2 flex items-center gap-1">
                                                        <span>⚠️</span> {errors.zipCode}
                                                    </p>
                                                )}
                                            </div>

                                            <div>
                                                <label className="block text-sm font-bold text-gray-700 mb-2">
                                                    Country *
                                                </label>
                                                <select
                                                    name="country"
                                                    value={formData.country}
                                                    onChange={handleInputChange}
                                                    className="w-full px-5 py-4 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition-all font-medium text-gray-900 bg-white"
                                                >
                                                    <option value="India">India</option>
                                                    <option value="USA">USA</option>
                                                    <option value="Canada">Canada</option>
                                                    <option value="UK">UK</option>
                                                    <option value="Australia">Australia</option>
                                                </select>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <button
                                    type="submit"
                                    disabled={processing}
                                    className="w-full py-5 bg-gradient-to-r from-orange-500 via-orange-600 to-orange-500 text-white rounded-2xl font-bold text-lg transition-all duration-300 shadow-2xl hover:shadow-orange-500/50 disabled:from-gray-400 disabled:to-gray-400 disabled:cursor-not-allowed disabled:shadow-none flex items-center justify-center gap-3 transform hover:scale-[1.02] active:scale-[0.98] relative overflow-hidden group"
                                >
                                    <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700"></div>
                                    {processing ? (
                                        <>
                                            <div className="w-6 h-6 border-3 border-white border-t-transparent rounded-full animate-spin" />
                                            <span>Processing Payment...</span>
                                        </>
                                    ) : (
                                        <>
                                            <Lock size={22} className="drop-shadow-lg" />
                                            <span>Complete Payment • {formatCurrencyByLocation(displayPrice, currency)}/month</span>
                                        </>
                                    )}
                                </button>

                                <p className="text-center text-sm text-gray-500 leading-relaxed">
                                    By completing this purchase, you agree to our{' '}
                                    <a href="#" className="text-orange-600 hover:text-orange-700 font-semibold underline decoration-orange-300">Terms of Service</a>
                                    {' '}and{' '}
                                    <a href="#" className="text-orange-600 hover:text-orange-700 font-semibold underline decoration-orange-300">Privacy Policy</a>
                                </p>
                            </form>
                        </div>
                    </motion.div>

                    {/* Order Summary */}
                    <motion.div
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.5, delay: 0.2 }}
                    >
                        <div className="bg-white rounded-3xl shadow-2xl border border-gray-100 p-10 sticky top-24">
                            <h3 className="text-3xl font-bold text-gray-900 mb-8">Order Summary</h3>

                            <div className="mb-8 p-8 bg-gradient-to-br from-orange-50 via-orange-100/50 to-orange-50 rounded-2xl border-2 border-orange-200 shadow-inner">
                                <div className="flex items-center gap-5 mb-6">
                                    <div className="w-20 h-20 bg-gradient-to-br from-orange-500 to-orange-600 rounded-2xl flex items-center justify-center shadow-lg text-5xl">
                                        {planEmojis[selectedPlan] || '🍽️'}
                                    </div>
                                    <div>
                                        <h4 className="text-2xl font-bold text-gray-900">{plan.name} Plan</h4>
                                        <p className="text-gray-600 font-medium">Monthly subscription</p>
                                    </div>
                                </div>

                                <div className="space-y-3">
                                    {plan.features.map((feature, index) => (
                                        <div key={index} className="flex items-start gap-3 text-sm text-gray-700">
                                            <div className="w-5 h-5 bg-green-500 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                                                <Check size={14} className="text-white" />
                                            </div>
                                            <span className="leading-relaxed">{feature}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="space-y-4 mb-8 pb-6 border-b-2 border-gray-100">
                                <div className="flex justify-between text-gray-700 text-lg">
                                    <span className="font-medium">Subtotal</span>
                                    <span className="font-bold">{formatCurrencyByLocation(displayPrice, currency)}</span>
                                </div>
                                <div className="flex justify-between text-gray-700 text-lg">
                                    <span className="font-medium">Tax</span>
                                    <span className="font-bold">{formatCurrencyByLocation(0, currency)}</span>
                                </div>
                            </div>

                            <div className="flex justify-between items-center mb-8 p-6 bg-gradient-to-r from-orange-500 to-orange-600 rounded-2xl shadow-xl">
                                <span className="text-white font-bold text-xl">Total</span>
                                <span className="text-white font-bold text-3xl">{formatCurrencyByLocation(displayPrice, currency)}<span className="text-lg">/mo</span></span>
                            </div>

                            <div className="bg-gradient-to-br from-blue-50 to-indigo-50 border-2 border-blue-200 rounded-2xl p-6 mb-8">
                                <p className="text-sm text-gray-700 leading-relaxed">
                                    <strong className="text-blue-700 text-base">💡 Flexible Billing:</strong> Cancel anytime with no long-term contracts or hidden fees. Your satisfaction is our priority.
                                </p>
                            </div>

                            <div className="space-y-4">
                                <div className="flex items-center gap-3 text-sm text-gray-700">
                                    <div className="w-8 h-8 bg-green-100 rounded-xl flex items-center justify-center flex-shrink-0">
                                        <Lock size={16} className="text-green-600" />
                                    </div>
                                    <span className="font-medium">Secure 256-bit SSL encryption</span>
                                </div>
                                <div className="flex items-center gap-3 text-sm text-gray-700">
                                    <div className="w-8 h-8 bg-green-100 rounded-xl flex items-center justify-center flex-shrink-0">
                                        <Check size={16} className="text-green-600" />
                                    </div>
                                    <span className="font-medium">30-day money-back guarantee</span>
                                </div>
                                <div className="flex items-center gap-3 text-sm text-gray-700">
                                    <div className="w-8 h-8 bg-green-100 rounded-xl flex items-center justify-center flex-shrink-0">
                                        <Check size={16} className="text-green-600" />
                                    </div>
                                    <span className="font-medium">Cancel anytime, no questions asked</span>
                                </div>
                            </div>
                        </div>
                    </motion.div>
                </div>
            </div>
        </div>

        {/* Razorpay Checkout */}
        {showRazorpay && razorpayOrderId && (
                <RazorpayCheckout
                    orderId={razorpayOrderId}
                    amount={planPrice}
                    currency={currency}
                    onSuccess={handlePaymentSuccess}
                    onError={handlePaymentError}
                    onDismiss={handlePaymentDismiss}
                    customerEmail={formData.email}
                    customerName={formData.ownerName}
                />
            )}
        </>
    )
}
