import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { TrendingUp, DollarSign, Users, ExternalLink, Settings } from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';

interface Restaurant {
    id: string;
    name: string;
    slug: string;
    cuisine: string;
    emoji: string;
    rating: number;
    deliveryTime: string;
}

interface RestaurantStats {
    slug: string;
    revenue: number;
    orders: number;
    sessions: number;
}

const SuperAdminPage = () => {
    const navigate = useNavigate();
    const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
    const [stats, setStats] = useState<{ [key: string]: RestaurantStats }>({});
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchRestaurants();
    }, []);

    const fetchRestaurants = async () => {
        try {
            const res = await fetch('http://localhost:5001/api/restaurants');
            const data = await res.json();
            setRestaurants(data);
            
            // Fetch stats for each restaurant
            for (const restaurant of data) {
                fetchRestaurantStats(restaurant.slug);
            }
            
            setLoading(false);
        } catch (error) {
            console.error('Error fetching restaurants:', error);
            toast.error('Failed to load restaurants');
            setLoading(false);
        }
    };

    const fetchRestaurantStats = async (slug: string) => {
        try {
            const res = await fetch(`http://localhost:5001/api/restaurants/${slug}/analytics`);
            const data = await res.json();
            setStats(prev => ({
                ...prev,
                [slug]: {
                    slug,
                    revenue: data.revenue?.total || 0,
                    orders: data.orders?.total || 0,
                    sessions: data.sessions?.total || 0
                }
            }));
        } catch (error) {
            console.error(`Error fetching stats for ${slug}:`, error);
        }
    };

    const totalRevenue = Object.values(stats).reduce((sum, s) => sum + s.revenue, 0);
    const totalOrders = Object.values(stats).reduce((sum, s) => sum + s.orders, 0);
    const totalSessions = Object.values(stats).reduce((sum, s) => sum + s.sessions, 0);

    if (loading) {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center">
                <div className="text-center">
                    <div className="w-12 h-12 border-4 border-orange-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                    <p className="text-gray-600 font-medium">Loading dashboard...</p>
                </div>
            </div>
        );
    }

    return (
        <>
            <Toaster position="top-center" />
            <div className="min-h-screen bg-gradient-to-br from-gray-50 via-orange-50/20 to-gray-50">
                {/* Header */}
                <div className="bg-white/80 backdrop-blur-xl border-b border-gray-200 sticky top-0 z-40 shadow-sm">
                    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
                        <div className="flex items-center justify-between">
                            <div>
                                <h1 className="text-3xl font-bold bg-gradient-to-r from-gray-900 to-gray-700 bg-clip-text text-transparent">Super Admin Dashboard</h1>
                                <p className="text-sm text-gray-600 mt-1">Manage all restaurants from one place</p>
                            </div>
                            <div className="flex items-center gap-3">
                                <button
                                    onClick={() => navigate('/')}
                                    className="px-4 py-2 text-sm font-medium bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 rounded-xl transition-all shadow-sm hover:shadow"
                                >
                                    Back to Home
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
                    {/* Overview Stats */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.1 }}
                            className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 hover:shadow-lg transition-all"
                        >
                            <div className="flex items-center gap-4">
                                <div className="w-14 h-14 bg-gradient-to-br from-green-500 to-green-600 rounded-xl flex items-center justify-center shadow-lg">
                                    <DollarSign className="w-7 h-7 text-white" />
                                </div>
                                <div>
                                    <div className="text-sm text-gray-600 font-medium">Total Revenue (Today)</div>
                                    <div className="text-2xl font-bold text-gray-900">${totalRevenue.toFixed(2)}</div>
                                </div>
                            </div>
                        </motion.div>

                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.2 }}
                            className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 hover:shadow-lg transition-all"
                        >
                            <div className="flex items-center gap-4">
                                <div className="w-14 h-14 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center shadow-lg">
                                    <TrendingUp className="w-7 h-7 text-white" />
                                </div>
                                <div>
                                    <div className="text-sm text-gray-600 font-medium">Total Orders (Today)</div>
                                    <div className="text-2xl font-bold text-gray-900">{totalOrders}</div>
                                </div>
                            </div>
                        </motion.div>

                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.3 }}
                            className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 hover:shadow-lg transition-all"
                        >
                            <div className="flex items-center gap-4">
                                <div className="w-14 h-14 bg-gradient-to-br from-purple-500 to-purple-600 rounded-xl flex items-center justify-center shadow-lg">
                                    <Users className="w-7 h-7 text-white" />
                                </div>
                                <div>
                                    <div className="text-sm text-gray-600 font-medium">Active Sessions (Today)</div>
                                    <div className="text-2xl font-bold text-gray-900">{totalSessions}</div>
                                </div>
                            </div>
                        </motion.div>
                    </div>

                    {/* Restaurants Grid */}
                    <div className="mb-6">
                        <h2 className="text-2xl font-bold text-gray-900 mb-4">All Restaurants</h2>
                        <p className="text-sm text-gray-600 mb-6">{restaurants.length} restaurants total</p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {restaurants.map((restaurant, index) => {
                            const restaurantStats = stats[restaurant.slug];
                            
                            return (
                                <motion.div
                                    key={restaurant.id}
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: 0.1 * index }}
                                    className="bg-white rounded-2xl shadow-sm border border-gray-100 hover:shadow-xl transition-all overflow-hidden group"
                                >
                                    {/* Restaurant Header */}
                                    <div className="bg-gradient-to-br from-orange-50 to-orange-100 p-6 border-b border-orange-200 group-hover:from-orange-100 group-hover:to-orange-200 transition-all">
                                        <div className="flex items-center gap-3 mb-3">
                                            <div className="w-14 h-14 bg-gradient-to-br from-orange-500 to-orange-600 rounded-xl flex items-center justify-center text-3xl shadow-lg group-hover:scale-110 transition-transform">
                                                {restaurant.emoji}
                                            </div>
                                            <div className="flex-1">
                                                <h3 className="text-lg font-bold text-gray-900">{restaurant.name}</h3>
                                                <p className="text-sm text-gray-600">{restaurant.cuisine}</p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-4 text-sm">
                                            <span className="flex items-center gap-1 text-gray-700 font-medium">
                                                ⭐ {restaurant.rating}
                                            </span>
                                            <span className="text-gray-400">•</span>
                                            <span className="text-gray-700">{restaurant.deliveryTime}</span>
                                        </div>
                                    </div>

                                    {/* Stats */}
                                    <div className="p-6">
                                        {restaurantStats ? (
                                            <div className="grid grid-cols-3 gap-4 mb-4">
                                                <div className="text-center">
                                                    <div className="text-xs text-gray-600 mb-1 font-medium">Revenue</div>
                                                    <div className="text-lg font-bold text-green-600">
                                                        ${restaurantStats.revenue.toFixed(0)}
                                                    </div>
                                                </div>
                                                <div className="text-center">
                                                    <div className="text-xs text-gray-600 mb-1 font-medium">Orders</div>
                                                    <div className="text-lg font-bold text-blue-600">
                                                        {restaurantStats.orders}
                                                    </div>
                                                </div>
                                                <div className="text-center">
                                                    <div className="text-xs text-gray-600 mb-1 font-medium">Sessions</div>
                                                    <div className="text-lg font-bold text-purple-600">
                                                        {restaurantStats.sessions}
                                                    </div>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="h-16 flex items-center justify-center">
                                                <div className="w-6 h-6 border-2 border-orange-500 border-t-transparent rounded-full animate-spin"></div>
                                            </div>
                                        )}

                                        {/* Action Buttons */}
                                        <div className="grid grid-cols-2 gap-3">
                                            <button
                                                onClick={() => navigate(`/admin/${restaurant.slug}`)}
                                                className="flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white rounded-xl transition-all font-medium text-sm shadow-sm hover:shadow-lg transform hover:scale-105"
                                            >
                                                <Settings className="w-4 h-4" />
                                                Manage
                                            </button>
                                            <button
                                                onClick={() => window.open(`/kitchen/${restaurant.slug}`, '_blank')}
                                                className="flex items-center justify-center gap-2 px-4 py-2.5 bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 rounded-xl transition-all font-medium text-sm shadow-sm hover:shadow"
                                            >
                                                <ExternalLink className="w-4 h-4" />
                                                Kitchen
                                            </button>
                                        </div>
                                    </div>
                                </motion.div>
                            );
                        })}
                    </div>
                </div>
            </div>
        </>
    );
};

export default SuperAdminPage;
