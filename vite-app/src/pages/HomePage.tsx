import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Star, Clock, TrendingUp, ArrowRight, Zap, Users, Shield, CheckCircle } from 'lucide-react'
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
            .then(res => {
                if (!res.ok) {
                    throw new Error(`Failed to fetch restaurants: ${res.status}`)
                }
                return res.json()
            })
            .then(data => {
                setRestaurants(Array.isArray(data) ? data : [])
                setLoading(false)
            })
            .catch(err => {
                console.error('Failed to fetch restaurants:', err)
                setRestaurants([])
                setLoading(false)
            })
    }, [])

    return (
        <div className="min-h-screen bg-white">
            {/* Navigation */}
            <nav className="fixed top-0 left-0 right-0 z-50 bg-white/80 backdrop-blur-md border-b border-gray-200">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex items-center justify-between h-16">
                        <div className="flex items-center gap-2">
                            <div className="w-8 h-8 bg-orange-500 rounded-lg flex items-center justify-center">
                                <span className="text-white font-bold text-sm">R</span>
                            </div>
                            <span className="text-lg font-semibold text-gray-900">RestaurantOS</span>
                        </div>
                        <div className="flex items-center gap-3">
                            <Link to="/login">
                                <button className="px-4 py-2 text-sm font-medium text-gray-700 hover:text-gray-900 transition-colors">
                                    Login
                                </button>
                            </Link>
                            <Link to="/signup">
                                <button className="px-4 py-2 bg-orange-500 text-white text-sm font-medium rounded-lg hover:bg-orange-600 transition-colors">
                                    Sign Up
                                </button>
                            </Link>
                        </div>
                    </div>
                </div>
            </nav>

            {/* Hero Section */}
            <section className="pt-32 pb-20 px-4 sm:px-6 lg:px-8">
                <div className="max-w-7xl mx-auto">
                    <div className="grid lg:grid-cols-2 gap-12 items-center">
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.5 }}
                        >
                            <div className="inline-flex items-center gap-2 px-3 py-1 bg-orange-50 border border-orange-200 rounded-full mb-6">
                                <div className="w-2 h-2 bg-orange-500 rounded-full animate-pulse" />
                                <span className="text-xs font-medium text-orange-700">Next-gen restaurant technology</span>
                            </div>

                            <h1 className="text-5xl sm:text-6xl font-bold text-gray-900 mb-6 leading-tight">
                                Modern ordering for modern restaurants
                            </h1>

                            <p className="text-xl text-gray-600 mb-8 leading-relaxed">
                                QR-based ordering with real-time kitchen sync. Increase sales by 40% with our intelligent platform built for the future of dining.
                            </p>

                            <div className="flex flex-col sm:flex-row gap-4 mb-12">
                                <Link to="/menu">
                                    <button className="px-6 py-3 bg-orange-500 text-white font-medium rounded-lg hover:bg-orange-600 transition-colors inline-flex items-center gap-2">
                                        View Demo
                                        <ArrowRight size={18} />
                                    </button>
                                </Link>
                                <button className="px-6 py-3 bg-white border border-gray-300 text-gray-700 font-medium rounded-lg hover:bg-gray-50 transition-colors">
                                    Learn More
                                </button>
                            </div>

                            <div className="flex items-center gap-8">
                                <div className="flex items-center gap-2">
                                    <div className="flex -space-x-2">
                                        {[1, 2, 3].map((i) => (
                                            <div key={i} className="w-8 h-8 rounded-full bg-gradient-to-br from-orange-400 to-orange-600 border-2 border-white" />
                                        ))}
                                    </div>
                                    <span className="text-sm text-gray-600">500+ restaurants</span>
                                </div>
                                <div className="flex items-center gap-1">
                                    <Star className="w-4 h-4 fill-orange-500 text-orange-500" />
                                    <span className="font-semibold text-gray-900">4.8</span>
                                    <span className="text-sm text-gray-600">(2.5k reviews)</span>
                                </div>
                            </div>
                        </motion.div>

                        <motion.div
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ duration: 0.5, delay: 0.2 }}
                            className="relative"
                        >
                            <div className="relative rounded-2xl overflow-hidden shadow-2xl border border-gray-200">
                                <div className="aspect-[4/3] bg-gradient-to-br from-orange-50 to-orange-100 flex items-center justify-center">
                                    <div className="text-8xl">🍕</div>
                                </div>
                            </div>
                            <div className="absolute -bottom-6 -right-6 bg-white rounded-xl shadow-lg border border-gray-200 p-4">
                                <div className="flex items-center gap-3">
                                    <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
                                        <TrendingUp className="w-6 h-6 text-green-600" />
                                    </div>
                                    <div>
                                        <div className="text-2xl font-bold text-gray-900">+40%</div>
                                        <div className="text-sm text-gray-600">Sales increase</div>
                                    </div>
                                </div>
                            </div>
                        </motion.div>
                    </div>
                </div>
            </section>

            {/* Stats */}
            <section className="py-16 bg-gray-50 border-y border-gray-200">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
                        {[
                            { value: '500+', label: 'Active Restaurants' },
                            { value: '40%', label: 'Average Sales Increase' },
                            { value: '2x', label: 'Faster Service' },
                            { value: '99.9%', label: 'Uptime SLA' },
                        ].map((stat, i) => (
                            <motion.div 
                                key={i} 
                                className="text-center"
                                initial={{ opacity: 0, y: 20 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ once: true }}
                                transition={{ delay: i * 0.1 }}
                            >
                                <div className="text-4xl font-bold text-gray-900 mb-2">{stat.value}</div>
                                <div className="text-sm text-gray-600">{stat.label}</div>
                            </motion.div>
                        ))}
                    </div>
                </div>
            </section>

            {/* Restaurant Selector */}
            <section className="py-20 px-4 sm:px-6 lg:px-8">
                <div className="max-w-7xl mx-auto">
                    <div className="text-center mb-12">
                        <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 mb-4">
                            Try our demo restaurants
                        </h2>
                        <p className="text-lg text-gray-600 max-w-2xl mx-auto">
                            Experience the platform from a customer's perspective
                        </p>
                    </div>

                    {loading ? (
                        <div className="text-center py-12">
                            <div className="inline-block w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full animate-spin mb-4" />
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
                                        <div className="group bg-white border border-gray-200 rounded-xl overflow-hidden hover:shadow-lg hover:border-orange-200 transition-all">
                                            <div className="relative h-48 overflow-hidden">
                                                <div
                                                    className="absolute inset-0 bg-gradient-to-br from-orange-400 to-orange-600 group-hover:scale-105 transition-transform duration-300"
                                                    style={{
                                                        backgroundColor: restaurant.themePrimary || '#f97316',
                                                    }}
                                                />
                                                <div className="absolute inset-0 flex items-center justify-center">
                                                    <div className="text-white text-6xl font-bold opacity-20">
                                                        {restaurant.cuisine?.charAt(0) || 'R'}
                                                    </div>
                                                </div>
                                                <div className="absolute top-3 right-3 bg-white/90 backdrop-blur-sm px-2 py-1 rounded-lg flex items-center gap-1">
                                                    <Star className="w-3 h-3 fill-orange-500 text-orange-500" />
                                                    <span className="text-sm font-semibold text-gray-900">{restaurant.rating || 4.5}</span>
                                                </div>
                                            </div>

                                            <div className="p-5">
                                                <h3 className="text-lg font-semibold text-gray-900 mb-1 group-hover:text-orange-600 transition-colors">
                                                    {restaurant.name}
                                                </h3>
                                                <p className="text-sm text-gray-600 mb-3">{restaurant.cuisine || 'International'} Cuisine</p>
                                                <div className="flex items-center justify-between">
                                                    <div className="flex items-center gap-1 text-sm text-gray-600">
                                                        <Clock size={14} />
                                                        <span>{restaurant.deliveryTime || '30 mins'}</span>
                                                    </div>
                                                    <ArrowRight className="w-4 h-4 text-orange-500 group-hover:translate-x-1 transition-transform" />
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

            {/* Pricing Section */}
            <section className="py-20 bg-gray-50 px-4 sm:px-6 lg:px-8">
                <div className="max-w-6xl mx-auto">
                    <div className="text-center mb-12">
                        <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 mb-4">
                            Simple, transparent pricing
                        </h2>
                        <p className="text-lg text-gray-600">
                            Choose the plan that fits your business
                        </p>
                    </div>

                    <div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto">
                        {/* Starter Plan */}
                        <motion.div
                            className="bg-white border border-gray-200 rounded-xl p-8 hover:shadow-lg transition-shadow"
                            initial={{ opacity: 0, y: 20 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true }}
                            transition={{ delay: 0.1 }}
                        >
                            <div className="text-4xl mb-4">🍔</div>
                            <h3 className="text-2xl font-bold text-gray-900 mb-2">Starter</h3>
                            <p className="text-gray-600 mb-6">Perfect for food trucks, small restaurants & cafes</p>
                            <div className="flex items-baseline gap-2 mb-6">
                                <span className="text-5xl font-bold text-gray-900">$29</span>
                                <span className="text-gray-600">/month</span>
                            </div>

                            <ul className="space-y-3 mb-8">
                                {[
                                    'QR code ordering system',
                                    'Real-time kitchen display',
                                    'Up to 100 menu items',
                                    '1 restaurant location',
                                    '5GB database storage',
                                    'Basic analytics',
                                    'Email support'
                                ].map((feature, i) => (
                                    <li key={i} className="flex items-start gap-2">
                                        <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" />
                                        <span className="text-sm text-gray-700">{feature}</span>
                                    </li>
                                ))}
                            </ul>

                            <Link to="/checkout?plan=starter">
                                <button className="w-full py-3 bg-white border border-gray-300 text-gray-700 font-medium rounded-lg hover:bg-gray-50 transition-colors">
                                    Get Started
                                </button>
                            </Link>
                        </motion.div>

                        {/* Professional Plan */}
                        <motion.div
                            className="bg-white border-2 border-orange-500 rounded-xl p-8 relative shadow-lg"
                            initial={{ opacity: 0, y: 20 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true }}
                            transition={{ delay: 0.2 }}
                        >
                            <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-orange-500 text-white px-4 py-1 rounded-full text-sm font-medium">
                                Most Popular
                            </div>
                            
                            <div className="text-4xl mb-4">🍽️</div>
                            <h3 className="text-2xl font-bold text-gray-900 mb-2">Professional</h3>
                            <p className="text-gray-600 mb-6">For growing restaurants & chains</p>
                            <div className="flex items-baseline gap-2 mb-6">
                                <span className="text-5xl font-bold text-gray-900">$79</span>
                                <span className="text-gray-600">/month</span>
                            </div>

                            <ul className="space-y-3 mb-8">
                                {[
                                    'Everything in Starter, plus:',
                                    'Unlimited menu items',
                                    'Up to 5 restaurant locations',
                                    '20GB database storage',
                                    'Advanced analytics & reports',
                                    'Custom branding & themes',
                                    'Table & session management',
                                    'Priority support (24/7)'
                                ].map((feature, i) => (
                                    <li key={i} className="flex items-start gap-2">
                                        <CheckCircle className="w-5 h-5 text-orange-500 flex-shrink-0 mt-0.5" />
                                        <span className={`text-sm ${i === 0 ? 'font-semibold text-gray-900' : 'text-gray-700'}`}>{feature}</span>
                                    </li>
                                ))}
                            </ul>

                            <Link to="/checkout?plan=professional">
                                <button className="w-full py-3 bg-orange-500 text-white font-medium rounded-lg hover:bg-orange-600 transition-colors">
                                    Get Started
                                </button>
                            </Link>
                        </motion.div>
                    </div>

                    {/* What's Included */}
                    <motion.div 
                        className="mt-16 bg-white border border-gray-200 rounded-xl p-8"
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                    >
                        <h3 className="text-xl font-bold text-gray-900 mb-6 text-center">All plans include</h3>
                        <div className="grid md:grid-cols-3 gap-6">
                            {[
                                { icon: Shield, title: 'Server Hosting', desc: '99.9% uptime guarantee' },
                                { icon: TrendingUp, title: 'Database Storage', desc: 'PostgreSQL with backups' },
                                { icon: Zap, title: 'Real-Time Sync', desc: 'WebSocket connections' }
                            ].map((item, i) => (
                                <div key={i} className="text-center">
                                    <div className="inline-flex items-center justify-center w-12 h-12 bg-orange-100 rounded-lg mb-3">
                                        <item.icon className="w-6 h-6 text-orange-600" />
                                    </div>
                                    <h4 className="font-semibold text-gray-900 mb-1">{item.title}</h4>
                                    <p className="text-sm text-gray-600">{item.desc}</p>
                                </div>
                            ))}
                        </div>
                        <p className="text-center text-sm text-gray-500 mt-6">
                            All plans include SSL certificates, CDN delivery, automated backups, and security monitoring. No hidden fees.
                        </p>
                    </motion.div>
                </div>
            </section>

            {/* Features */}
            <section className="py-20 px-4 sm:px-6 lg:px-8">
                <div className="max-w-7xl mx-auto">
                    <div className="text-center mb-12">
                        <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 mb-4">
                            Everything you need to succeed
                        </h2>
                        <p className="text-lg text-gray-600 max-w-2xl mx-auto">
                            Built for modern restaurants with enterprise-grade reliability
                        </p>
                    </div>

                    <div className="grid md:grid-cols-3 gap-8">
                        {[
                            {
                                icon: Zap,
                                title: 'Real-time Orders',
                                desc: 'Orders reach your kitchen instantly via WebSocket technology',
                            },
                            {
                                icon: TrendingUp,
                                title: 'Increase Sales',
                                desc: 'Boost revenue by 40% with smart menus and upselling',
                            },
                            {
                                icon: Users,
                                title: 'Multi-location',
                                desc: 'Perfect for chains with complete data isolation',
                            },
                            {
                                icon: Clock,
                                title: 'Save Time',
                                desc: '2x faster service with automated workflows',
                            },
                            {
                                icon: Shield,
                                title: 'Enterprise Security',
                                desc: '99.9% uptime with bank-grade security',
                            },
                            {
                                icon: Star,
                                title: 'Beautiful Design',
                                desc: 'Mobile-first interface customers love',
                            },
                        ].map((feature, i) => (
                            <motion.div
                                key={i}
                                className="bg-white border border-gray-200 rounded-xl p-6 hover:shadow-lg hover:border-orange-200 transition-all"
                                initial={{ opacity: 0, y: 20 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ once: true }}
                                transition={{ delay: i * 0.1 }}
                            >
                                <div className="w-12 h-12 bg-orange-100 rounded-lg flex items-center justify-center mb-4">
                                    <feature.icon className="w-6 h-6 text-orange-600" />
                                </div>
                                <h3 className="text-lg font-semibold text-gray-900 mb-2">{feature.title}</h3>
                                <p className="text-gray-600 text-sm leading-relaxed">{feature.desc}</p>
                            </motion.div>
                        ))}
                    </div>
                </div>
            </section>

            {/* CTA */}
            <section className="py-20 bg-orange-500 px-4 sm:px-6 lg:px-8">
                <div className="max-w-4xl mx-auto text-center">
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                    >
                        <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4">
                            Ready to transform your restaurant?
                        </h2>
                        <p className="text-xl text-white/90 mb-8">
                            Join hundreds of restaurants already using our platform
                        </p>
                        <div className="flex flex-col sm:flex-row gap-4 justify-center">
                            <Link to="/menu">
                                <button className="px-8 py-3 bg-white text-orange-500 font-medium rounded-lg hover:bg-gray-50 transition-colors inline-flex items-center gap-2">
                                    Try Demo
                                    <ArrowRight size={18} />
                                </button>
                            </Link>
                            <button className="px-8 py-3 bg-orange-600 text-white font-medium rounded-lg hover:bg-orange-700 transition-colors">
                                Contact Sales
                            </button>
                        </div>
                    </motion.div>
                </div>
            </section>

            {/* Footer */}
            <footer className="py-12 bg-gray-50 border-t border-gray-200 px-4 sm:px-6 lg:px-8">
                <div className="max-w-7xl mx-auto">
                    <div className="flex flex-col md:flex-row items-center justify-between gap-4">
                        <div className="flex items-center gap-2">
                            <div className="w-8 h-8 bg-orange-500 rounded-lg flex items-center justify-center">
                                <span className="text-white font-bold text-sm">R</span>
                            </div>
                            <span className="text-lg font-semibold text-gray-900">RestaurantOS</span>
                        </div>
                        <p className="text-sm text-gray-600">© 2024 RestaurantOS. All rights reserved.</p>
                        <div className="flex items-center gap-6 text-sm text-gray-600">
                            <a href="#" className="hover:text-gray-900 transition-colors">Privacy</a>
                            <a href="#" className="hover:text-gray-900 transition-colors">Terms</a>
                            <a href="#" className="hover:text-gray-900 transition-colors">Contact</a>
                        </div>
                    </div>
                </div>
            </footer>
        </div>
    )
}
