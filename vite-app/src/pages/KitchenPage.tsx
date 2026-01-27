import { useEffect, useState, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { io, Socket } from 'socket.io-client';
import { Clock, ChefHat, CheckCircle, Utensils, Bell, AlertCircle, TrendingUp, ShoppingCart, Plus, Minus, X, ArrowRight, MoreVertical, Trash2, Edit } from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';

interface MenuItem {
    id: string;
    name: string;
    price: number;
    emoji?: string;
    isAvailable: boolean;
    alternativeItem?: {
        id: string;
        name: string;
        price: number;
    };
}

interface OrderItem {
    id: string;
    nameSnapshot: string;
    priceSnapshot: number;
    quantity: number;
    notes?: string;
}

interface Order {
    id: string;
    tableNumberSnapshot: number | null;
    customerNameSnapshot: string | null;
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
    mode?: 'table' | 'foodtruck';
    billingEnabled?: boolean;
}

const KitchenPage = () => {
    const { restaurantSlug } = useParams<{ restaurantSlug: string }>();
    const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
    const [orders, setOrders] = useState<Order[]>([]);
    const [socket, setSocket] = useState<Socket | null>(null);
    const [loading, setLoading] = useState(true);
    const [soundEnabled, setSoundEnabled] = useState(true);
    const audioRef = useRef<HTMLAudioElement | null>(null);

    // Add Order modal states
    const [showAddOrderModal, setShowAddOrderModal] = useState(false);
    const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
    const [selectedTable, setSelectedTable] = useState('');
    const [customerName, setCustomerName] = useState('');
    const [orderItems, setOrderItems] = useState<Map<string, MenuItem & { quantity: number }>>(new Map());
    const [searchTerm, setSearchTerm] = useState('');
    const [creatingOrder, setCreatingOrder] = useState(false);
    const [tables, setTables] = useState<{ id: string; number: number }[]>([]);

    // Edit Order modal states
    const [showEditOrderModal, setShowEditOrderModal] = useState(false);
    const [editingOrder, setEditingOrder] = useState<Order | null>(null);
    const [editOrderItems, setEditOrderItems] = useState<Map<string, OrderItem & { menuItemId?: string }>>(new Map());
    const [updatingOrder, setUpdatingOrder] = useState(false);

    // Dropdown menu state
    const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);

    // Close dropdown when clicking outside
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (openDropdownId) {
                const target = event.target as HTMLElement;
                if (!target.closest('.dropdown-menu')) {
                    setOpenDropdownId(null);
                }
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [openDropdownId]);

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

        // Fetch menu items and tables for Add Order modal
        const fetchMenuAndTables = async () => {
            try {
                const [restaurantRes, tablesRes] = await Promise.all([
                    fetch(`http://localhost:5001/api/restaurants/${restaurantSlug}`),
                    fetch(`http://localhost:5001/api/restaurants/${restaurantSlug}/tables`)
                ]);

                if (restaurantRes.ok) {
                    const data = await restaurantRes.json();
                    setMenuItems(data.menuItems || []);
                }

                if (tablesRes.ok) {
                    const data = await tablesRes.json();
                    setTables(data || []);
                }
            } catch (error) {
                console.error('Error fetching menu/tables:', error);
            }
        };

        fetchRestaurant();
        fetchOrders();
        fetchMenuAndTables();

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
            const identifier = newOrder.customerNameSnapshot || `Table ${newOrder.tableNumberSnapshot}`;
            toast.success(`🔔 New order from ${identifier}!`, {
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

        // Listen for order deletion
        socket.on('order:deleted', (data: { orderId: string; tableNumber: number }) => {
            setOrders((prev) => prev.filter((order) => order.id !== data.orderId));
        });

        // Listen for payment completion - remove orders from that session
        socket.on('payment:completed', (data: { sessionId: string; tableNumber: number }) => {
            console.log(`💰 Payment completed for table ${data.tableNumber}, removing orders`);
            setOrders((prev) =>
                prev.filter((order) => order.tableNumberSnapshot !== data.tableNumber || order.status === 'served')
            );
            toast.success(`✅ Payment completed for Table ${data.tableNumber}`, {
                duration: 3000,
                style: {
                    background: '#10b981',
                    color: '#fff',
                    fontWeight: '600',
                },
            });
        });

        return () => {
            socket.off('order:created');
            socket.off('order:updated');
            socket.off('order:deleted');
            socket.off('payment:completed');
        };
    }, [socket, restaurant, soundEnabled]);

    const updateOrderStatus = async (orderId: string, newStatus: string) => {
        try {
            await fetch(`http://localhost:5001/api/orders/${orderId}/status/dev`, {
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

    const markItemUnavailable = async (itemName: string) => {
        try {
            // Find the menu item by name
            const res = await fetch(`http://localhost:5001/api/restaurants/${restaurantSlug}`);
            const restaurantData = await res.json();
            const menuItem = restaurantData.menuItems.find((item: any) => item.name === itemName);

            if (!menuItem) {
                toast.error('Menu item not found');
                return;
            }

            await fetch(`http://localhost:5001/api/menu-items/${menuItem.id}/mark-unavailable`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
            });

            toast.success(`🚫 ${itemName} marked as unavailable`);
        } catch (error) {
            console.error('Error marking item unavailable:', error);
            toast.error('Failed to mark item unavailable');
        }
    };

    const getOrdersByStatus = (status: string) => {
        return orders.filter((order) => order.status === status);
    };

    // Add Order modal handlers
    const handleAddItem = (item: MenuItem) => {
        const newOrderItems = new Map(orderItems);
        const existing = newOrderItems.get(item.id);
        if (existing) {
            newOrderItems.set(item.id, { ...existing, quantity: existing.quantity + 1 });
        } else {
            newOrderItems.set(item.id, { ...item, quantity: 1 });
        }
        setOrderItems(newOrderItems);
    };

    const handleUpdateQuantity = (itemId: string, delta: number) => {
        const newOrderItems = new Map(orderItems);
        const item = newOrderItems.get(itemId);
        if (item) {
            const newQuantity = item.quantity + delta;
            if (newQuantity <= 0) {
                newOrderItems.delete(itemId);
            } else {
                newOrderItems.set(itemId, { ...item, quantity: newQuantity });
            }
        }
        setOrderItems(newOrderItems);
    };

    const handleCreateKitchenOrder = async () => {
        const isFoodTruckMode = restaurant?.mode === 'foodtruck';
        
        if (isFoodTruckMode && !customerName.trim()) {
            toast.error('Please enter customer name');
            return;
        }
        
        if (!isFoodTruckMode && !selectedTable) {
            toast.error('Please select a table');
            return;
        }
        
        if (orderItems.size === 0) {
            toast.error('Please add items to the order');
            return;
        }

        setCreatingOrder(true);
        try {
            const items = Array.from(orderItems.values()).map(item => ({
                id: item.id,
                name: item.name,
                price: item.price,
                quantity: item.quantity,
                notes: null
            }));

            const requestBody: any = {
                restaurantId: restaurant?.id,
                items
            };

            if (isFoodTruckMode) {
                requestBody.customerName = customerName.trim();
            } else {
                requestBody.tableNumber = parseInt(selectedTable);
            }

            const res = await fetch('http://localhost:5001/api/orders/staff', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(requestBody)
            });

            if (!res.ok) throw new Error('Failed to create order');

            const identifier = isFoodTruckMode ? customerName : `Table ${selectedTable}`;
            toast.success(`Order added for ${identifier}!`);
            setShowAddOrderModal(false);
            setSelectedTable('');
            setCustomerName('');
            setOrderItems(new Map());
            setSearchTerm('');
        } catch (error) {
            console.error('Error creating order:', error);
            toast.error('Failed to create order');
        } finally {
            setCreatingOrder(false);
        }
    };

    // Delete order handler
    const handleDeleteOrder = async (orderId: string, order: Order) => {
        const identifier = order.customerNameSnapshot || `Table ${order.tableNumberSnapshot}`;
        if (!confirm(`Are you sure you want to delete the order for ${identifier}?`)) {
            return;
        }

        try {
            const res = await fetch(`http://localhost:5001/api/orders/${orderId}`, {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' }
            });

            if (!res.ok) throw new Error('Failed to delete order');

            toast.success('Order deleted successfully');
            setOpenDropdownId(null);
        } catch (error) {
            console.error('Error deleting order:', error);
            toast.error('Failed to delete order');
        }
    };

    // Edit order handlers
    const handleOpenEditModal = (order: Order) => {
        setEditingOrder(order);
        const itemsMap = new Map();
        order.items.forEach(item => {
            itemsMap.set(item.id, { ...item });
        });
        setEditOrderItems(itemsMap);
        setShowEditOrderModal(true);
        setOpenDropdownId(null);
    };

    const handleEditUpdateQuantity = (itemId: string, delta: number) => {
        const newItems = new Map(editOrderItems);
        const item = newItems.get(itemId);
        if (item) {
            const newQuantity = item.quantity + delta;
            if (newQuantity <= 0) {
                newItems.delete(itemId);
            } else {
                newItems.set(itemId, { ...item, quantity: newQuantity });
            }
        }
        setEditOrderItems(newItems);
    };

    const handleAddItemToEdit = (menuItem: MenuItem) => {
        const newItems = new Map(editOrderItems);
        // Check if item already exists
        const existingItem = Array.from(newItems.values()).find(
            item => item.nameSnapshot === menuItem.name
        );
        
        if (existingItem) {
            newItems.set(existingItem.id, { 
                ...existingItem, 
                quantity: existingItem.quantity + 1 
            });
        } else {
            // Create new item entry
            const newId = `temp-${Date.now()}`;
            newItems.set(newId, {
                id: newId,
                nameSnapshot: menuItem.name,
                priceSnapshot: menuItem.price,
                quantity: 1,
                menuItemId: menuItem.id
            });
        }
        setEditOrderItems(newItems);
    };

    const handleUpdateOrder = async () => {
        if (!editingOrder || editOrderItems.size === 0) {
            toast.error('Order must have at least one item');
            return;
        }

        setUpdatingOrder(true);
        try {
            const items = Array.from(editOrderItems.values()).map(item => ({
                id: item.menuItemId || item.id,
                name: item.nameSnapshot,
                price: item.priceSnapshot,
                quantity: item.quantity,
                notes: item.notes || null
            }));

            const res = await fetch(`http://localhost:5001/api/orders/${editingOrder.id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ items })
            });

            if (!res.ok) throw new Error('Failed to update order');

            toast.success('Order updated successfully');
            setShowEditOrderModal(false);
            setEditingOrder(null);
            setEditOrderItems(new Map());
        } catch (error) {
            console.error('Error updating order:', error);
            toast.error('Failed to update order');
        } finally {
            setUpdatingOrder(false);
        }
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
                                className={`p-2 rounded-lg transition-colors ${soundEnabled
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

                            {/* Add Order Button */}
                            <button
                                onClick={() => setShowAddOrderModal(true)}
                                className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-orange-500 to-orange-600 text-white font-semibold rounded-xl hover:from-orange-600 hover:to-orange-700 transition-all shadow-lg"
                            >
                                <ShoppingCart className="w-4 h-4" />
                                Add Order
                            </button>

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
                                                    className={`bg-white rounded-xl border-2 p-4 hover:shadow-lg transition-all hover:scale-[1.02] ${priorityColor || 'border-gray-200 hover:border-orange-300'} relative`}
                                                >
                                                    {/* Dropdown Menu */}
                                                    <div className="absolute top-2 right-2 dropdown-menu">
                                                        <button
                                                            onClick={() => setOpenDropdownId(openDropdownId === order.id ? null : order.id)}
                                                            className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors"
                                                        >
                                                            <MoreVertical className="w-4 h-4 text-gray-600" />
                                                        </button>
                                                        {openDropdownId === order.id && (
                                                            <div className="absolute right-0 mt-1 w-40 bg-white rounded-lg shadow-xl border border-gray-200 z-10">
                                                                <button
                                                                    onClick={() => handleOpenEditModal(order)}
                                                                    className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-600 transition-colors rounded-t-lg"
                                                                >
                                                                    <Edit className="w-4 h-4" />
                                                                    Edit Order
                                                                </button>
                                                                <button
                                                                    onClick={() => handleDeleteOrder(order.id, order)}
                                                                    className="w-full flex items-center gap-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors rounded-b-lg"
                                                                >
                                                                    <Trash2 className="w-4 h-4" />
                                                                    Delete Order
                                                                </button>
                                                            </div>
                                                        )}
                                                    </div>

                                                    {/* Order Header */}
                                                    <div className="flex items-center justify-between mb-3 pb-3 border-b border-gray-200">
                                                        <div className="flex items-center gap-2">
                                                            <div className={`${colors.bg} w-2 h-2 rounded-full`}></div>
                                                            <span className="font-bold text-lg text-gray-900">
                                                                {order.customerNameSnapshot || `Table ${order.tableNumberSnapshot}`}
                                                            </span>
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
                                                            <div key={item.id} className="flex justify-between items-center text-sm">
                                                                <span className="text-gray-700 flex-1">
                                                                    <span className="font-bold text-orange-600 bg-orange-50 px-2 py-0.5 rounded">{item.quantity}x</span>
                                                                    <span className="ml-2">{item.nameSnapshot}</span>
                                                                </span>
                                                                <button
                                                                    onClick={() => markItemUnavailable(item.nameSnapshot)}
                                                                    className="text-xs px-2 py-1 bg-red-50 text-red-600 hover:bg-red-100 rounded transition-colors"
                                                                    title="Mark as unavailable"
                                                                >
                                                                    🚫
                                                                </button>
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

            {/* Add Order Modal */}
            {showAddOrderModal && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden">
                        <div className="p-6 border-b bg-gradient-to-r from-orange-50 to-white">
                            <div className="flex justify-between items-center">
                                <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                                    <ShoppingCart className="text-orange-500" size={24} />
                                    {restaurant?.mode === 'foodtruck' ? 'Add Order for Customer' : 'Add Order for Table'}
                                </h2>
                                <button
                                    onClick={() => {
                                        setShowAddOrderModal(false);
                                        setSelectedTable('');
                                        setCustomerName('');
                                        setOrderItems(new Map());
                                        setSearchTerm('');
                                    }}
                                    className="p-2 hover:bg-gray-100 rounded-full transition-colors"
                                >
                                    <X size={20} />
                                </button>
                            </div>
                        </div>

                        <div className="p-6 overflow-y-auto max-h-[calc(90vh-180px)]">
                            {/* Table Selector or Customer Name Input */}
                            <div className="mb-6">
                                {restaurant?.mode === 'foodtruck' ? (
                                    <>
                                        <label className="block text-sm font-medium text-gray-700 mb-2">Customer Name</label>
                                        <input
                                            type="text"
                                            value={customerName}
                                            onChange={(e) => setCustomerName(e.target.value)}
                                            placeholder="Enter customer name..."
                                            className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-orange-500"
                                        />
                                    </>
                                ) : (
                                    <>
                                        <label className="block text-sm font-medium text-gray-700 mb-2">Select Table</label>
                                        <select
                                            value={selectedTable}
                                            onChange={(e) => setSelectedTable(e.target.value)}
                                            className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-orange-500"
                                        >
                                            <option value="">Choose a table...</option>
                                            {tables.map((table) => (
                                                <option key={table.id} value={table.number}>Table {table.number}</option>
                                            ))}
                                        </select>
                                    </>
                                )}
                            </div>

                            {/* Item Search */}
                            <div className="mb-4">
                                <label className="block text-sm font-medium text-gray-700 mb-2">Add Items</label>
                                <input
                                    type="text"
                                    placeholder="Search menu items..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-orange-500"
                                />
                            </div>

                            {/* Menu Items Grid */}
                            <div className="grid grid-cols-2 gap-3 mb-6 max-h-48 overflow-y-auto bg-gray-50 p-3 rounded-xl">
                                {menuItems
                                    .filter(item => item.isAvailable && item.name.toLowerCase().includes(searchTerm.toLowerCase()))
                                    .map(item => (
                                        <button
                                            key={item.id}
                                            onClick={() => handleAddItem(item)}
                                            className="flex items-center gap-2 p-2 bg-white rounded-lg border hover:border-orange-300 hover:bg-orange-50 transition-colors text-left"
                                        >
                                            <span className="text-xl">{item.emoji || '🍽️'}</span>
                                            <div className="flex-1 min-w-0">
                                                <p className="text-sm font-medium text-gray-800 truncate">{item.name}</p>
                                                <p className="text-xs text-gray-500">₹{item.price}</p>
                                                {!item.isAvailable && item.alternativeItem && (
                                                    <p className="text-xs text-orange-600 flex items-center gap-1">
                                                        <ArrowRight size={10} /> {item.alternativeItem.name}
                                                    </p>
                                                )}
                                            </div>
                                            <Plus size={16} className="text-orange-500 flex-shrink-0" />
                                        </button>
                                    ))}
                            </div>

                            {/* Selected Items */}
                            {orderItems.size > 0 && (
                                <div className="border-t pt-4">
                                    <h4 className="font-semibold text-gray-800 mb-3">Order Items</h4>
                                    <div className="space-y-2">
                                        {Array.from(orderItems.values()).map((item) => (
                                            <div key={item.id} className="flex items-center justify-between bg-gray-50 p-3 rounded-lg">
                                                <span className="font-medium text-gray-800">{item.name}</span>
                                                <div className="flex items-center gap-3">
                                                    <button onClick={() => handleUpdateQuantity(item.id, -1)} className="w-7 h-7 bg-gray-200 rounded-full flex items-center justify-center hover:bg-gray-300">
                                                        <Minus size={14} />
                                                    </button>
                                                    <span className="font-semibold w-6 text-center">{item.quantity}</span>
                                                    <button onClick={() => handleUpdateQuantity(item.id, 1)} className="w-7 h-7 bg-orange-100 text-orange-600 rounded-full flex items-center justify-center hover:bg-orange-200">
                                                        <Plus size={14} />
                                                    </button>
                                                    <span className="text-gray-600 w-20 text-right">₹{(item.price * item.quantity).toFixed(2)}</span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                    <div className="mt-4 pt-3 border-t flex justify-between font-bold text-lg">
                                        <span>Total</span>
                                        <span>₹{Array.from(orderItems.values()).reduce((sum, item) => sum + item.price * item.quantity, 0).toFixed(2)}</span>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Modal Footer */}
                        <div className="p-6 border-t bg-gray-50 flex justify-end gap-3">
                            <button
                                onClick={() => {
                                    setShowAddOrderModal(false);
                                    setSelectedTable('');
                                    setOrderItems(new Map());
                                }}
                                className="px-6 py-2.5 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors font-medium"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleCreateKitchenOrder}
                                disabled={
                                    (restaurant?.mode === 'foodtruck' ? !customerName.trim() : !selectedTable) || 
                                    orderItems.size === 0 || 
                                    creatingOrder
                                }
                                className="flex items-center gap-2 px-6 py-2.5 bg-orange-500 hover:bg-orange-600 disabled:bg-gray-300 disabled:cursor-not-allowed text-white rounded-lg transition-colors font-medium shadow-sm"
                            >
                                {creatingOrder ? (
                                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                                ) : (
                                    <ShoppingCart size={18} />
                                )}
                                Create Order
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Edit Order Modal */}
            {showEditOrderModal && editingOrder && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden">
                        <div className="p-6 border-b bg-gradient-to-r from-blue-50 to-white">
                            <div className="flex justify-between items-center">
                                <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                                    <Edit className="text-blue-500" size={24} />
                                    Edit Order - {editingOrder.customerNameSnapshot || `Table ${editingOrder.tableNumberSnapshot}`}
                                </h2>
                                <button
                                    onClick={() => {
                                        setShowEditOrderModal(false);
                                        setEditingOrder(null);
                                        setEditOrderItems(new Map());
                                    }}
                                    className="p-2 hover:bg-gray-100 rounded-full transition-colors"
                                >
                                    <X size={20} />
                                </button>
                            </div>
                        </div>

                        <div className="p-6 overflow-y-auto max-h-[calc(90vh-180px)]">
                            {/* Current Items */}
                            <div className="mb-6">
                                <h4 className="font-semibold text-gray-800 mb-3">Order Items</h4>
                                <div className="space-y-2">
                                    {Array.from(editOrderItems.values()).map((item) => (
                                        <div key={item.id} className="flex items-center justify-between bg-gray-50 p-3 rounded-lg">
                                            <span className="font-medium text-gray-800">{item.nameSnapshot}</span>
                                            <div className="flex items-center gap-3">
                                                <button 
                                                    onClick={() => handleEditUpdateQuantity(item.id, -1)} 
                                                    className="w-7 h-7 bg-gray-200 rounded-full flex items-center justify-center hover:bg-gray-300"
                                                >
                                                    <Minus size={14} />
                                                </button>
                                                <span className="font-semibold w-6 text-center">{item.quantity}</span>
                                                <button 
                                                    onClick={() => handleEditUpdateQuantity(item.id, 1)} 
                                                    className="w-7 h-7 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center hover:bg-blue-200"
                                                >
                                                    <Plus size={14} />
                                                </button>
                                                <span className="text-gray-600 w-20 text-right">₹{(item.priceSnapshot * item.quantity).toFixed(2)}</span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                                <div className="mt-4 pt-3 border-t flex justify-between font-bold text-lg">
                                    <span>Total</span>
                                    <span>₹{Array.from(editOrderItems.values()).reduce((sum, item) => sum + item.priceSnapshot * item.quantity, 0).toFixed(2)}</span>
                                </div>
                            </div>

                            {/* Add More Items */}
                            <div className="border-t pt-4">
                                <label className="block text-sm font-medium text-gray-700 mb-2">Add More Items</label>
                                <input
                                    type="text"
                                    placeholder="Search menu items..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 mb-3"
                                />
                                <div className="grid grid-cols-2 gap-3 max-h-48 overflow-y-auto bg-gray-50 p-3 rounded-xl">
                                    {menuItems
                                        .filter(item => item.isAvailable && item.name.toLowerCase().includes(searchTerm.toLowerCase()))
                                        .map(item => (
                                            <button
                                                key={item.id}
                                                onClick={() => handleAddItemToEdit(item)}
                                                className="flex items-center gap-2 p-2 bg-white rounded-lg border hover:border-blue-300 hover:bg-blue-50 transition-colors text-left"
                                            >
                                                <span className="text-xl">{item.emoji || '🍽️'}</span>
                                                <div className="flex-1 min-w-0">
                                                    <p className="text-sm font-medium text-gray-800 truncate">{item.name}</p>
                                                    <p className="text-xs text-gray-500">₹{item.price}</p>
                                                </div>
                                                <Plus size={16} className="text-blue-500 flex-shrink-0" />
                                            </button>
                                        ))}
                                </div>
                            </div>
                        </div>

                        {/* Modal Footer */}
                        <div className="p-6 border-t bg-gray-50 flex justify-end gap-3">
                            <button
                                onClick={() => {
                                    setShowEditOrderModal(false);
                                    setEditingOrder(null);
                                    setEditOrderItems(new Map());
                                }}
                                className="px-6 py-2.5 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors font-medium"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleUpdateOrder}
                                disabled={editOrderItems.size === 0 || updatingOrder}
                                className="flex items-center gap-2 px-6 py-2.5 bg-blue-500 hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed text-white rounded-lg transition-colors font-medium shadow-sm"
                            >
                                {updatingOrder ? (
                                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                                ) : (
                                    <Edit size={18} />
                                )}
                                Update Order
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default KitchenPage;
