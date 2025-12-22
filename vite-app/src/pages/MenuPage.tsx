import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useNavigate, useParams } from 'react-router-dom'
import { Search, ShoppingCart, X, MapPin, Star, Clock } from 'lucide-react'
import { formatCurrency } from '../lib/utils'
import { getSpiceEmoji } from '../lib/foodEmojis'
import toast, { Toaster } from 'react-hot-toast'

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
    categories: Category[]
}

export default function MenuPage() {
    const navigate = useNavigate()
    const { restaurantSlug } = useParams<{ restaurantSlug?: string }>()
    const [restaurant, setRestaurant] = useState<Restaurant | null>(null)
    const [loading, setLoading] = useState(true)
    const [cart, setCart] = useState<Map<string, any>>(new Map())
    const [searchQuery, setSearchQuery] = useState('')
    const [isCartOpen, setIsCartOpen] = useState(false)
    const [activeCategory, setActiveCategory] = useState<string>('')
    const [placingOrder, setPlacingOrder] = useState(false)

    useEffect(() => {
        // Use slug from URL or default to bella-italia
        const slug = restaurantSlug || 'bella-italia'
        
        // Fetch restaurant data from API
        fetch(`http://localhost:5001/api/restaurants/${slug}`)
            .then(res => res.json())
            .then(data => {
                setRestaurant(data)
                setLoading(false)
                if (data.categories.length > 0) {
                    setActiveCategory(data.categories[0].id)
                }
            })
            .catch(err => {
                console.error('Failed to fetch restaurant:', err)
                setLoading(false)
            })
    }, [restaurantSlug])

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
            <div className="min-h-screen bg-white flex items-center justify-center">
                <div className="text-center">
                    <div className="text-4xl mb-4">🍽️</div>
                    <p className="text-gray-600">Loading menu...</p>
                </div>
            </div>
        )
    }

    if (!restaurant) {
        return (
            <div className="min-h-screen bg-white flex items-center justify-center">
                <div className="text-center">
                    <p className="text-gray-600">Restaurant not found</p>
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
            newCart.set(item.id, { ...item, quantity: 1 })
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

        setPlacingOrder(true)

        try {
            const orderItems = Array.from(cart.values()).map(item => ({
                id: item.id,
                name: item.name,
                price: item.price,
                quantity: item.quantity,
                notes: null
            }))

            const response = await fetch('http://localhost:5001/api/orders', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    restaurantId: restaurant.id,
                    tableNumber: 1,
                    items: orderItems
                })
            })

            if (!response.ok) {
                throw new Error('Failed to place order')
            }

            const order = await response.json()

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
            <div className="min-h-screen bg-white">
                {/* Top Bar */}
                <div className="bg-white border-b sticky top-0 z-40 shadow-sm">
                    <div className="max-w-6xl mx-auto px-4 py-3">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div 
                                    className="w-10 h-10 rounded-lg flex items-center justify-center text-white font-bold text-sm"
                                    style={{ backgroundColor: restaurant.themePrimary || '#ef4444' }}
                                >
                                    {restaurant.name.substring(0, 2).toUpperCase()}
                                </div>
                                <div>
                                    <h1 className="text-lg font-bold text-gray-900">{restaurant.name}</h1>
                                    <p className="text-xs text-gray-500 flex items-center gap-1">
                                        <MapPin size={12} />
                                        Table 1
                                    </p>
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                <div className="flex items-center gap-1 text-sm">
                                    <Star className="w-4 h-4 fill-green-600 text-green-600" />
                                    <span className="font-semibold text-gray-900">{restaurant.rating || 4.5}</span>
                                </div>
                                <div className="w-px h-4 bg-gray-300" />
                                <div className="flex items-center gap-1 text-sm text-gray-600">
                                    <Clock size={14} />
                                    <span>{restaurant.deliveryTime || '30 mins'}</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Search Bar */}
                <div className="bg-gray-50 border-b sticky top-[73px] z-30">
                    <div className="max-w-6xl mx-auto px-4 py-4">
                        <div className="relative">
                            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Search for dishes..."
                                className="w-full pl-11 pr-4 py-3 bg-white border border-gray-200 rounded-lg focus:outline-none focus:border-orange-500 text-sm"
                            />
                        </div>
                    </div>
                </div>

                {/* Category Tabs */}
                <div className="bg-white border-b sticky top-[145px] z-20">
                    <div className="max-w-6xl mx-auto px-4">
                        <div className="flex gap-6 overflow-x-auto scrollbar-hide py-3">
                            {restaurant.categories.map((category) => (
                                <button
                                    key={category.id}
                                    onClick={() => {
                                        const element = document.getElementById(`category-${category.id}`)
                                        element?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                                        setActiveCategory(category.id)
                                    }}
                                    className={`text-sm font-medium whitespace-nowrap pb-2 border-b-2 transition-colors ${
                                        activeCategory === category.id
                                            ? 'text-orange-600 border-orange-600'
                                            : 'text-gray-600 border-transparent hover:text-gray-900 hover:border-gray-300'
                                    }`}
                                >
                                    {category.name}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Menu Items */}
                <div className="max-w-6xl mx-auto px-4 py-6 pb-32">
                    {filteredCategories.map((category, categoryIndex) => (
                        <div key={category.id} id={`category-${category.id}`} className="mb-10">
                            <div className="mb-5">
                                <h2 className="text-2xl font-bold text-gray-900 mb-1">{category.name}</h2>
                                <div className="w-16 h-1 bg-orange-500 rounded-full"></div>
                            </div>
                            
                            <div className="space-y-4">
                                {category.menuItems.map((item, itemIndex) => {
                                    const cartItem = cart.get(item.id)
                                    const quantity = cartItem?.quantity || 0

                                    return (
                                        <div
                                            key={item.id}
                                            className="flex gap-4 bg-white border border-gray-100 rounded-xl p-4 hover:shadow-md transition-shadow"
                                        >
                                            <div className="flex-1 min-w-0">
                                                <h3 className="font-semibold text-gray-900 text-base mb-1">{item.name}</h3>
                                                
                                                {/* Dietary Tags */}
                                                <div className="flex items-center gap-1.5 mb-2">
                                                    {item.isVegetarian && (
                                                        <span className="inline-flex items-center gap-0.5 px-2 py-0.5 bg-green-100 text-green-700 rounded text-xs font-medium">
                                                            🌱 Veg
                                                        </span>
                                                    )}
                                                    {item.isVegan && (
                                                        <span className="inline-flex items-center gap-0.5 px-2 py-0.5 bg-green-100 text-green-700 rounded text-xs font-medium">
                                                            🌿 Vegan
                                                        </span>
                                                    )}
                                                    {item.isGlutenFree && (
                                                        <span className="inline-flex items-center gap-0.5 px-2 py-0.5 bg-amber-100 text-amber-700 rounded text-xs font-medium">
                                                            🌾 GF
                                                        </span>
                                                    )}
                                                    {item.spiceLevel > 0 && (
                                                        <span className="inline-flex items-center gap-0.5 px-2 py-0.5 bg-red-100 text-red-700 rounded text-xs font-medium">
                                                            {getSpiceEmoji(item.spiceLevel)} Spicy
                                                        </span>
                                                    )}
                                                </div>
                                                
                                                <p className="text-sm text-gray-500 mb-3">{item.description}</p>
                                                
                                                <div className="flex items-center justify-between">
                                                    <span className="text-base font-bold text-gray-900">
                                                        {formatCurrency(item.price)}
                                                    </span>

                                                    <div>
                                                        {quantity === 0 ? (
                                                            <button
                                                                onClick={() => handleAddToCart(item)}
                                                                className="px-8 py-2 bg-white border-2 border-green-600 text-green-600 rounded-lg font-bold text-sm hover:bg-green-50 transition-colors"
                                                            >
                                                                ADD
                                                            </button>
                                                        ) : (
                                                            <div className="flex items-center gap-3 bg-green-600 rounded-lg px-2 py-1.5">
                                                                <button
                                                                    onClick={() => handleUpdateQuantity(item.id, -1)}
                                                                    className="text-white font-bold text-lg w-6 h-6 flex items-center justify-center"
                                                                >
                                                                    −
                                                                </button>
                                                                <span className="text-white font-bold min-w-[20px] text-center">
                                                                    {quantity}
                                                                </span>
                                                                <button
                                                                    onClick={() => handleUpdateQuantity(item.id, 1)}
                                                                    className="text-white font-bold text-lg w-6 h-6 flex items-center justify-center"
                                                                >
                                                                    +
                                                                </button>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="relative w-32 h-32 flex-shrink-0">
                                                {item.imageUrl ? (
                                                    <img 
                                                        src={item.imageUrl} 
                                                        alt={item.name}
                                                        className="w-full h-full rounded-xl object-cover"
                                                    />
                                                ) : (
                                                    <div className="w-full h-full rounded-xl overflow-hidden bg-gradient-to-br from-orange-100 to-red-100 flex items-center justify-center">
                                                        <div className="text-gray-400 text-sm font-medium">No Image</div>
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
                    <div className="fixed bottom-0 left-0 right-0 z-50 bg-white border-t shadow-lg">
                        <div className="max-w-6xl mx-auto px-4 py-3">
                            <button
                                onClick={() => setIsCartOpen(true)}
                                className="w-full bg-green-600 text-white rounded-lg py-4 font-bold flex items-center justify-between px-6 hover:bg-green-700 transition-colors"
                            >
                                <div className="flex items-center gap-3">
                                    <div className="bg-white/20 rounded px-2 py-1">
                                        <span className="text-sm font-bold">{totalItems}</span>
                                    </div>
                                    <span>View Cart</span>
                                </div>
                                <span className="text-lg">{formatCurrency(totalPrice)}</span>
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
                                className="fixed inset-x-0 bottom-0 z-50 bg-white rounded-t-3xl max-h-[80vh] flex flex-col"
                                initial={{ y: '100%' }}
                                animate={{ y: 0 }}
                                exit={{ y: '100%' }}
                                transition={{ type: 'spring', damping: 30 }}
                            >
                                <div className="flex justify-center pt-3 pb-2">
                                    <div className="w-12 h-1 bg-gray-300 rounded-full" />
                                </div>

                                <div className="px-6 py-4 border-b">
                                    <div className="flex items-center justify-between">
                                        <h2 className="text-xl font-bold text-gray-900">Cart ({totalItems} items)</h2>
                                        <button
                                            onClick={() => setIsCartOpen(false)}
                                            className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center"
                                        >
                                            <X size={18} />
                                        </button>
                                    </div>
                                </div>

                                <div className="flex-1 overflow-y-auto px-6 py-4">
                                    <div className="space-y-4">
                                        {Array.from(cart.values()).map((item) => {
                                            return (
                                                <div key={item.id} className="flex gap-3 items-start">
                                                    <div className="w-16 h-16 rounded-lg overflow-hidden bg-gradient-to-br from-orange-100 to-red-100 flex-shrink-0 flex items-center justify-center">
                                                        {item.imageUrl ? (
                                                            <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
                                                        ) : (
                                                            <div className="text-gray-400 text-xs">No Image</div>
                                                        )}
                                                    </div>

                                                    <div className="flex-1 min-w-0">
                                                        <h3 className="font-semibold text-gray-900 text-sm mb-1">{item.name}</h3>
                                                        <p className="text-sm font-bold text-gray-900">
                                                            {formatCurrency(item.price * item.quantity)}
                                                        </p>
                                                    </div>

                                                    <div className="flex items-center gap-2 border border-gray-300 rounded px-2 py-1">
                                                        <button
                                                            onClick={() => handleUpdateQuantity(item.id, -1)}
                                                            className="text-green-600 font-bold"
                                                        >
                                                            −
                                                        </button>
                                                        <span className="font-semibold text-sm min-w-[20px] text-center">
                                                            {item.quantity}
                                                        </span>
                                                        <button
                                                            onClick={() => handleUpdateQuantity(item.id, 1)}
                                                            className="text-green-600 font-bold"
                                                        >
                                                            +
                                                        </button>
                                                    </div>
                                                </div>
                                            )
                                        })}
                                    </div>
                                </div>

                                <div className="border-t px-6 py-4 space-y-4">
                                    <div className="flex items-center justify-between text-lg font-bold">
                                        <span>Total</span>
                                        <span>{formatCurrency(totalPrice)}</span>
                                    </div>
                                    <button 
                                        onClick={handlePlaceOrder}
                                        disabled={placingOrder}
                                        className="w-full bg-green-600 text-white rounded-lg py-4 font-bold hover:bg-green-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
                                    >
                                        {placingOrder ? 'Placing Order...' : 'Place Order'}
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
