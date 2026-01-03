import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Star, Clock, TrendingUp, ArrowRight, Zap, Users, Shield } from 'lucide-react'
import { Link } from 'react-router-dom'

interface Restaurant {
    id: string
    name: string
    slug: string
    cuisine: string | null
    emoji: string | null
    rating: number | null
    deliveryTime: string | null
    themePrimary: string | null
}

export default function HomePage() {
    const [restaurants, setRestaurants] = useState<Restaurant[]>([])
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        fetch('http://localhost:5001/api/restaurants')
            .then(res => res.json())
            .then(data => {
                setRestaurants(data)
                setLoading(false)
            })
            .catch(err => {
                console.error('Failed to fetch restaurants:', err)
                setLoading(false)
            })
    }, [])

    return (
        <div className="min-h-screen bg-white">
            {/* Navigation */}
            <nav className="border-b bg-white sticky top-0 z-50">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex items-center justify-between h-20">
                        <div className="flex items-center gap-3">
                            <div className="w-12 h-12 bg-orange-500 rounded-xl flex items-center justify-center">
                                <span className="text-white font-bold text-2xl">R</span>
                            </div>
                            <span className="text-2xl font-bold text-gray-900">RestaurantOS</span>
                        </div>
                        <div className="flex items-center gap-3">
                            <Link to="/login">
                                <button className="px-6 py-2.5 text-gray-700 hover:text-gray-900 font-semibold transition-colors">
                                    Login
                                </button>
                            </Link>
                            <Link to="/signup">
                                <button className="px-6 py-2.5 bg-orange-500 text-white rounded-lg font-semibold hover:bg-orange-600 transition-colors">
                                    Sign Up
                                </button>
                            </Link>
                        </div>
                    </div>
                </div>
            </nav>

            {/* Hero Section */}
            <section className="relative bg-gradient-to-b from-orange-50 to-white py-20">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="grid lg:grid-cols-2 gap-12 items-center">
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.6 }}
                        >
                            <h1 className="text-5xl sm:text-6xl font-bold text-gray-900 mb-6 leading-tight">
                                Order food from your
                                <span className="text-orange-500"> favorite restaurants</span>
                            </h1>

                            <p className="text-xl text-gray-600 mb-8">
                                QR-based ordering system with real-time kitchen sync. Increase sales by 40% with our smart platform.
                            </p>

                            <div className="flex flex-col sm:flex-row gap-4 mb-8">
                                <Link to="/menu">
                                    <button className="px-8 py-4 bg-orange-500 text-white rounded-xl font-bold text-lg hover:bg-orange-600 transition-colors flex items-center justify-center gap-2 shadow-lg shadow-orange-500/30">
                                        View Live Demo
                                        <ArrowRight size={20} />
                                    </button>
                                </Link>
                            </div>

                            <div className="flex items-center gap-6">
                                <div className="flex items-center gap-2">
                                    <div className="flex -space-x-2">
                                        {[1, 2, 3, 4].map((i) => (
                                            <div key={i} className="w-10 h-10 rounded-full bg-orange-400 border-2 border-white" />
                                        ))}
                                    </div>
                                    <span className="text-sm text-gray-600 font-medium">500+ restaurants</span>
                                </div>
                                <div className="flex items-center gap-1">
                                    <Star className="w-5 h-5 fill-yellow-400 text-yellow-400" />
                                    <span className="font-bold text-gray-900">4.8</span>
                                    <span className="text-sm text-gray-600">(2.5k reviews)</span>
                                </div>
                            </div>
                        </motion.div>

                        <motion.div
                            className="relative"
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ duration: 0.6, delay: 0.2 }}
                        >
                            <div className="relative rounded-3xl overflow-hidden shadow-2xl">
                                <div className="aspect-[4/3] bg-gradient-to-br from-orange-100 to-red-100 flex items-center justify-center">
                                    <div className="text-9xl">🍕</div>
                                </div>
                            </div>
                        </motion.div>
                    </div>
                </div>
            </section>

            {/* Stats */}
            <section className="py-16 bg-gray-50">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
                        {[
                            { value: '500+', label: 'Restaurants' },
                            { value: '40%', label: 'More Orders' },
                            { value: '2x', label: 'Faster Service' },
                            { value: '99.9%', label: 'Uptime' },
                        ].map((stat, i) => (
                            <div key={i} className="text-center">
                                <div className="text-4xl font-black text-orange-500 mb-2">{stat.value}</div>
                                <div className="text-gray-600 font-medium">{stat.label}</div>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* Restaurant Selector */}
            <section className="py-20 bg-white">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="text-center mb-12">
                        <h2 className="text-4xl font-bold text-gray-900 mb-4">
                            Choose Your Restaurant
                        </h2>
                        <p className="text-xl text-gray-600">
                            Browse our demo restaurants and start ordering
                        </p>
                    </div>

                    {loading ? (
                        <div className="text-center py-12">
                            <div className="text-4xl mb-4">⏳</div>
                            <p className="text-gray-600">Loading restaurants...</p>
                        </div>
                    ) : (
                        <div className="grid md:grid-cols-3 gap-6">
                            {restaurants.map((restaurant, i) => (
                                <motion.div
                                    key={restaurant.id}
                                    initial={{ opacity: 0, y: 20 }}
                                    whileInView={{ opacity: 1, y: 0 }}
                                    viewport={{ once: true }}
                                    transition={{ delay: i * 0.1 }}
                                >
                                    <Link to={`/menu/${restaurant.slug}`}>
                                        <div className="bg-white border-2 border-gray-100 rounded-2xl overflow-hidden hover:shadow-2xl hover:border-orange-200 transition-all cursor-pointer group">
                                            {/* Restaurant Image Header */}
                                            <div className="relative h-48 overflow-hidden">
                                                <div
                                                    className="absolute inset-0 bg-gradient-to-br from-orange-400 to-red-500 opacity-90 group-hover:scale-110 transition-transform duration-500"
                                                    style={{
                                                        backgroundColor: restaurant.themePrimary || '#f97316',
                                                        backgroundImage: 'url("data:image/svg+xml,%3Csvg width="60" height="60" viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg"%3E%3Cg fill="none" fill-rule="evenodd"%3E%3Cg fill="%23ffffff" fill-opacity="0.1"%3E%3Cpath d="M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z"/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")'
                                                    }}
                                                />
                                                <div className="absolute inset-0 flex items-center justify-center">
                                                    <div className="text-white text-6xl font-bold opacity-20">
                                                        {restaurant.cuisine?.charAt(0) || 'R'}
                                                    </div>
                                                </div>
                                                <div className="absolute top-4 right-4 bg-white/90 backdrop-blur-sm px-3 py-1.5 rounded-full flex items-center gap-1">
                                                    <Star className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                                                    <span className="font-bold text-gray-900">{restaurant.rating || 4.5}</span>
                                                </div>
                                            </div>

                                            {/* Restaurant Info */}
                                            <div className="p-6">
                                                <h3 className="text-xl font-bold text-gray-900 mb-2 group-hover:text-orange-600 transition-colors">
                                                    {restaurant.name}
                                                </h3>

                                                <p className="text-gray-600 mb-4">{restaurant.cuisine || 'International'} Cuisine</p>

                                                <div className="flex items-center justify-between">
                                                    <div className="flex items-center gap-1 text-sm text-gray-600">
                                                        <Clock size={16} />
                                                        <span>{restaurant.deliveryTime || '30 mins'}</span>
                                                    </div>
                                                    <ArrowRight className="w-5 h-5 text-orange-500 group-hover:translate-x-1 transition-transform" />
                                                </div>
                                            </div>
                                        </div>
                                    </Link>
                                </motion.div>
                            ))}
                        </div>
                    )}
                </div>
            </section>

            {/* Features */}
            <section className="py-20">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="text-center mb-16">
                        <h2 className="text-4xl font-bold text-gray-900 mb-4">
                            Why restaurants love us
                        </h2>
                        <p className="text-xl text-gray-600">
                            Everything you need to run a modern restaurant
                        </p>
                    </div>

                    <div className="grid md:grid-cols-3 gap-8">
                        {[
                            {
                                icon: Zap,
                                title: 'Instant Orders',
                                desc: 'Orders reach your kitchen in real-time via WebSocket technology',
                            },
                            {
                                icon: TrendingUp,
                                title: 'Boost Sales',
                                desc: 'Increase orders by 40% with smart menus and upselling',
                            },
                            {
                                icon: Users,
                                title: 'Multi-Location',
                                desc: 'Perfect for restaurant chains with complete data isolation',
                            },
                            {
                                icon: Clock,
                                title: 'Save Time',
                                desc: '2x faster service with automated workflows',
                            },
                            {
                                icon: Shield,
                                title: 'Secure & Reliable',
                                desc: '99.9% uptime with enterprise-grade security',
                            },
                            {
                                icon: Star,
                                title: 'Beautiful Menus',
                                desc: 'Mobile-first design that customers love',
                            },
                        ].map((feature, i) => (
                            <motion.div
                                key={i}
                                className="p-8 rounded-2xl bg-white border border-gray-100 hover:shadow-lg transition-shadow"
                                initial={{ opacity: 0, y: 20 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ once: true }}
                                transition={{ delay: i * 0.1 }}
                            >
                                <div className="w-14 h-14 rounded-xl bg-orange-100 flex items-center justify-center mb-6">
                                    <feature.icon className="w-7 h-7 text-orange-500" />
                                </div>
                                <h3 className="text-xl font-bold text-gray-900 mb-3">{feature.title}</h3>
                                <p className="text-gray-600 leading-relaxed">{feature.desc}</p>
                            </motion.div>
                        ))}
                    </div>
                </div>
            </section>

            {/* CTA */}
            <section className="py-20 bg-orange-500">
                <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
                    <h2 className="text-4xl sm:text-5xl font-bold text-white mb-6">
                        Ready to transform your restaurant?
                    </h2>
                    <p className="text-xl text-white/90 mb-8">
                        Join hundreds of restaurants already using our platform
                    </p>
                    <Link to="/menu">
                        <button className="px-10 py-5 bg-white text-orange-500 rounded-xl font-bold text-xl hover:bg-gray-50 transition-colors inline-flex items-center gap-3 shadow-xl">
                            Try Demo Now
                            <ArrowRight size={24} />
                        </button>
                    </Link>
                </div>
            </section>

            {/* Footer */}
            <footer className="py-12 bg-gray-50 border-t">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center text-gray-600">
                    <p>© 2024 RestaurantOS. Built with React & Vite</p>
                </div>
            </footer>
        </div>
    )
}
