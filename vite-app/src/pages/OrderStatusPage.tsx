import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { CheckCircle2, Clock, ChefHat, Package } from 'lucide-react'
import { formatCurrency } from '../lib/utils'
import { getFoodEmoji } from '../lib/foodEmojis'

interface OrderItem {
    id: string
    nameSnapshot: string
    priceSnapshot: number
    quantity: number
    notes: string | null
}

interface Order {
    id: string
    restaurantId: string
    tableNumberSnapshot: number
    status: string
    createdAt: string
    items: OrderItem[]
    restaurant: {
        name: string
        slug: string
    }
}

const STATUS_CONFIG = {
    received: {
        icon: Clock,
        label: 'Order Received',
        color: 'blue',
        description: 'Your order has been received'
    },
    cooking: {
        icon: ChefHat,
        label: 'Preparing',
        color: 'orange',
        description: 'Your food is being prepared'
    },
    ready: {
        icon: Package,
        label: 'Ready',
        color: 'green',
        description: 'Your order is ready!'
    },
    served: {
        icon: CheckCircle2,
        label: 'Served',
        color: 'gray',
        description: 'Enjoy your meal!'
    }
}

export default function OrderStatusPage() {
    const { orderId } = useParams<{ orderId: string }>()
    const [order, setOrder] = useState<Order | null>(null)
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        // Check if orderId is valid (not the placeholder string)
        if (!orderId || orderId === '{orderId}' || orderId.includes('{') || orderId.includes('}')) {
            setLoading(false)
            return
        }

        // Fetch order data
        fetch(`http://localhost:5001/api/orders/${orderId}`)
            .then(res => res.json())
            .then(data => {
                setOrder(data)
                setLoading(false)
            })
            .catch(err => {
                console.error('Failed to fetch order:', err)
                setLoading(false)
            })

        // TODO: Add WebSocket connection for real-time updates
        // This would connect to the Socket.io server and listen for order updates
        // For now, we'll poll every 5 seconds as a simple implementation
        const pollInterval = setInterval(() => {
            if (orderId && orderId !== '{orderId}' && !orderId.includes('{')) {
                fetch(`http://localhost:5001/api/orders/${orderId}`)
                    .then(res => res.json())
                    .then(data => setOrder(data))
                    .catch(err => console.error('Failed to poll order:', err))
            }
        }, 5000)

        return () => clearInterval(pollInterval)
    }, [orderId])

    if (loading) {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center">
                <div className="text-center">
                    <div className="text-4xl mb-4">⏳</div>
                    <p className="text-gray-600">Loading order...</p>
                </div>
            </div>
        )
    }

    if (!order) {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center">
                <div className="text-center">
                    <div className="text-4xl mb-4">❌</div>
                    <p className="text-gray-600 mb-4">Order not found</p>
                    <Link to="/" className="text-orange-600 hover:text-orange-700 font-medium">
                        Return to Home
                    </Link>
                </div>
            </div>
        )
    }

    // Add safety check for order.items
    if (!order.items || !Array.isArray(order.items)) {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center">
                <div className="text-center">
                    <div className="text-4xl mb-4">⚠️</div>
                    <p className="text-gray-600 mb-4">Invalid order data</p>
                    <Link to="/" className="text-orange-600 hover:text-orange-700 font-medium">
                        Return to Home
                    </Link>
                </div>
            </div>
        )
    }

    const currentStatus = STATUS_CONFIG[order.status as keyof typeof STATUS_CONFIG] || STATUS_CONFIG.received
    const StatusIcon = currentStatus.icon
    const totalPrice = order.items.reduce((sum, item) => sum + item.priceSnapshot * item.quantity, 0)

    const statusSteps = ['received', 'cooking', 'ready', 'served']
    const currentStepIndex = statusSteps.indexOf(order.status)

    return (
        <div className="min-h-screen bg-gradient-to-br from-gray-50 via-orange-50/20 to-gray-50">
            {/* Header */}
            <div className="bg-white/80 backdrop-blur-md border-b border-gray-200 sticky top-0 z-40">
                <div className="max-w-2xl mx-auto px-4 py-4">
                    <Link to={`/menu/${order.restaurant.slug}`} className="text-orange-600 hover:text-orange-700 text-sm font-semibold transition-colors inline-flex items-center gap-1">
                        ← Back to Menu
                    </Link>
                </div>
            </div>

            <div className="max-w-2xl mx-auto px-4 py-8">
                {/* Status Card */}
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4 }}
                    className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-lg border border-gray-200 p-6 mb-6"
                >
                    <div className="text-center mb-6">
                        <motion.div
                            initial={{ scale: 0.8, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            transition={{ delay: 0.2, type: "spring", stiffness: 200 }}
                            className={`w-20 h-20 mx-auto mb-4 rounded-2xl bg-gradient-to-br ${
                                currentStatus.color === 'blue' ? 'from-blue-500 to-blue-600' :
                                currentStatus.color === 'orange' ? 'from-orange-500 to-orange-600' :
                                currentStatus.color === 'green' ? 'from-green-500 to-green-600' :
                                'from-gray-500 to-gray-600'
                            } flex items-center justify-center shadow-lg`}
                        >
                            <StatusIcon className="w-10 h-10 text-white" />
                        </motion.div>
                        <h1 className="text-2xl font-bold text-gray-900 mb-2">{currentStatus.label}</h1>
                        <p className="text-gray-600">{currentStatus.description}</p>
                    </div>

                    {/* Progress Steps */}
                    <div className="flex items-center justify-between mb-8">
                        {statusSteps.map((step, index) => {
                            const stepConfig = STATUS_CONFIG[step as keyof typeof STATUS_CONFIG]
                            const StepIcon = stepConfig.icon
                            const isCompleted = index <= currentStepIndex
                            const isCurrent = index === currentStepIndex

                            return (
                                <div key={step} className="flex-1 flex flex-col items-center">
                                    <div className={`w-10 h-10 rounded-full flex items-center justify-center mb-2 ${
                                        isCompleted 
                                            ? 'bg-green-100 text-green-600' 
                                            : 'bg-gray-100 text-gray-400'
                                    }`}>
                                        <StepIcon className="w-5 h-5" />
                                    </div>
                                    <span className={`text-xs font-medium ${
                                        isCurrent ? 'text-gray-900' : 'text-gray-500'
                                    }`}>
                                        {stepConfig.label}
                                    </span>
                                    {index < statusSteps.length - 1 && (
                                        <div className={`absolute w-full h-0.5 top-5 left-1/2 ${
                                            isCompleted ? 'bg-green-600' : 'bg-gray-200'
                                        }`} style={{ zIndex: -1 }} />
                                    )}
                                </div>
                            )
                        })}
                    </div>

                    {/* Order Info */}
                    <div className="border-t pt-4">
                        <div className="flex justify-between text-sm mb-2">
                            <span className="text-gray-600">Order ID</span>
                            <span className="font-mono text-gray-900">{order.id.slice(0, 8)}</span>
                        </div>
                        <div className="flex justify-between text-sm mb-2">
                            <span className="text-gray-600">Restaurant</span>
                            <span className="font-medium text-gray-900">{order.restaurant.name}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                            <span className="text-gray-600">Table</span>
                            <span className="font-medium text-gray-900">Table {order.tableNumberSnapshot}</span>
                        </div>
                    </div>
                </motion.div>

                {/* Order Items */}
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2, duration: 0.4 }}
                    className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-lg border border-gray-200 p-6 mb-6"
                >
                    <h2 className="text-lg font-bold text-gray-900 mb-4">Order Items</h2>
                    <div className="space-y-4">
                        {order.items.map((item, index) => (
                            <div key={item.id} className="flex gap-3">
                                <div className="w-16 h-16 rounded-lg bg-gray-100 flex items-center justify-center text-2xl flex-shrink-0">
                                    {getFoodEmoji('default', index)}
                                </div>
                                <div className="flex-1">
                                    <div className="flex justify-between items-start mb-1">
                                        <h3 className="font-semibold text-gray-900">{item.nameSnapshot}</h3>
                                        <span className="font-bold text-gray-900">
                                            {formatCurrency(item.priceSnapshot * item.quantity)}
                                        </span>
                                    </div>
                                    <p className="text-sm text-gray-600">Quantity: {item.quantity}</p>
                                    {item.notes && (
                                        <p className="text-sm text-gray-500 mt-1">Note: {item.notes}</p>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>

                    <div className="border-t mt-6 pt-4">
                        <div className="flex justify-between items-center">
                            <span className="text-lg font-bold text-gray-900">Total</span>
                            <span className="text-2xl font-bold text-gray-900">{formatCurrency(totalPrice)}</span>
                        </div>
                    </div>
                </motion.div>

                {/* Estimated Time */}
                {order.status !== 'served' && (
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.3, duration: 0.4 }}
                        className="bg-gradient-to-br from-orange-50 to-orange-100/50 border border-orange-200 rounded-2xl p-6 text-center shadow-sm"
                    >
                        <motion.div
                            animate={{ rotate: [0, 10, -10, 0] }}
                            transition={{ duration: 2, repeat: Infinity, repeatDelay: 3 }}
                        >
                            <Clock className="w-8 h-8 text-orange-600 mx-auto mb-2" />
                        </motion.div>
                        <p className="text-sm text-gray-600 font-medium">Estimated preparation time</p>
                        <p className="text-2xl font-bold text-gray-900">15-20 mins</p>
                    </motion.div>
                )}
            </div>
        </div>
    )
}
