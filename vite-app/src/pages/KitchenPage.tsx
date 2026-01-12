import { useEffect, useState, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { io, Socket } from 'socket.io-client';
import { Clock, ChefHat, CheckCircle, Utensils, Bell, AlertCircle, TrendingUp } from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';

interface OrderItem {
    id: string;
    nameSnapshot: string;
    priceSnapshot: number;
    quantity: number;
    notes?: string;
}

interface Order {
    id: string;
    tableNumberSnapshot: number;
    status: 'received' | 'cooking' | 'ready' | 'served';
    createdAt: string;
    updatedAt: string;
    items: OrderItem[];
}

interface Restaurant {
    id: string;
    name: string;
    slug: string;
    themePrimary?: string;
    themeAccent?: string;
    emoji?: string;
}

const KitchenPage = () => {
    const { restaurantSlug } = useParams<{ restaurantSlug: string }>();
    const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
    const [orders, setOrders] = useState<Order[]>([]);
    const [socket, setSocket] = useState<Socket | null>(null);
    const [loading, setLoading] = useState(true);
    const [soundEnabled, setSoundEnabled] = useState(true);
    const audioRef = useRef<HTMLAudioElement | null>(null);

    // Play notification sound
    const playNotificationSound = () => {
        if (soundEnabled && audioRef.current) {
            audioRef.current.play().catch(err => console.log('Audio play failed:', err));
        }
    };

    // Calculate order age in minutes
    const getOrderAge = (createdAt: string) => {
        const now = new Date();
        const created = new Date(createdAt);
        return Math.floor((now.getTime() - created.getTime()) / 1000 / 60);
    };

    // Get order priority color based on age
    const getOrderPriorityColor = (createdAt: string, status: string) => {
        if (status === 'served') return '';
        const age = getOrderAge(createdAt);
        if (age > 20) return 'border-red-500 bg-red-50';
        if (age > 10) return 'border-yellow-500 bg-yellow-50';
        return '';
    };

    useEffect(() => {
        // Fetch restaurant details
        const fetchRestaurant = async () => {
            try {
                const res = await fetch(`http://localhost:5001/api/restaurants/${restaurantSlug}`);
                if (!res.ok) {
                    throw new Error(`Restaurant not found: ${res.status}`);
                }
                const data = await res.json();
                setRestaurant(data);
            } catch (error) {
                console.error('Error fetching restaurant:', error);
                setRestaurant(null);
            }
        };

        // Fetch orders
        const fetchOrders = async () => {
            try {
                const res = await fetch(`http://localhost:5001/api/restaurants/${restaurantSlug}/orders`);
                if (!res.ok) {
                    throw new Error(`Failed to fetch orders: ${res.status}`);
                }
                const data = await res.json();
                // Ensure data is an array
                setOrders(Array.isArray(data) ? data : []);
                setLoading(false);
            } catch (error) {
                console.error('Error fetching orders:', error);
                setOrders([]); // Set to empty array on error
                setLoading(false);
            }
        };

        fetchRestaurant();
        fetchOrders();

        // Setup Socket.io
        const newSocket = io('http://localhost:5001');
        setSocket(newSocket);

        return () => {
            newSocket.close();
        };
    }, [restaurantSlug]);

    useEffect(() => {
        if (!socket || !restaurant) return;

        // Join restaurant room
        socket.emit('join:restaurant', restaurant.id);

        // Listen for new orders
        socket.on('order:created', (newOrder: Order) => {
            setOrders((prev) => [newOrder, ...prev]);
            playNotificationSound();
            toast.success(`🔔 New order from Table ${newOrder.tableNumberSnapshot}!`, {
                duration: 5000,
                style: {
                    background: '#10b981',
                    color: '#fff',
                    fontWeight: '600',
                },
            });
        });

        // Listen for order updates
        socket.on('order:updated', (updatedOrder: Order) => {
            setOrders((prev) =>
                prev.map((order) => (order.id === updatedOrder.id ? updatedOrder : order))
            );
        });

        return () => {
            socket.off('order:created');
            socket.off('order:updated');
        };
    }, [socket, restaurant, soundEnabled]);

    const updateOrderStatus = async (orderId: string, newStatus: string) => {
        try {
            await fetch(`http://localhost:5001/api/orders/${orderId}/status`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: newStatus }),
            });
            
            // Show success toast
            const statusMessages = {
                cooking: '👨‍🍳 Order started cooking',
                ready: '✅ Order ready for pickup',
                served: '🎉 Order served'
            };
            toast.success(statusMessages[newStatus as keyof typeof statusMessages] || 'Order updated');
        } catch (error) {
            console.error('Error updating order status:', error);
            toast.error('Failed to update order status');
        }
    };

    const getOrdersByStatus = (status: string) => {
        return orders.filter((order) => order.status === status);
    };

    const formatTime = (dateString: string) => {
        const date = new Date(dateString);
        return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    };

    const getNextStatus = (currentStatus: string) => {
        switch (currentStatus) {
            case 'received':
                return { status: 'cooking', label: 'Start Cooking', icon: ChefHat };
            case 'cooking':
                return { status: 'ready', label: 'Mark Ready', icon: CheckCircle };
            case 'ready':
                return { status: 'served', label: 'Mark Served', icon: Utensils };
            default:
                return null;
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center">
                <div className="text-center">
                    <div className="w-12 h-12 border-4 border-orange-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                    <p className="text-gray-600 font-medium">Loading kitchen dashboard...</p>
                </div>
            </div>
        );
    }

    if (!restaurant) {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center">
                <div className="text-center">
                    <div className="text-4xl mb-4">🍽️</div>
                    <p className="text-xl text-gray-600 font-medium">Restaurant not found</p>
                </div>
            </div>
        );
    }

    const statusColumns = [
        { status: 'received', title: 'New Orders', icon: Clock, color: 'blue' },
        { status: 'cooking', title: 'Cooking', icon: ChefHat, color: 'orange' },
        { status: 'ready', title: 'Ready', icon: CheckCircle, color: 'green' },
        { status: 'served', title: 'Served', icon: Utensils, color: 'gray' },
    ];

    return (
        <div className="min-h-screen bg-gradient-to-br from-gray-50 via-orange-50/20 to-gray-50">
            <Toaster position="top-right" />
            
            {/* Hidden audio element for notifications */}
            <audio ref={audioRef} src="data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdJivrJBhNjVgodDbq2EcBj+a2/LDciUFLIHO8tiJNwgZaLvt559NEAxQp+PwtmMcBjiR1/LMeSwFJHfH8N2QQAoUXrTp66hVFApGn+DyvmwhBSuBzvLZiTYIGGS57OihUBELTKXh8bllHAU2jdXvzn0pBSh+zPDajzsKElyx6OyrWBQLSKDf8sFuIwUrgc7y2Ik2CBhkuezooVARC0yl4fG5ZRwFNo3V7859KQUofsz" preload="auto" />

            {/* Header */}
            <div className="bg-white/80 backdrop-blur-md shadow-sm border-b border-gray-200 sticky top-0 z-40">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                            <div className="w-12 h-12 bg-gradient-to-br from-orange-500 to-orange-600 rounded-xl flex items-center justify-center text-white font-bold text-lg shadow-lg">
                                {restaurant.emoji || '🍽️'}
                            </div>
                            <div>
                                <h1 className="text-2xl font-bold text-gray-900">{restaurant.name}</h1>
                                <p className="text-sm text-gray-600">Kitchen Dashboard</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-3">
                            {/* Sound Toggle */}
                            <button
                                onClick={() => setSoundEnabled(!soundEnabled)}
                                className={`p-2 rounded-lg transition-colors ${
                                    soundEnabled 
                                        ? 'bg-green-100 text-green-700 hover:bg-green-200' 
                                        : 'bg-gray-100 text-gray-400 hover:bg-gray-200'
                                }`}
                                title={soundEnabled ? 'Sound On' : 'Sound Off'}
                            >
                                <Bell className="w-5 h-5" />
                            </button>
                            
                            {/* Live Indicator */}
                            <div className="flex items-center gap-3 px-4 py-2 bg-gradient-to-r from-green-50 to-green-100 border border-green-200 rounded-xl shadow-sm">
                                <div className="h-2.5 w-2.5 bg-green-500 rounded-full animate-pulse"></div>
                                <span className="text-sm font-semibold text-green-700">Live</span>
                            </div>
                            
                            {/* Stats */}
                            <div className="hidden md:flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-blue-50 to-blue-100 border border-blue-200 rounded-xl shadow-sm">
                                <TrendingUp className="w-4 h-4 text-blue-600" />
                                <span className="text-sm font-semibold text-blue-700">{orders.length} Total Orders</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Kanban Board */}
            <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    {statusColumns.map(({ status, title, icon: Icon, color }) => {
                        const statusOrders = getOrdersByStatus(status);
                        const colorClasses = {
                            blue: { bg: 'bg-blue-500', hover: 'hover:bg-blue-600', text: 'text-blue-700', bgLight: 'bg-blue-50', border: 'border-blue-200' },
                            orange: { bg: 'bg-orange-500', hover: 'hover:bg-orange-600', text: 'text-orange-700', bgLight: 'bg-orange-50', border: 'border-orange-200' },
                            green: { bg: 'bg-green-500', hover: 'hover:bg-green-600', text: 'text-green-700', bgLight: 'bg-green-50', border: 'border-green-200' },
                            gray: { bg: 'bg-gray-500', hover: 'hover:bg-gray-600', text: 'text-gray-700', bgLight: 'bg-gray-50', border: 'border-gray-200' },
                        };
                        const colors = colorClasses[color as keyof typeof colorClasses];

                        return (
                            <div key={status} className="flex flex-col">
                                {/* Column Header */}
                                <div className={`${colors.bg} text-white rounded-t-2xl px-4 py-4 flex items-center justify-between shadow-lg`}>
                                    <div className="flex items-center gap-2">
                                        <Icon className="w-5 h-5" />
                                        <h2 className="font-semibold text-base">{title}</h2>
                                    </div>
                                    <span className="bg-white/20 backdrop-blur-sm px-2.5 py-1 rounded-lg text-sm font-bold">
                                        {statusOrders.length}
                                    </span>
                                </div>

                                {/* Orders List */}
                                <div className="bg-white rounded-b-2xl border-x border-b border-gray-200 p-3 flex-1 space-y-3 min-h-[500px] shadow-lg overflow-y-auto max-h-[calc(100vh-250px)]">
                                    {statusOrders.length === 0 ? (
                                        <div className="text-center py-12 text-gray-400">
                                            <Icon className="w-12 h-12 mx-auto mb-3 opacity-30" />
                                            <p className="text-sm font-medium">No orders</p>
                                        </div>
                                    ) : (
                                        statusOrders.map((order) => {
                                            const nextStatus = getNextStatus(order.status);
                                            const NextIcon = nextStatus?.icon;
                                            const orderAge = getOrderAge(order.createdAt);
                                            const priorityColor = getOrderPriorityColor(order.createdAt, order.status);

                                            return (
                                                <div
                                                    key={order.id}
                                                    className={`bg-white rounded-xl border-2 p-4 hover:shadow-lg transition-all hover:scale-[1.02] ${priorityColor || 'border-gray-200 hover:border-orange-300'}`}
                                                >
                                                    {/* Order Header */}
                                                    <div className="flex items-center justify-between mb-3 pb-3 border-b border-gray-200">
                                                        <div className="flex items-center gap-2">
                                                            <div className={`${colors.bg} w-2 h-2 rounded-full`}></div>
                                                            <span className="font-bold text-lg text-gray-900">Table {order.tableNumberSnapshot}</span>
                                                            {orderAge > 10 && status !== 'served' && (
                                                                <AlertCircle className={`w-4 h-4 ${orderAge > 20 ? 'text-red-500' : 'text-yellow-500'}`} />
                                                            )}
                                                        </div>
                                                        <div className="flex flex-col items-end">
                                                            <span className="text-xs font-medium text-gray-500 bg-gray-100 px-2 py-1 rounded">{formatTime(order.createdAt)}</span>
                                                            {status !== 'served' && (
                                                                <span className={`text-xs font-bold mt-1 ${orderAge > 20 ? 'text-red-600' : orderAge > 10 ? 'text-yellow-600' : 'text-gray-500'}`}>
                                                                    {orderAge}m ago
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>

                                                    {/* Order Items */}
                                                    <div className="space-y-2 mb-4">
                                                        {order.items.map((item) => (
                                                            <div key={item.id} className="flex justify-between text-sm">
                                                                <span className="text-gray-700">
                                                                    <span className="font-bold text-orange-600 bg-orange-50 px-2 py-0.5 rounded">{item.quantity}x</span> 
                                                                    <span className="ml-2">{item.nameSnapshot}</span>
                                                                </span>
                                                            </div>
                                                        ))}
                                                    </div>

                                                    {/* Action Button */}
                                                    {nextStatus && (
                                                        <button
                                                            onClick={() => updateOrderStatus(order.id, nextStatus.status)}
                                                            className={`w-full ${colors.bg} ${colors.hover} text-white font-semibold py-2.5 px-4 rounded-xl transition-all flex items-center justify-center gap-2 shadow-md hover:shadow-lg hover:scale-105`}
                                                        >
                                                            {NextIcon && <NextIcon className="w-4 h-4" />}
                                                            {nextStatus.label}
                                                        </button>
                                                    )}
                                                </div>
                                            );
                                        })
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
};

export default KitchenPage;
