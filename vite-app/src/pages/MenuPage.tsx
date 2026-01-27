import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useNavigate, useParams, useLocation } from 'react-router-dom'
import { Search, X, MapPin, Star, Clock, Receipt, CreditCard, ClipboardList } from 'lucide-react'
import { formatCurrency } from '../lib/utils'
import { getSpiceEmoji } from '../lib/foodEmojis'
import toast, { Toaster } from 'react-hot-toast'
import { io } from 'socket.io-client'
import {
    createPaymentIntent,
    processStripeCardPayment,
    processMockPayment,
    closeSession,
    getPaymentProvider
} from '../lib/paymentUtils'
import { detectLocation } from '../lib/locationUtils'
import StripeCardElement from '../components/StripeCardElement'
import RazorpayCheckout from '../components/RazorpayCheckout'
import ChefInstructions from '../components/ChefInstructions'
import CallWaiterButton from '../components/CallWaiterButton'
import type { StripeCardElement as StripeCardElementType } from '@stripe/stripe-js'

// Types
interface MenuItem {
    id: string
    name: string
    description: string | null
    price: number
    imageUrl: string | null
    emoji: string | null
    isVegetarian: boolean
    isVegan: boolean
    isGlutenFree: boolean
    spiceLevel: number
    isAvailable: boolean
    alternativeItem?: {
        id: string
        name: string
        price: number
        emoji?: string | null
    }
}

interface Category {
    id: string
    name: string
    sortOrder: number
    menuItems: MenuItem[]
}

interface Restaurant {
    id: string
    name: string
    slug: string
    cuisine: string | null
    emoji: string | null
    rating: number | null
    deliveryTime: string | null
    themePrimary: string | null
    themeAccent: string | null
    mode?: 'table' | 'foodtruck'
    billingEnabled?: boolean
    paymentBeforeOrder?: boolean
    categories: Category[]
}

