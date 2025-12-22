import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { io, Socket } from 'socket.io-client';
import { Clock, ChefHat, CheckCircle, Utensils } from 'lucide-react';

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

    useEffect(() => {
        // Fetch restaurant details
        const fetchRestaurant = async () => {
            try {
                const res = await fetch(`http://localhost:5001/api/restaurants/${restaurantSlug}`);
                const data = await res.json();
                setRestaurant(data);
            } catch (error) {
                console.error('Error fetching restaurant:', error);
            }
        };

        // Fetch orders
        const fetchOrders = async () => {
            try {
                const res = await fetch(`http://localhost:5001/api/restaurants/${restaurantSlug}/orders`);
                const data = await res.json();
                setOrders(data);
                setLoading(false);
            } catch (error) {
                console.error('Error fetching orders:', error);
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
    }, [socket, restaurant]);

    const updateOrderStatus = async (orderId: string, newStatus: string) => {
        try {
            await fetch(`http://localhost:5001/api/orders/${orderId}/status`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: newStatus }),
            });
        } catch (error) {
            console.error('Error updating order status:', error);
        }
    };

    const getOrdersByStatus = (status: string) => {
        return orders.filter((order) => order.status === status);
    };

    const formatTime = (dateString: string) => {
        const date = new Date(dateString);
        return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    };

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'received':
                return 'bg-blue-500';
            case 'cooking':
                return 'bg-orange-500';
            case 'ready':
                return 'bg-green-500';
            case 'served':
                return 'bg-gray-500';
            default:
                return 'bg-gray-500';
        }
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
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900 mx-auto"></div>
                    <p className="mt-4 text-gray-600">Loading kitchen dashboard...</p>
                </div>
            </div>
        );
    }

    if (!restaurant) {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center">
                <div className="text-center">
                    <p className="text-xl text-gray-600">Restaurant not found</p>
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
        <div className="min-h-screen bg-gray-50">
            {/* Header */}
            <div
                className="bg-white shadow-sm border-b sticky top-0 z-10"
                style={{
                    borderBottomColor: restaurant.themePrimary || '#DC2626',
                    borderBottomWidth: '3px',
                }}
            >
                <div className="max-w-7xl mx-auto px-4 py-4">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <span className="text-4xl">{restaurant.emoji || '🍽️'}</span>
                            <div>
                                <h1 className="text-2xl font-bold text-gray-900">{restaurant.name}</h1>
                                <p className="text-sm text-gray-500">Kitchen Dashboard</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-2">
                            <div className="h-3 w-3 bg-green-500 rounded-full animate-pulse"></div>
                            <span className="text-sm text-gray-600">Live</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Kanban Board */}
            <div className="max-w-7xl mx-auto px-4 py-6">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    {statusColumns.map(({ status, title, icon: Icon, color }) => {
                        const statusOrders = getOrdersByStatus(status);
                        return (
                            <div key={status} className="flex flex-col">
                                {/* Column Header */}
                                <div className={`bg-${color}-500 text-white rounded-t-lg px-4 py-3 flex items-center justify-between`}>
                                    <div className="flex items-center gap-2">
                                        <Icon className="w-5 h-5" />
                                        <h2 className="font-semibold">{title}</h2>
                                    </div>
                                    <span className="bg-white/20 px-2 py-1 rounded-full text-sm font-medium">
                                        {statusOrders.length}
                                    </span>
                                </div>

                                {/* Orders List */}
                                <div className="bg-gray-100 rounded-b-lg p-2 flex-1 space-y-2 min-h-[500px]">
                                    {statusOrders.length === 0 ? (
                                        <div className="text-center py-8 text-gray-400">
                                            <Icon className="w-12 h-12 mx-auto mb-2 opacity-50" />
                                            <p className="text-sm">No orders</p>
                                        </div>
                                    ) : (
                                        statusOrders.map((order) => {
                                            const nextStatus = getNextStatus(order.status);
                                            const NextIcon = nextStatus?.icon;

                                            return (
                                                <div
                                                    key={order.id}
                                                    className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 hover:shadow-md transition-shadow"
                                                >
                                                    {/* Order Header */}
                                                    <div className="flex items-center justify-between mb-3">
                                                        <div className="flex items-center gap-2">
                                                            <div
                                                                className={`${getStatusColor(order.status)} w-2 h-2 rounded-full`}
                                                            ></div>
                                                            <span className="font-bold text-lg">Table {order.tableNumberSnapshot}</span>
                                                        </div>
                                                        <span className="text-xs text-gray-500">{formatTime(order.createdAt)}</span>
                                                    </div>

                                                    {/* Order Items */}
                                                    <div className="space-y-2 mb-3">
                                                        {order.items.map((item) => (
                                                            <div key={item.id} className="flex justify-between text-sm">
                                                                <span className="text-gray-700">
                                                                    <span className="font-semibold">{item.quantity}x</span> {item.nameSnapshot}
                                                                </span>
                                                            </div>
                                                        ))}
                                                    </div>

                                                    {/* Action Button */}
                                                    {nextStatus && (
                                                        <button
                                                            onClick={() => updateOrderStatus(order.id, nextStatus.status)}
                                                            className={`w-full bg-${color}-500 hover:bg-${color}-600 text-white font-medium py-2 px-4 rounded-lg transition-colors flex items-center justify-center gap-2`}
                                                            style={{
                                                                backgroundColor: restaurant.themePrimary || '#DC2626',
                                                            }}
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