export default function MenuPage() {
    const navigate = useNavigate()
    const location = useLocation()
    const { restaurantSlug } = useParams<{ restaurantSlug?: string }>()
    const [restaurant, setRestaurant] = useState<Restaurant | null>(null)
    const [loading, setLoading] = useState(true)
    const [cart, setCart] = useState<Map<string, any>>(new Map())
    const [searchQuery, setSearchQuery] = useState('')
    const [isCartOpen, setIsCartOpen] = useState(false)
    const [activeCategory, setActiveCategory] = useState<string>('')
    const [placingOrder, setPlacingOrder] = useState(false)
    const [activeSession, setActiveSession] = useState<any>(null)
    const [sessionOrders, setSessionOrders] = useState<any[]>([])
    const [isBillOpen, setIsBillOpen] = useState(false)
    const [payingBill, setPayingBill] = useState(false)
    const [isProgressOpen, setIsProgressOpen] = useState(false)
    const [showPaymentModal, setShowPaymentModal] = useState(false)
    const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<'card' | 'upi' | 'cash' | null>(null)
    const [cardDetails, setCardDetails] = useState({ number: '', name: '', expiry: '', cvv: '' })
    const [upiId, setUpiId] = useState('')
    const [stripeCardElement, setStripeCardElement] = useState<StripeCardElementType | null>(null)
    const [paymentProvider, setPaymentProvider] = useState<string>('mock')
    const [razorpayOrderId, setRazorpayOrderId] = useState<string | null>(null)
    const [showRazorpayCheckout, setShowRazorpayCheckout] = useState(false)

    // Customer name for food truck mode
    const [customerName, setCustomerName] = useState('')
    const [showUsernameModal, setShowUsernameModal] = useState(false)
    const [tempUsername, setTempUsername] = useState('')

    // Chef instructions state
    const [chefInstructions, setChefInstructions] = useState('')

    // Call waiter state
    const [callingWaiter, setCallingWaiter] = useState(false)

    // Get table number from URL
    const query = new URLSearchParams(location.search)
    const tableNumber = parseInt(query.get('table') || '1')

    // Fetch restaurant data
    useEffect(() => {
        const slug = restaurantSlug || 'bella-italia'

        fetch(`http://localhost:5001/api/restaurants/${slug}`)
            .then(res => {
                if (!res.ok) {
                    throw new Error(`Restaurant not found: ${res.status}`)
                }
                return res.json()
            })
            .then(data => {
                setRestaurant(data)
                setLoading(false)
                if (data.categories.length > 0) {
                    setActiveCategory(data.categories[0].id)
                }
                
                // Check if QR access and show username modal
                const isQRAccess = query.get('qr') === 'true'
                const hasUsername = localStorage.getItem('customerName')
                if (isQRAccess && !hasUsername && !customerName) {
                    setShowUsernameModal(true)
                }
            })
            .catch(err => {
                console.error('Failed to fetch restaurant:', err)
                setRestaurant(null)
                setLoading(false)
            })

        // Get payment provider and detect location asynchronously
        setPaymentProvider(getPaymentProvider())

        detectLocation().then(location => {
            console.log('Location detected in MenuPage:', location)
        }).catch(err => {
            console.error('Failed to detect location:', err)
        })
    }, [restaurantSlug])

    // Fetch active session for live bill
    useEffect(() => {
        if (!restaurant) return

        const fetchSession = async () => {
            try {
                const res = await fetch(
                    `http://localhost:5001/api/sessions/active?restaurantId=${restaurant.id}&tableNumber=${tableNumber}`
                )
                const data = await res.json()
                setActiveSession(data.session)
                setSessionOrders(data.orders || [])
            } catch (error) {
                console.error('Failed to fetch session:', error)
            }
        }

        fetchSession()
        // Poll every 5 seconds for updates
        const interval = setInterval(fetchSession, 5000)
        return () => clearInterval(interval)
    }, [restaurant, tableNumber])

    // Track active category on scroll
    useEffect(() => {
        const handleScroll = () => {
            if (!restaurant) return

            const categoryElements = restaurant.categories.map(cat => ({
                id: cat.id,
                element: document.getElementById(`category-${cat.id}`)
            }))

            for (const { id, element } of categoryElements) {
                if (element) {
                    const rect = element.getBoundingClientRect()
                    if (rect.top >= 0 && rect.top <= 300) {
                        setActiveCategory(id)
                        break
                    }
                }
            }
        }

        window.addEventListener('scroll', handleScroll)
        return () => window.removeEventListener('scroll', handleScroll)
    }, [restaurant])

    if (loading) {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center">
                <div className="text-center">
                    <div className="w-12 h-12 border-4 border-orange-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                    <p className="text-gray-600 font-medium">Loading menu...</p>
                </div>
            </div>
        )
    }

    if (!restaurant) {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center">
                <div className="text-center">
                    <div className="text-4xl mb-4">🍽️</div>
                    <p className="text-gray-600 font-medium">Restaurant not found</p>
                </div>
            </div>
        )
    }

    const handleAddToCart = (item: any) => {
        const newCart = new Map(cart)
        const existingItem = newCart.get(item.id)

        if (existingItem) {
            newCart.set(item.id, { ...existingItem, quantity: existingItem.quantity + 1 })
        } else {
            newCart.set(item.id, { ...item, quantity: 1, notes: '' })
        }
        setCart(newCart)
        toast.success('Added to cart!', {
            duration: 2000,
            style: {
                background: '#10b981',
                color: '#fff',
                fontWeight: '600',
            },
        })
    }

    const handleUpdateNotes = (itemId: string, notes: string) => {
        const newCart = new Map(cart)
        const item = newCart.get(itemId)
        if (item) {
            newCart.set(itemId, { ...item, notes })
        }
        setCart(newCart)
    }

    const handleUpdateQuantity = (itemId: string, delta: number) => {
        const newCart = new Map(cart)
        const item = newCart.get(itemId)
        if (item) {
            const newQuantity = item.quantity + delta
            if (newQuantity <= 0) {
                newCart.delete(itemId)
            } else {
                newCart.set(itemId, { ...item, quantity: newQuantity })
            }
        }
        setCart(newCart)
    }

    const handlePlaceOrder = async () => {
        if (!restaurant || cart.size === 0) return

        // Validate customer name for food truck mode
        if (restaurant.mode === 'foodtruck' && !customerName.trim()) {
            toast.error('Please enter your name to place an order', {
                duration: 3000,
                style: {
                    background: '#ef4444',
                    color: '#fff',
                    fontWeight: '600',
                },
            })
            return
        }

        // If payment before order is enabled, show payment modal first
        if (restaurant.paymentBeforeOrder) {
            setShowPaymentModal(true)
            return
        }

        // Otherwise, place order normally
        await placeOrderAfterPayment()
    }

    const placeOrderAfterPayment = async () => {
        if (!restaurant || cart.size === 0) return

        setPlacingOrder(true)

        try {
            const orderItems = Array.from(cart.values()).map(item => ({
                id: item.id,
                name: item.name,
                price: item.price,
                quantity: item.quantity,
                notes: item.notes || null,
                chefInstructions: chefInstructions || null
            }))

            const requestBody: any = {
                restaurantId: restaurant.id,
                items: orderItems
            }

            if (restaurant.mode === 'foodtruck') {
                requestBody.customerName = customerName.trim()
            } else {
                requestBody.tableNumber = tableNumber
            }

            const response = await fetch('http://localhost:5001/api/orders', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(requestBody)
            })

            if (!response.ok) {
                throw new Error('Failed to place order')
            }

            const { order, session } = await response.json()

            // Update session state
            setActiveSession(session)

            toast.success('Order placed successfully!', {
                duration: 2000,
                style: {
                    background: '#10b981',
                    color: '#fff',
                    fontWeight: '600',
                },
            })

            // Clear cart
            setCart(new Map())
            setIsCartOpen(false)

            // Redirect to order status page after a short delay
            setTimeout(() => {
                navigate(`/orders/${order.id}`)
            }, 1000)

        } catch (error) {
            console.error('Failed to place order:', error)
            toast.error('Failed to place order. Please try again.', {
                duration: 3000,
                style: {
                    background: '#ef4444',
                    color: '#fff',
                    fontWeight: '600',
                },
            })
        } finally {
            setPlacingOrder(false)
        }
    }

    const handleCallWaiter = async () => {
        if (!restaurant || callingWaiter) return

        setCallingWaiter(true)

        try {
            const requestBody: any = {
                restaurantId: restaurant.id
            }

            if (restaurant.mode === 'foodtruck') {
                requestBody.customerName = customerName || 'Customer'
            } else {
                requestBody.tableNumber = tableNumber
            }

            await fetch('http://localhost:5001/api/waiter-calls/request', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(requestBody)
            })

            toast.success('Waiter has been notified!', {
                duration: 2000,
                style: {
                    background: '#10b981',
                    color: '#fff',
                    fontWeight: '600',
                },
            })
        } catch (error) {
            console.error('Failed to call waiter:', error)
            toast.error('Failed to call waiter. Please try again.', {
                duration: 3000,
                style: {
                    background: '#ef4444',
                    color: '#fff',
                    fontWeight: '600',
                },
            })
        } finally {
            setCallingWaiter(false)
        }
    }

    const handlePaymentBeforeOrder = async () => {
        if (!restaurant || !selectedPaymentMethod) return

        setPayingBill(true)

        try {
            const cartTotal = Array.from(cart.values()).reduce((sum, item) => sum + (item.price * item.quantity), 0)
            let paymentSuccess = false

            // Handle cash payment
            if (selectedPaymentMethod === 'cash') {
                const result = await processMockPayment('cash', cartTotal)
                paymentSuccess = result.success
                
                toast.success('Cash payment confirmed! Placing your order...', {
                    duration: 2000,
                    style: {
                        background: '#10b981',
                        color: '#fff',
                        fontWeight: '600',
                    },
                })
            }
            // Handle card payment
            else if (selectedPaymentMethod === 'card') {
                const result = await processMockPayment('card', cartTotal)
                paymentSuccess = result.success
                
                toast.success('Card payment successful! Placing your order...', {
                    duration: 2000,
                    style: {
                        background: '#10b981',
                        color: '#fff',
                        fontWeight: '600',
                    },
                })
            }
            // Handle UPI payment
            else if (selectedPaymentMethod === 'upi') {
                const result = await processMockPayment('upi', cartTotal)
                paymentSuccess = result.success
                
                toast.success('UPI payment successful! Placing your order...', {
                    duration: 2000,
                    style: {
                        background: '#10b981',
                        color: '#fff',
                        fontWeight: '600',
                    },
                })
            }

            if (!paymentSuccess) {
                throw new Error('Payment verification failed')
            }

            // Close payment modal
            setShowPaymentModal(false)
            setSelectedPaymentMethod(null)

            // Place the order after successful payment
            await placeOrderAfterPayment()

        } catch (error) {
            console.error('Payment failed:', error)
            toast.error('Payment failed. Please try again.', {
                duration: 3000,
                style: {
                    background: '#ef4444',
                    color: '#fff',
                    fontWeight: '600',
                },
            })
        } finally {
            setPayingBill(false)
        }
    }

    const handlePayBill = async () => {
        if (!activeSession || !selectedPaymentMethod) return

        setPayingBill(true)

        try {
            let paymentSuccess = false

            // Handle cash payment
            if (selectedPaymentMethod === 'cash') {
                // Notify admin about cash payment request
                try {
                    await fetch('http://localhost:5001/api/cash-payments/request', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            restaurantId: restaurant?.id,
                            sessionId: activeSession.id,
                            tableNumber: tableNumber,
                            amount: activeSession.totalAmount
                        })
                    })

                    toast.success('Admin has been notified! Please proceed to counter.')
                } catch (error) {
                    console.error('Failed to notify admin:', error)
                }

                const result = await processMockPayment('cash', activeSession.totalAmount)
                paymentSuccess = result.success
            }
            // Handle card payment
            else if (selectedPaymentMethod === 'card') {
                if (paymentProvider === 'stripe' && stripeCardElement) {
                    // Stripe card payment
                    const intent = await createPaymentIntent(
                        activeSession.totalAmount,
                        'usd',
                        activeSession.id,
                        restaurant?.id || ''
                    )

                    const result = await processStripeCardPayment(
                        intent.clientSecret!,
                        stripeCardElement
                    )

                    paymentSuccess = result.success

                    if (!paymentSuccess) {
                        throw new Error(result.error || 'Payment failed')
                    }
                } else if (paymentProvider === 'razorpay') {
                    // Razorpay card payment - create order and show checkout
                    const intent = await createPaymentIntent(
                        activeSession.totalAmount,
                        'inr',
                        activeSession.id,
                        restaurant?.id || ''
                    )

                    setRazorpayOrderId(intent.orderId!)
                    setShowRazorpayCheckout(true)
                    setPayingBill(false)
                    return // Exit here - payment will continue via Razorpay component callbacks
                } else {
                    // Mock card payment
                    const result = await processMockPayment('card', activeSession.totalAmount)
                    paymentSuccess = result.success
                }
            }
            // Handle UPI payment
            else if (selectedPaymentMethod === 'upi') {
                if (paymentProvider === 'razorpay') {
                    // Razorpay UPI payment - create order and show checkout
                    const intent = await createPaymentIntent(
                        activeSession.totalAmount,
                        'inr',
                        activeSession.id,
                        restaurant?.id || ''
                    )

                    setRazorpayOrderId(intent.orderId!)
                    setShowRazorpayCheckout(true)
                    setPayingBill(false)
                    return // Exit here - payment will continue via Razorpay component callbacks
                } else {
                    // Mock UPI payment
                    const result = await processMockPayment('upi', activeSession.totalAmount)
                    paymentSuccess = result.success
                }
            }

            if (!paymentSuccess) {
                throw new Error('Payment verification failed')
            }

            // Close the session
            await closeSession(activeSession.id, selectedPaymentMethod)

            // Emit socket event to notify kitchen that payment is completed
            const socket = io('http://localhost:5001');
            socket.emit('payment:completed', {
                restaurantId: restaurant?.id,
                sessionId: activeSession.id,
                tableNumber: tableNumber
            });
            socket.disconnect();

            toast.success('Payment successful! Thank you!', {
                duration: 3000,
                style: {
                    background: '#10b981',
                    color: '#fff',
                    fontWeight: '600',
                },
            })

            // Clear session state
            setActiveSession(null)
            setSessionOrders([])
            setIsBillOpen(false)
            setShowPaymentModal(false)
            setSelectedPaymentMethod(null)
            setCardDetails({ number: '', name: '', expiry: '', cvv: '' })
            setUpiId('')
            setStripeCardElement(null)

        } catch (error: any) {
            console.error('Failed to pay bill:', error)
            toast.error(error.message || 'Payment failed. Please try again.', {
                duration: 3000,
                style: {
                    background: '#ef4444',
                    color: '#fff',
                    fontWeight: '600',
                },
            })
        } finally {
            setPayingBill(false)
        }
    }

    const handleRazorpaySuccess = async (_paymentId: string) => {
        try {
            setShowRazorpayCheckout(false)
            setPayingBill(true)

            // Close the session
            await closeSession(activeSession!.id, selectedPaymentMethod!)

            // Emit socket event to notify kitchen that payment is completed
            const socket = io('http://localhost:5001');
            socket.emit('payment:completed', {
                restaurantId: restaurant?.id,
                sessionId: activeSession!.id,
                tableNumber: tableNumber
            });
            socket.disconnect();

            toast.success('Payment successful! Thank you!', {
                duration: 3000,
                style: {
                    background: '#10b981',
                    color: '#fff',
                    fontWeight: '600',
                },
            })

            // Clear session state
            setActiveSession(null)
            setSessionOrders([])
            setIsBillOpen(false)
            setShowPaymentModal(false)
            setSelectedPaymentMethod(null)
            setUpiId('')
            setRazorpayOrderId(null)

        } catch (error: any) {
            console.error('Failed to close session:', error)
            toast.error('Payment succeeded but failed to close session. Please contact support.', {
                duration: 5000,
                style: {
                    background: '#ef4444',
                    color: '#fff',
                    fontWeight: '600',
                },
            })
        } finally {
            setPayingBill(false)
        }
    }

    const handleRazorpayError = (error: string) => {
        setShowRazorpayCheckout(false)
        setPayingBill(false)
        toast.error(error, {
            duration: 3000,
            style: {
                background: '#ef4444',
                color: '#fff',
                fontWeight: '600',
            },
        })
    }

    const handleRazorpayDismiss = () => {
        setShowRazorpayCheckout(false)
        setPayingBill(false)
        setRazorpayOrderId(null)
    }

    const totalItems = Array.from(cart.values()).reduce((sum, item) => sum + item.quantity, 0)
    const totalPrice = Array.from(cart.values()).reduce((sum, item) => sum + item.price * item.quantity, 0)

    const filteredCategories = restaurant.categories.map(category => ({
        ...category,
        menuItems: category.menuItems.filter(item =>
            item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            (item.description && item.description.toLowerCase().includes(searchQuery.toLowerCase()))
        )
    })).filter(category => category.menuItems.length > 0)

    return (
        <>
            <Toaster position="top-center" />
            <div className="min-h-screen bg-gray-50">
                {/* Top Bar - Professional Design */}
                <div className="bg-white/80 backdrop-blur-md border-b border-gray-200 sticky top-0 z-40">
                    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 sm:py-4">
                        <div className="flex items-center justify-between gap-3">
                            {/* Left: Restaurant Info */}
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                                <div className="w-10 h-10 bg-orange-500 rounded-lg flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
                                    {restaurant.name.substring(0, 2).toUpperCase()}
                                </div>
                                <div className="min-w-0 flex-1">
                                    <h1 className="text-base sm:text-lg font-semibold text-gray-900 truncate">{restaurant.name}</h1>
                                    <p className="text-xs text-gray-600 flex items-center gap-1">
                                        <MapPin size={12} className="flex-shrink-0" />
                                        {restaurant.mode === 'foodtruck' ? (
                                            <span>Food Truck</span>
                                        ) : (
                                            <span>Table {tableNumber}</span>
                                        )}
                                    </p>
                                </div>
                            </div>

                            {/* Right: Buttons and Info */}
                            <div className="flex items-center gap-3">
                                {/* View Progress Button */}
                                {sessionOrders.length > 0 && (
                                    <button
                                        onClick={() => setIsProgressOpen(true)}
                                        className="flex items-center gap-2 px-3 py-2 bg-orange-500 text-white rounded-lg text-sm font-medium hover:bg-orange-600 transition-colors"
                                    >
                                        <ClipboardList size={16} />
                                        <span className="hidden sm:inline">Progress</span>
                                    </button>
                                )}

                                {/* Rating */}
                                <div className="hidden sm:flex items-center gap-1 text-sm">
                                    <Star className="w-4 h-4 fill-orange-500 text-orange-500" />
                                    <span className="font-semibold text-gray-900">{restaurant.rating || 4.5}</span>
                                </div>
                                <div className="hidden sm:block w-px h-4 bg-gray-300" />
                                <div className="hidden sm:flex items-center gap-1 text-sm text-gray-600">
                                    <Clock size={14} />
                                    <span>{restaurant.deliveryTime || '30 mins'}</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Search Bar */}
                <div className="bg-white border-b sticky top-[65px] sm:top-[73px] z-30">
                    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4">
                        <div className="relative">
                            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Search for dishes..."
                                className="w-full pl-11 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:border-orange-500 focus:bg-white text-sm transition-colors"
                            />
                        </div>
                        
                        {/* Customer Name Input for Food Truck Mode */}
                        {restaurant.mode === 'foodtruck' && !customerName && (
                            <div className="mt-3 bg-orange-50 border border-orange-200 rounded-lg p-3">
                                <label className="block text-sm font-medium text-orange-900 mb-2">
                                    👤 Enter your name to place an order
                                </label>
                                <input
                                    type="text"
                                    value={customerName}
                                    onChange={(e) => setCustomerName(e.target.value)}
                                    placeholder="Your name..."
                                    className="w-full px-4 py-2 border border-orange-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent text-sm"
                                />
                            </div>
                        )}
                        
                        {restaurant.mode === 'foodtruck' && customerName && (
                            <div className="mt-3 bg-green-50 border border-green-200 rounded-lg p-3 flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <span className="text-green-700 font-medium text-sm">
                                        👤 Ordering as: <strong>{customerName}</strong>
                                    </span>
                                </div>
                                <button
                                    onClick={() => setCustomerName('')}
                                    className="text-green-700 hover:text-green-900 text-sm underline"
                                >
                                    Change
                                </button>
                            </div>
                        )}
                    </div>
                </div>

                {/* Category Tabs */}
                <div className="bg-white border-b sticky top-[129px] sm:top-[137px] z-20">
                    <div className="max-w-6xl mx-auto px-4 sm:px-6">
                        <div className="flex gap-8 overflow-x-auto scrollbar-hide py-4">
                            {restaurant.categories.map((category) => (
                                <button
                                    key={category.id}
                                    onClick={() => {
                                        const element = document.getElementById(`category-${category.id}`)
                                        element?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                                        setActiveCategory(category.id)
                                    }}
                                    className={`text-sm font-medium whitespace-nowrap pb-2 border-b-2 transition-colors ${activeCategory === category.id
                                        ? 'text-orange-500 border-orange-500'
                                        : 'text-gray-600 border-transparent hover:text-gray-900'
                                        }`}
                                >
                                    {category.name}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Menu Items */}
                <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 pb-32">
                    {filteredCategories.map((category) => (
                        <div key={category.id} id={`category-${category.id}`} className="mb-12">
                            <div className="mb-6">
                                <h2 className="text-2xl font-bold text-gray-900 mb-2">{category.name}</h2>
                                <div className="w-12 h-1 bg-orange-500 rounded-full"></div>
                            </div>

                            <div className="grid gap-4">
                                {category.menuItems.map((item) => {
                                    const cartItem = cart.get(item.id)
                                    const quantity = cartItem?.quantity || 0

                                    return (
                                        <div
                                            key={item.id}
                                            className={`flex gap-4 bg-white border border-gray-200 rounded-xl p-4 transition-all ${item.isAvailable !== false
                                                    ? 'hover:shadow-md hover:border-orange-200'
                                                    : 'opacity-60'
                                                }`}
                                        >
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center gap-2 mb-2">
                                                    <h3 className={`font-semibold text-base ${item.isAvailable !== false ? 'text-gray-900' : 'text-gray-500'}`}>
                                                        {item.name}
                                                    </h3>
                                                    {item.isAvailable === false && (
                                                        <span className="px-2 py-0.5 bg-gray-200 text-gray-600 rounded text-xs font-medium">
                                                            Unavailable
                                                        </span>
                                                    )}
                                                </div>

                                                {/* Alternative Item Suggestion */}
                                                {item.isAvailable === false && item.alternativeItem && (
                                                    <div className="mb-3 p-2 bg-orange-50 border border-orange-200 rounded-lg">
                                                        <p className="text-sm text-orange-700 font-medium flex items-center gap-2">
                                                            <span>💡</span>
                                                            Try <span className="font-bold">{item.alternativeItem.name}</span> instead
                                                            <span className="text-orange-600">({formatCurrency(item.alternativeItem.price)})</span>
                                                        </p>
                                                    </div>
                                                )}

                                                {/* Dietary Tags */}
                                                <div className="flex items-center gap-2 mb-2">
                                                    {item.isVegetarian && (
                                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-green-50 text-green-700 border border-green-200 rounded text-xs font-medium">
                                                            🌱 Veg
                                                        </span>
                                                    )}
                                                    {item.isVegan && (
                                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-green-50 text-green-700 border border-green-200 rounded text-xs font-medium">
                                                            🌿 Vegan
                                                        </span>
                                                    )}
                                                    {item.isGlutenFree && (
                                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-amber-50 text-amber-700 border border-amber-200 rounded text-xs font-medium">
                                                            🌾 GF
                                                        </span>
                                                    )}
                                                    {item.spiceLevel > 0 && (
                                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-red-50 text-red-700 border border-red-200 rounded text-xs font-medium">
                                                            {getSpiceEmoji(item.spiceLevel)} Spicy
                                                        </span>
                                                    )}
                                                </div>

                                                <p className="text-sm text-gray-600 mb-3 leading-relaxed">{item.description}</p>

                                                <div className="flex items-center justify-between">
                                                    <span className={`text-lg font-bold ${item.isAvailable !== false ? 'text-gray-900' : 'text-gray-500 line-through'}`}>
                                                        {formatCurrency(item.price)}
                                                    </span>

                                                    <div>
                                                        {item.isAvailable !== false ? (
                                                            quantity === 0 ? (
                                                                <button
                                                                    onClick={() => handleAddToCart(item)}
                                                                    className="px-6 py-2 bg-white border-2 border-orange-500 text-orange-500 rounded-lg font-semibold text-sm hover:bg-orange-50 transition-colors"
                                                                >
                                                                    ADD
                                                                </button>
                                                            ) : (
                                                                <div className="flex items-center gap-3 bg-orange-500 rounded-lg px-3 py-2">
                                                                    <button
                                                                        onClick={() => handleUpdateQuantity(item.id, -1)}
                                                                        className="text-white font-bold text-lg w-6 h-6 flex items-center justify-center hover:scale-110 transition-transform"
                                                                    >
                                                                        −
                                                                    </button>
                                                                    <span className="text-white font-bold min-w-[24px] text-center">
                                                                        {quantity}
                                                                    </span>
                                                                    <button
                                                                        onClick={() => handleUpdateQuantity(item.id, 1)}
                                                                        className="text-white font-bold text-lg w-6 h-6 flex items-center justify-center hover:scale-110 transition-transform"
                                                                    >
                                                                        +
                                                                    </button>
                                                                </div>
                                                            )
                                                        ) : (
                                                            <span className="px-4 py-2 bg-gray-100 text-gray-400 rounded-lg text-sm font-medium cursor-not-allowed">
                                                                Unavailable
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="relative w-28 h-28 sm:w-32 sm:h-32 flex-shrink-0">
                                                {item.imageUrl ? (
                                                    <img
                                                        src={item.imageUrl}
                                                        alt={item.name}
                                                        className="w-full h-full rounded-xl object-cover"
                                                    />
                                                ) : (
                                                    <div className="w-full h-full rounded-xl bg-gradient-to-br from-gray-100 to-gray-200 flex items-center justify-center">
                                                        <div className="text-gray-400 text-xs font-medium">No Image</div>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    )
                                })}
                            </div>
                        </div>
                    ))}
                </div>

                {/* Cart Button */}
                {totalItems > 0 && (
                    <div className="fixed bottom-0 left-0 right-0 z-50 bg-white border-t border-gray-200 shadow-lg">
                        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex gap-3">
                            {/* Call Waiter Button Component */}
                            {restaurant && (
                                <CallWaiterButton 
                                    restaurantId={restaurant.id}
                                    tableNumber={tableNumber}
                                    customerName={customerName}
                                />
                            )}
                            
                            {/* View Cart Button */}
                            <button
                                onClick={() => setIsCartOpen(true)}
                                className="flex-1 bg-orange-500 text-white rounded-lg py-4 font-semibold flex items-center justify-between px-6 hover:bg-orange-600 transition-colors"
                            >
                                <div className="flex items-center gap-3">
                                    <div className="bg-white/20 rounded-lg px-2.5 py-1">
                                        <span className="text-sm font-bold">{totalItems}</span>
                                    </div>
                                    <span>View Cart</span>
                                </div>
                                <span className="text-lg font-bold">{formatCurrency(totalPrice)}</span>
                            </button>
                        </div>
                    </div>
                )}

                {/* Cart Drawer */}
                <AnimatePresence>
                    {isCartOpen && (
                        <>
                            <motion.div
                                className="fixed inset-0 bg-black/50 z-50"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                onClick={() => setIsCartOpen(false)}
                            />
                            <motion.div
                                className="fixed inset-x-0 bottom-0 z-50 bg-white rounded-t-3xl max-h-[80vh] flex flex-col shadow-2xl"
                                initial={{ y: '100%' }}
                                animate={{ y: 0 }}
                                exit={{ y: '100%' }}
                                transition={{ type: 'spring', damping: 30 }}
                            >
                                <div className="flex justify-center pt-3 pb-2">
                                    <div className="w-12 h-1.5 bg-gray-300 rounded-full" />
                                </div>

                                <div className="px-6 py-4 border-b border-gray-200">
                                    <div className="flex items-center justify-between">
                                        <h2 className="text-xl font-bold text-gray-900">Cart ({totalItems} items)</h2>
                                        <button
                                            onClick={() => setIsCartOpen(false)}
                                            className="w-9 h-9 rounded-full bg-gray-100 flex items-center justify-center hover:bg-gray-200 transition-colors"
                                        >
                                            <X size={18} />
                                        </button>
                                    </div>
                                </div>

                                <div className="flex-1 overflow-y-auto px-6 py-4">
                                    <div className="space-y-4">
                                        {Array.from(cart.values()).map((item) => {
                                            return (
                                                <div key={item.id} className="border border-gray-200 rounded-lg p-3">
                                                    <div className="flex gap-4 items-start mb-3">
                                                        <div className="w-16 h-16 rounded-lg overflow-hidden bg-gradient-to-br from-gray-100 to-gray-200 flex-shrink-0 flex items-center justify-center">
                                                            {item.imageUrl ? (
                                                                <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
                                                            ) : (
                                                                <div className="text-gray-400 text-xs">No Image</div>
                                                            )}
                                                        </div>

                                                        <div className="flex-1 min-w-0">
                                                            <h3 className="font-semibold text-gray-900 text-sm mb-1">{item.name}</h3>
                                                            <p className="text-base font-bold text-gray-900">
                                                                {formatCurrency(item.price * item.quantity)}
                                                            </p>
                                                        </div>

                                                        <div className="flex items-center gap-2 border border-gray-300 rounded-lg px-2 py-1.5">
                                                            <button
                                                                onClick={() => handleUpdateQuantity(item.id, -1)}
                                                                className="text-orange-500 font-bold w-6 h-6 flex items-center justify-center hover:bg-orange-50 rounded transition-colors"
                                                            >
                                                                −
                                                            </button>
                                                            <span className="font-semibold text-sm min-w-[24px] text-center">
                                                                {item.quantity}
                                                            </span>
                                                            <button
                                                                onClick={() => handleUpdateQuantity(item.id, 1)}
                                                                className="text-orange-500 font-bold w-6 h-6 flex items-center justify-center hover:bg-orange-50 rounded transition-colors"
                                                            >
                                                                +
                                                            </button>
                                                        </div>
                                                    </div>
                                                    
                                                    {/* Chef Instructions */}
                                                    <div className="mt-2">
                                                        <input
                                                            type="text"
                                                            placeholder="Special instructions for chef (optional)"
                                                            value={item.notes || ''}
                                                            onChange={(e) => handleUpdateNotes(item.id, e.target.value)}
                                                            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                                                        />
                                                    </div>
                                                </div>
                                            )
                                        })}
                                    </div>
                                </div>

                                <div className="border-t border-gray-200 px-6 py-4 space-y-4 bg-gray-50">
                                    {/* Chef Instructions Component */}
                                    <ChefInstructions 
                                        value={chefInstructions}
                                        onChange={setChefInstructions}
                                    />
                                    
                                    <div className="flex items-center justify-between text-lg font-bold">
                                        <span className="text-gray-900">Total</span>
                                        <span className="text-gray-900">{formatCurrency(totalPrice)}</span>
                                    </div>
                                    <button
                                        onClick={handlePlaceOrder}
                                        disabled={placingOrder}
                                        className="w-full bg-orange-500 text-white rounded-lg py-4 font-semibold hover:bg-orange-600 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
                                    >
                                        {placingOrder ? 'Placing Order...' : 'Place Order'}
                                    </button>
                                </div>
                            </motion.div>
                        </>
                    )}
                </AnimatePresence>

                {/* View Bill Button */}
                {activeSession && activeSession.totalAmount > 0 && restaurant.billingEnabled !== false && (
                    <div className="fixed bottom-24 right-4 z-40">
                        <button
                            onClick={() => setIsBillOpen(true)}
                            className="bg-orange-500 text-white rounded-full p-4 shadow-lg hover:bg-orange-600 transition-colors flex items-center gap-2"
                        >
                            <Receipt size={20} />
                            <span className="font-semibold text-sm hidden sm:inline">View Bill</span>
                        </button>
                    </div>
                )}

                {/* Pay at Counter Message - When billing is disabled */}
                {activeSession && activeSession.totalAmount > 0 && restaurant.billingEnabled === false && (
                    <div className="fixed bottom-24 right-4 z-40">
                        <div className="bg-blue-500 text-white rounded-2xl p-4 shadow-lg max-w-xs">
                            <div className="flex items-start gap-3">
                                <div className="text-2xl">💵</div>
                                <div>
                                    <div className="font-bold text-sm mb-1">Pay at Counter</div>
                                    <div className="text-xs opacity-90">
                                        Please proceed to the counter to complete your payment
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* Bill Modal */}
                <AnimatePresence>
                    {isBillOpen && activeSession && (
                        <>
                            <motion.div
                                className="fixed inset-0 bg-black/50 z-50"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                onClick={() => setIsBillOpen(false)}
                            />
                            <motion.div
                                className="fixed inset-x-0 bottom-0 z-50 bg-white rounded-t-3xl max-h-[85vh] flex flex-col shadow-2xl"
                                initial={{ y: '100%' }}
                                animate={{ y: 0 }}
                                exit={{ y: '100%' }}
                                transition={{ type: 'spring', damping: 30 }}
                            >
                                <div className="flex justify-center pt-3 pb-2">
                                    <div className="w-12 h-1.5 bg-gray-300 rounded-full" />
                                </div>

                                <div className="px-6 py-4 border-b border-gray-200">
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <h2 className="text-2xl font-bold text-gray-900">Your Bill</h2>
                                            <p className="text-sm text-gray-600">
                                                {restaurant.mode === 'foodtruck' && customerName ? customerName : `Table ${tableNumber}`}
                                            </p>
                                        </div>
                                        <button
                                            onClick={() => setIsBillOpen(false)}
                                            className="w-9 h-9 rounded-full bg-gray-100 flex items-center justify-center hover:bg-gray-200 transition-colors"
                                        >
                                            <X size={18} />
                                        </button>
                                    </div>
                                </div>

                                <div className="flex-1 overflow-y-auto px-6 py-4">
                                    <div className="space-y-6">
                                        {sessionOrders.map((order, index) => (
                                            <div key={order.id} className="border-b border-gray-200 pb-4">
                                                <div className="text-xs text-gray-600 mb-3 font-medium">
                                                    Order #{index + 1} • {new Date(order.createdAt).toLocaleTimeString()}
                                                </div>
                                                {order.items.map((item: any) => (
                                                    <div key={item.id} className="flex justify-between items-start mb-2">
                                                        <div className="flex-1">
                                                            <div className="font-medium text-gray-900">
                                                                {item.nameSnapshot}
                                                                {item.quantity > 1 && (
                                                                    <span className="text-gray-600 ml-2">× {item.quantity}</span>
                                                                )}
                                                            </div>
                                                            {item.notes && (
                                                                <div className="text-xs text-gray-500 italic mt-0.5">{item.notes}</div>
                                                            )}
                                                        </div>
                                                        <div className="font-semibold text-gray-900">
                                                            {formatCurrency(item.priceSnapshot * item.quantity)}
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                <div className="border-t border-gray-200 px-6 py-4 space-y-4 bg-gray-50">
                                    <div className="space-y-2">
                                        <div className="flex items-center justify-between text-sm">
                                            <span className="text-gray-600">Subtotal</span>
                                            <span className="font-medium text-gray-900">{formatCurrency(activeSession.totalAmount)}</span>
                                        </div>
                                        <div className="flex items-center justify-between text-xl font-bold">
                                            <span className="text-gray-900">Total</span>
                                            <span className="text-orange-500">{formatCurrency(activeSession.totalAmount)}</span>
                                        </div>
                                    </div>
                                    
                                    {restaurant.billingEnabled !== false ? (
                                        <button
                                            onClick={() => setShowPaymentModal(true)}
                                            disabled={payingBill}
                                            className="w-full bg-orange-500 text-white rounded-lg py-4 font-semibold hover:bg-orange-600 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                                        >
                                            <CreditCard size={20} />
                                            Proceed to Payment
                                        </button>
                                    ) : (
                                        <div className="bg-blue-50 border-2 border-blue-200 rounded-lg p-4">
                                            <div className="flex items-start gap-3">
                                                <div className="text-2xl">💵</div>
                                                <div>
                                                    <div className="font-bold text-blue-900 mb-1">Pay at Counter</div>
                                                    <div className="text-sm text-blue-700">
                                                        Online payment is currently unavailable. Please proceed to the counter to complete your payment.
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </motion.div>
                        </>
                    )}
                </AnimatePresence>

                {/* Order Progress Modal */}
                <AnimatePresence>
                    {isProgressOpen && sessionOrders.length > 0 && (
                        <>
                            <motion.div
                                className="fixed inset-0 bg-black/50 z-50"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                onClick={() => setIsProgressOpen(false)}
                            />
                            <motion.div
                                className="fixed inset-x-0 bottom-0 z-50 bg-white rounded-t-3xl max-h-[85vh] flex flex-col shadow-2xl"
                                initial={{ y: '100%' }}
                                animate={{ y: 0 }}
                                exit={{ y: '100%' }}
                                transition={{ type: 'spring', damping: 30 }}
                            >
                                <div className="flex justify-center pt-3 pb-2">
                                    <div className="w-12 h-1.5 bg-gray-300 rounded-full" />
                                </div>

                                <div className="px-6 py-4 border-b border-gray-200">
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <h2 className="text-2xl font-bold text-gray-900">Order Progress</h2>
                                            <p className="text-sm text-gray-600">
                                                {restaurant.mode === 'foodtruck' && customerName ? (
                                                    <>{customerName} • {sessionOrders.length} order{sessionOrders.length > 1 ? 's' : ''}</>
                                                ) : (
                                                    <>Table {tableNumber} • {sessionOrders.length} order{sessionOrders.length > 1 ? 's' : ''}</>
                                                )}
                                            </p>
                                        </div>
                                        <button
                                            onClick={() => setIsProgressOpen(false)}
                                            className="w-9 h-9 rounded-full bg-gray-100 flex items-center justify-center hover:bg-gray-200 transition-colors"
                                        >
                                            <X size={18} />
                                        </button>
                                    </div>
                                </div>

                                <div className="flex-1 overflow-y-auto px-6 py-4">
                                    <div className="space-y-6">
                                        {sessionOrders.map((order, index) => {
                                            const statusConfig = {
                                                received: { label: 'Order Received', color: 'bg-blue-50 text-blue-700 border-blue-200', icon: '📝' },
                                                cooking: { label: 'Cooking', color: 'bg-orange-50 text-orange-700 border-orange-200', icon: '👨‍🍳' },
                                                ready: { label: 'Ready to Serve', color: 'bg-green-50 text-green-700 border-green-200', icon: '✅' },
                                                served: { label: 'Served', color: 'bg-gray-50 text-gray-700 border-gray-200', icon: '🍽️' }
                                            }
                                            const status = statusConfig[order.status as keyof typeof statusConfig] || statusConfig.received

                                            return (
                                                <div key={order.id} className="border border-gray-200 rounded-xl p-4 bg-white">
                                                    <div className="flex items-center justify-between mb-4">
                                                        <div>
                                                            <div className="text-sm font-semibold text-gray-900">
                                                                Order #{index + 1}
                                                            </div>
                                                            <div className="text-xs text-gray-600">
                                                                {new Date(order.createdAt).toLocaleTimeString()}
                                                            </div>
                                                        </div>
                                                        <div className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 border ${status.color}`}>
                                                            <span>{status.icon}</span>
                                                            <span>{status.label}</span>
                                                        </div>
                                                    </div>

                                                    {/* Progress Bar */}
                                                    <div className="mb-4">
                                                        <div className="flex justify-between mb-3">
                                                            {['received', 'cooking', 'ready', 'served'].map((step, idx) => {
                                                                const stepConfig = statusConfig[step as keyof typeof statusConfig]
                                                                const isActive = ['received', 'cooking', 'ready', 'served'].indexOf(order.status) >= idx
                                                                return (
                                                                    <div key={step} className="flex flex-col items-center flex-1">
                                                                        <div className={`w-9 h-9 rounded-full flex items-center justify-center text-base font-semibold border-2 transition-colors ${isActive ? 'bg-orange-500 border-orange-500 text-white' : 'bg-white border-gray-300 text-gray-400'
                                                                            }`}>
                                                                            {isActive && order.status !== step ? '✓' : stepConfig.icon}
                                                                        </div>
                                                                        <div className={`text-xs mt-2 text-center font-medium ${isActive ? 'text-gray-900' : 'text-gray-400'
                                                                            }`}>
                                                                            {step === 'received' ? 'Received' : step === 'cooking' ? 'Cooking' : step === 'ready' ? 'Ready' : 'Served'}
                                                                        </div>
                                                                    </div>
                                                                )
                                                            })}
                                                        </div>
                                                        <div className="relative h-2 bg-gray-200 rounded-full">
                                                            <div
                                                                className="absolute h-full bg-orange-500 rounded-full transition-all duration-500"
                                                                style={{
                                                                    width: `${(['received', 'cooking', 'ready', 'served'].indexOf(order.status) + 1) * 25}%`
                                                                }}
                                                            />
                                                        </div>
                                                    </div>

                                                    {/* Order Items */}
                                                    <div className="space-y-2 pt-3 border-t border-gray-200">
                                                        {order.items.map((item: any) => (
                                                            <div key={item.id} className="flex justify-between text-sm">
                                                                <span className="text-gray-700">
                                                                    {item.nameSnapshot}
                                                                    {item.quantity > 1 && (
                                                                        <span className="text-gray-500 ml-1">× {item.quantity}</span>
                                                                    )}
                                                                </span>
                                                                <span className="font-semibold text-gray-900">
                                                                    {formatCurrency(item.priceSnapshot * item.quantity)}
                                                                </span>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            )
                                        })}
                                    </div>
                                </div>

                                <div className="border-t border-gray-200 px-6 py-4 bg-gray-50">
                                    <p className="text-sm text-gray-600 text-center">
                                        Orders update automatically in real-time
                                    </p>
                                </div>
                            </motion.div>
                        </>
                    )}
                </AnimatePresence>

                {/* Payment Gateway Modal */}
                <AnimatePresence>
                    {showPaymentModal && (restaurant?.paymentBeforeOrder ? cart.size > 0 : activeSession) && (
                        <>
                            <motion.div
                                className="fixed inset-0 bg-black/60 z-[60]"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                onClick={() => !payingBill && setShowPaymentModal(false)}
                            />
                            <motion.div
                                className="fixed inset-x-0 bottom-0 z-[60] bg-white rounded-t-3xl max-h-[90vh] flex flex-col shadow-2xl"
                                initial={{ y: '100%' }}
                                animate={{ y: 0 }}
                                exit={{ y: '100%' }}
                                transition={{ type: 'spring', damping: 30 }}
                            >
                                <div className="flex justify-center pt-3 pb-2">
                                    <div className="w-12 h-1.5 bg-gray-300 rounded-full" />
                                </div>

                                <div className="px-6 py-4 border-b border-gray-200">
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <h2 className="text-2xl font-bold text-gray-900">
                                                {restaurant?.paymentBeforeOrder ? 'Pay to Order' : 'Payment'}
                                            </h2>
                                            <p className="text-sm text-gray-600">
                                                {restaurant?.paymentBeforeOrder 
                                                    ? 'Complete payment to place your order' 
                                                    : 'Choose your payment method'}
                                            </p>
                                        </div>
                                        {!payingBill && (
                                            <button
                                                onClick={() => setShowPaymentModal(false)}
                                                className="w-9 h-9 rounded-full bg-gray-100 flex items-center justify-center hover:bg-gray-200 transition-colors"
                                            >
                                                <X size={18} />
                                            </button>
                                        )}
                                    </div>
                                </div>

                                <div className="flex-1 overflow-y-auto px-6 py-6">
                                    {/* Amount Summary */}
                                    <div className="bg-gradient-to-br from-orange-50 to-orange-100 rounded-xl p-4 mb-6 border border-orange-200">
                                        <div className="text-sm text-gray-600 mb-1">Total Amount</div>
                                        <div className="text-3xl font-bold text-gray-900">
                                            {formatCurrency(
                                                restaurant?.paymentBeforeOrder 
                                                    ? Array.from(cart.values()).reduce((sum, item) => sum + (item.price * item.quantity), 0)
                                                    : activeSession?.totalAmount || 0
                                            )}
                                        </div>
                                    </div>

                                    {/* Payment Methods */}
                                    <div className="space-y-3 mb-6">
                                        <h3 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-3">Select Payment Method</h3>

                                        {/* Credit/Debit Card */}
                                        <button
                                            onClick={() => setSelectedPaymentMethod('card')}
                                            disabled={payingBill}
                                            className={`w-full p-4 rounded-xl border-2 transition-all text-left ${selectedPaymentMethod === 'card'
                                                ? 'border-orange-500 bg-orange-50'
                                                : 'border-gray-200 bg-white hover:border-gray-300'
                                                } ${payingBill ? 'opacity-50 cursor-not-allowed' : ''}`}
                                        >
                                            <div className="flex items-center gap-3">
                                                <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${selectedPaymentMethod === 'card' ? 'bg-orange-500' : 'bg-gray-100'
                                                    }`}>
                                                    <CreditCard className={`w-6 h-6 ${selectedPaymentMethod === 'card' ? 'text-white' : 'text-gray-600'
                                                        }`} />
                                                </div>
                                                <div className="flex-1">
                                                    <div className="font-semibold text-gray-900">Credit / Debit Card</div>
                                                    <div className="text-sm text-gray-600">Visa, Mastercard, Amex</div>
                                                </div>
                                                {selectedPaymentMethod === 'card' && (
                                                    <div className="w-6 h-6 bg-orange-500 rounded-full flex items-center justify-center">
                                                        <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                                                        </svg>
                                                    </div>
                                                )}
                                            </div>
                                        </button>

                                        {/* UPI */}
                                        <button
                                            onClick={() => setSelectedPaymentMethod('upi')}
                                            disabled={payingBill}
                                            className={`w-full p-4 rounded-xl border-2 transition-all text-left ${selectedPaymentMethod === 'upi'
                                                ? 'border-orange-500 bg-orange-50'
                                                : 'border-gray-200 bg-white hover:border-gray-300'
                                                } ${payingBill ? 'opacity-50 cursor-not-allowed' : ''}`}
                                        >
                                            <div className="flex items-center gap-3">
                                                <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${selectedPaymentMethod === 'upi' ? 'bg-orange-500' : 'bg-gray-100'
                                                    }`}>
                                                    <span className={`text-xl font-bold ${selectedPaymentMethod === 'upi' ? 'text-white' : 'text-gray-600'
                                                        }`}>₹</span>
                                                </div>
                                                <div className="flex-1">
                                                    <div className="font-semibold text-gray-900">UPI</div>
                                                    <div className="text-sm text-gray-600">Google Pay, PhonePe, Paytm</div>
                                                </div>
                                                {selectedPaymentMethod === 'upi' && (
                                                    <div className="w-6 h-6 bg-orange-500 rounded-full flex items-center justify-center">
                                                        <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                                                        </svg>
                                                    </div>
                                                )}
                                            </div>
                                        </button>

                                        {/* Cash */}
                                        <button
                                            onClick={() => setSelectedPaymentMethod('cash')}
                                            disabled={payingBill}
                                            className={`w-full p-4 rounded-xl border-2 transition-all text-left ${selectedPaymentMethod === 'cash'
                                                ? 'border-orange-500 bg-orange-50'
                                                : 'border-gray-200 bg-white hover:border-gray-300'
                                                } ${payingBill ? 'opacity-50 cursor-not-allowed' : ''}`}
                                        >
                                            <div className="flex items-center gap-3">
                                                <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${selectedPaymentMethod === 'cash' ? 'bg-orange-500' : 'bg-gray-100'
                                                    }`}>
                                                    <span className={`text-2xl ${selectedPaymentMethod === 'cash' ? 'text-white' : 'text-gray-600'
                                                        }`}>💵</span>
                                                </div>
                                                <div className="flex-1">
                                                    <div className="font-semibold text-gray-900">Cash</div>
                                                    <div className="text-sm text-gray-600">Pay at counter</div>
                                                </div>
                                                {selectedPaymentMethod === 'cash' && (
                                                    <div className="w-6 h-6 bg-orange-500 rounded-full flex items-center justify-center">
                                                        <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                                                        </svg>
                                                    </div>
                                                )}
                                            </div>
                                        </button>
                                    </div>

                                    {/* Card Details Form */}
                                    {selectedPaymentMethod === 'card' && (
                                        <motion.div
                                            initial={{ opacity: 0, height: 0 }}
                                            animate={{ opacity: 1, height: 'auto' }}
                                            exit={{ opacity: 0, height: 0 }}
                                            className="mb-6"
                                        >
                                            {paymentProvider === 'stripe' ? (
                                                <StripeCardElement
                                                    onReady={(element) => setStripeCardElement(element)}
                                                    onError={(error) => {
                                                        console.error('Stripe error:', error)
                                                        toast.error(error, { duration: 3000 })
                                                    }}
                                                />
                                            ) : (
                                                <div className="space-y-4">
                                                    <div>
                                                        <label className="block text-sm font-medium text-gray-700 mb-2">Card Number</label>
                                                        <input
                                                            type="text"
                                                            placeholder="1234 5678 9012 3456"
                                                            value={cardDetails.number}
                                                            onChange={(e) => setCardDetails({ ...cardDetails, number: e.target.value })}
                                                            maxLength={19}
                                                            disabled={payingBill}
                                                            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent disabled:bg-gray-100"
                                                        />
                                                    </div>
                                                    <div>
                                                        <label className="block text-sm font-medium text-gray-700 mb-2">Cardholder Name</label>
                                                        <input
                                                            type="text"
                                                            placeholder="John Doe"
                                                            value={cardDetails.name}
                                                            onChange={(e) => setCardDetails({ ...cardDetails, name: e.target.value })}
                                                            disabled={payingBill}
                                                            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent disabled:bg-gray-100"
                                                        />
                                                    </div>
                                                    <div className="grid grid-cols-2 gap-4">
                                                        <div>
                                                            <label className="block text-sm font-medium text-gray-700 mb-2">Expiry Date</label>
                                                            <input
                                                                type="text"
                                                                placeholder="MM/YY"
                                                                value={cardDetails.expiry}
                                                                onChange={(e) => setCardDetails({ ...cardDetails, expiry: e.target.value })}
                                                                maxLength={5}
                                                                disabled={payingBill}
                                                                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent disabled:bg-gray-100"
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="block text-sm font-medium text-gray-700 mb-2">CVV</label>
                                                            <input
                                                                type="text"
                                                                placeholder="123"
                                                                value={cardDetails.cvv}
                                                                onChange={(e) => setCardDetails({ ...cardDetails, cvv: e.target.value })}
                                                                maxLength={3}
                                                                disabled={payingBill}
                                                                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent disabled:bg-gray-100"
                                                            />
                                                        </div>
                                                    </div>
                                                    <p className="text-xs text-gray-500">
                                                        💳 Mock mode - No real payment will be processed
                                                    </p>
                                                </div>
                                            )}
                                        </motion.div>
                                    )}

                                    {/* UPI ID Form */}
                                    {selectedPaymentMethod === 'upi' && (
                                        <motion.div
                                            initial={{ opacity: 0, height: 0 }}
                                            animate={{ opacity: 1, height: 'auto' }}
                                            exit={{ opacity: 0, height: 0 }}
                                            className="mb-6"
                                        >
                                            {paymentProvider === 'razorpay' ? (
                                                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                                                    <div className="flex gap-3">
                                                        <div className="text-blue-500 text-xl">💳</div>
                                                        <div>
                                                            <div className="font-medium text-blue-900 mb-1">Razorpay UPI Payment</div>
                                                            <div className="text-sm text-blue-700">
                                                                Click "Pay" to open Razorpay checkout. You can pay using any UPI app (Google Pay, PhonePe, Paytm, etc.)
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            ) : (
                                                <>
                                                    <label className="block text-sm font-medium text-gray-700 mb-2">UPI ID</label>
                                                    <input
                                                        type="text"
                                                        placeholder="yourname@upi"
                                                        value={upiId}
                                                        onChange={(e) => setUpiId(e.target.value)}
                                                        disabled={payingBill}
                                                        className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent disabled:bg-gray-100"
                                                    />
                                                    <p className="text-xs text-gray-500 mt-2">
                                                        💳 Mock mode - No real payment will be processed
                                                    </p>
                                                </>
                                            )}
                                        </motion.div>
                                    )}

                                    {/* Cash Instructions */}
                                    {selectedPaymentMethod === 'cash' && (
                                        <motion.div
                                            initial={{ opacity: 0, height: 0 }}
                                            animate={{ opacity: 1, height: 'auto' }}
                                            exit={{ opacity: 0, height: 0 }}
                                            className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6"
                                        >
                                            <div className="flex gap-3">
                                                <div className="text-blue-500 text-xl">ℹ️</div>
                                                <div>
                                                    <div className="font-medium text-blue-900 mb-1">Cash Payment</div>
                                                    <div className="text-sm text-blue-700">Please proceed to the counter to complete your payment.</div>
                                                </div>
                                            </div>
                                        </motion.div>
                                    )}
                                </div>

                                <div className="border-t border-gray-200 px-6 py-4 bg-gray-50">
                                    <button
                                        onClick={restaurant?.paymentBeforeOrder ? handlePaymentBeforeOrder : handlePayBill}
                                        disabled={!selectedPaymentMethod || payingBill}
                                        className="w-full bg-orange-500 text-white rounded-lg py-4 font-semibold hover:bg-orange-600 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                                    >
                                        {payingBill ? (
                                            <>
                                                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                                Processing Payment...
                                            </>
                                        ) : (
                                            <>
                                                <CreditCard size={20} />
                                                Pay {formatCurrency(activeSession.totalAmount)}
                                            </>
                                        )}
                                    </button>
                                    <p className="text-xs text-gray-500 text-center mt-3">
                                        🔒 Your payment information is secure and encrypted
                                    </p>
                                </div>
                            </motion.div>
                        </>
                    )}
                </AnimatePresence>

                {/* Razorpay Checkout */}
                {showRazorpayCheckout && razorpayOrderId && activeSession && (
                    <RazorpayCheckout
                        orderId={razorpayOrderId}
                        amount={activeSession.totalAmount}
                        currency="INR"
                        onSuccess={handleRazorpaySuccess}
                        onError={handleRazorpayError}
                        onDismiss={handleRazorpayDismiss}
                    />
                )}

                {/* QR Code Username Modal */}
                <AnimatePresence>
                    {showUsernameModal && (
                        <>
                            <motion.div
                                className="fixed inset-0 bg-black/50 z-50"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                            />
                            <motion.div
                                className="fixed inset-0 z-50 flex items-center justify-center p-4"
                                initial={{ scale: 0.95, opacity: 0 }}
                                animate={{ scale: 1, opacity: 1 }}
                                exit={{ scale: 0.95, opacity: 0 }}
                            >
                                <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl">
                                    <h2 className="text-2xl font-bold text-gray-900 mb-2">Welcome! 👋</h2>
                                    <p className="text-gray-600 mb-6">Please enter your name to continue ordering</p>
                                    
                                    <input
                                        type="text"
                                        value={tempUsername}
                                        onChange={(e) => setTempUsername(e.target.value)}
                                        placeholder="Your name..."
                                        className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-200 text-base mb-4"
                                        autoFocus
                                        onKeyPress={(e) => {
                                            if (e.key === 'Enter' && tempUsername.trim()) {
                                                setCustomerName(tempUsername)
                                                localStorage.setItem('customerName', tempUsername)
                                                setShowUsernameModal(false)
                                            }
                                        }}
                                    />
                                    
                                    <button
                                        onClick={() => {
                                            if (tempUsername.trim()) {
                                                setCustomerName(tempUsername)
                                                localStorage.setItem('customerName', tempUsername)
                                                setShowUsernameModal(false)
                                            } else {
                                                toast.error('Please enter your name')
                                            }
                                        }}
                                        className="w-full bg-orange-500 text-white px-4 py-3 rounded-lg hover:bg-orange-600 transition-colors font-semibold"
                                    >
                                        Continue
                                    </button>
                                </div>
                            </motion.div>
                        </>
                    )}
                </AnimatePresence>
            </div>
        </>
    )
}
