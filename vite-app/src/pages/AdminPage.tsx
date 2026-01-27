import { useEffect, useState, useRef, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { Plus, Edit2, Trash2, Save, X, Download, QrCode, Bell, Check, Key, ClipboardList, ShoppingCart, ChefHat, CheckCircle, Utensils, Clock, Minus } from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';
import { QRCodeSVG } from 'qrcode.react';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import io from 'socket.io-client';
import WaiterNotificationPanel from '../components/WaiterNotificationPanel';

interface MenuItem {
    id: string;
    name: string;
    description?: string;
    price: number;
    imageUrl?: string;
    emoji?: string;
    isAvailable: boolean;
    isVegetarian: boolean;
    isVegan: boolean;
    isGlutenFree: boolean;
    spiceLevel: number;
    categoryId: string;
    category: Category;
    alternativeItemId?: string;
    alternativeItem?: {
        id: string;
        name: string;
        price: number;
        emoji?: string;
        isAvailable: boolean;
    };
}

interface Category {
    id: string;
    name: string;
    sortOrder: number;
}

interface Table {
    id: string;
    number: number;
    capacity: number;
    qrCode: string;
}

interface Restaurant {
    id: string;
    name: string;
    slug: string;
    themePrimary?: string;
    themeAccent?: string;
    emoji?: string;
    logoUrl?: string;
    mode?: 'table' | 'foodtruck';
    billingEnabled?: boolean;
    categories: Category[];
    menuItems: MenuItem[];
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
    placedByStaff: boolean;
    createdAt: string;
    updatedAt: string;
    items: OrderItem[];
}

const AdminPage = () => {
    const { restaurantSlug } = useParams<{ restaurantSlug: string }>();
    const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState<'menu' | 'categories' | 'qrcodes' | 'orders' | 'analytics' | 'payments' | 'settings' | 'waiter-calls'>('menu');
    const [showItemModal, setShowItemModal] = useState(false);
    const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
    const [showCategoryModal, setShowCategoryModal] = useState(false);
    const [editingCategory, setEditingCategory] = useState<Category | null>(null);
    const [searchTerm, setSearchTerm] = useState('');

    // Orders management states
    const [orders, setOrders] = useState<Order[]>([]);
    const [loadingOrders, setLoadingOrders] = useState(false);
    const [ordersStatusFilter, setOrdersStatusFilter] = useState<'all' | 'received' | 'cooking' | 'ready' | 'served'>('all');
    const [showAddOrderModal, setShowAddOrderModal] = useState(false);
    const [addOrderSearchTerm, setAddOrderSearchTerm] = useState('');

    // Admin order creation states (for Add Order modal)
    const [orderItems, setOrderItems] = useState<Map<string, MenuItem & { quantity: number }>>(new Map());
    const [selectedTable, setSelectedTable] = useState('');
    const [customerName, setCustomerName] = useState('');
    const [creatingOrder, setCreatingOrder] = useState(false);

    // Edit Order modal states
    const [showEditOrderModal, setShowEditOrderModal] = useState(false);
    const [editingOrder, setEditingOrder] = useState<Order | null>(null);
    const [editOrderItems, setEditOrderItems] = useState<Map<string, OrderItem & { menuItemId?: string }>>(new Map());
    const [updatingOrder, setUpdatingOrder] = useState(false);

    // QR Code states
    const [tables, setTables] = useState<Table[]>([]);
    const [showTableSetup, setShowTableSetup] = useState(false);
    const [tableCount, setTableCount] = useState('');
    const [creatingTables, setCreatingTables] = useState(false);
    const qrRefs = useRef<{ [key: number]: HTMLDivElement | null }>({});

    // Analytics states
    const [analytics, setAnalytics] = useState<any>(null);
    const [analyticsDate, setAnalyticsDate] = useState(new Date().toISOString().split('T')[0]);
    const [loadingAnalytics, setLoadingAnalytics] = useState(false);

    // Payments states
    const [payments, setPayments] = useState<any[]>([]);
    const [loadingPayments, setLoadingPayments] = useState(false);

    // Cash payment notification states
    const [cashPaymentRequests, setCashPaymentRequests] = useState<any[]>([]);
    const [showNotifications, setShowNotifications] = useState(false);

    // Waiter call states
    const [waiterCalls, setWaiterCalls] = useState<any[]>([]);
    const [showWaiterCalls, setShowWaiterCalls] = useState(false);

    // API Key management states
    const [apiKeys, setApiKeys] = useState({
        razorpayKeyId: '',
        razorpayKeySecret: '',
        stripePublishableKey: '',
        stripeSecretKey: ''
    });
    const [savingKeys, setSavingKeys] = useState(false);

    // Logo upload states
    const [uploadingLogo, setUploadingLogo] = useState(false);
    const [logoPreview, setLogoPreview] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Restaurant mode and billing states
    const [restaurantMode, setRestaurantMode] = useState<'table' | 'foodtruck'>('table');
    const [billingEnabled, setBillingEnabled] = useState(true);
    const [paymentBeforeOrder, setPaymentBeforeOrder] = useState(false);
    const [savingSettings, setSavingSettings] = useState(false);

    // Theme customization states
    const [themePrimary, setThemePrimary] = useState('#FF6B35');
    const [themeAccent, setThemeAccent] = useState('#F7931E');
    const [savingTheme, setSavingTheme] = useState(false);

    // Subscription states
    const [subscriptionInfo, setSubscriptionInfo] = useState<any>(null);
    const [loadingSubscription, setLoadingSubscription] = useState(false);

    // Employee management states
    const [employees, setEmployees] = useState<any[]>([]);
    const [showAddEmployeeModal, setShowAddEmployeeModal] = useState(false);
    const [employeeForm, setEmployeeForm] = useState({
        name: '',
        email: '',
        role: 'STAFF'
    });
    const [addingEmployee, setAddingEmployee] = useState(false);

    // Form states
    const [itemForm, setItemForm] = useState({
        name: '',
        description: '',
        price: '',
        categoryId: '',
        imageUrl: '',
        emoji: '',
        isVegetarian: false,
        isVegan: false,
        isGlutenFree: false,
        spiceLevel: 0,
        alternativeItemId: ''
    });

    const [categoryForm, setCategoryForm] = useState({
        name: '',
        sortOrder: 0
    });

    useEffect(() => {
        fetchRestaurant();

        // Setup Socket.io for real-time notifications
        if (restaurant?.id) {
            const socket = io('http://localhost:5001');
            socket.emit('join:restaurant', restaurant.id);

            socket.on('cash-payment-request', (data) => {
                toast.success(`💵 Cash payment request from Table ${data.tableNumber}`, {
                    duration: 5000
                });
                fetchCashPaymentRequests();
            });

            // Listen for waiter calls
            socket.on('waiter:called', (data) => {
                const identifier = data.customerName || `Table ${data.tableNumber}`;
                toast.success(`🔔 Waiter requested by ${identifier}`, {
                    duration: 5000,
                    icon: '🔔',
                });
                fetchWaiterCalls();
            });

            // Listen for new orders
            socket.on('order:created', (newOrder: Order) => {
                setOrders((prev) => [newOrder, ...prev]);
                const identifier = newOrder.customerNameSnapshot || `Table ${newOrder.tableNumberSnapshot}`;
                toast.success(`🔔 New order from ${identifier}!`, {
                    duration: 4000,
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

            // Listen for payment completion - remove served orders
            socket.on('payment:completed', (data: { tableNumber: number }) => {
                setOrders((prev) =>
                    prev.filter((order) => order.tableNumberSnapshot !== data.tableNumber)
                );
                toast.success(`✅ Payment completed for Table ${data.tableNumber}`, {
                    duration: 3000,
                });
            });

            return () => {
                socket.off('cash-payment-request');
                socket.off('waiter:called');
                socket.off('order:created');
                socket.off('order:updated');
                socket.off('payment:completed');
                socket.disconnect();
            };
        }
    }, [restaurantSlug, restaurant?.id]);

    const fetchRestaurant = async () => {
        try {
            const res = await fetch(`http://localhost:5001/api/restaurants/${restaurantSlug}?includeUnavailable=true`);
            if (!res.ok) {
                throw new Error(`Restaurant not found: ${res.status}`);
            }
            const data = await res.json();
            setRestaurant(data);

            // Load restaurant mode and billing settings
            setRestaurantMode(data.mode || 'table');
            setBillingEnabled(data.billingEnabled !== false);
            setPaymentBeforeOrder(data.paymentBeforeOrder || false);
            
            // Load theme colors
            setThemePrimary(data.themePrimary || '#FF6B35');
            setThemeAccent(data.themeAccent || '#F7931E');

            // Load logo preview if available
            if (data.logoUrl) {
                setLogoPreview(`http://localhost:5001${data.logoUrl}`);
            }

            // Load API keys if available
            if (data.razorpayKeyId) {
                setApiKeys(prev => ({
                    ...prev,
                    razorpayKeyId: data.razorpayKeyId,
                    razorpayKeySecret: '••••••••' // Masked for security
                }));
            }
            if (data.stripePublishableKey) {
                setApiKeys(prev => ({
                    ...prev,
                    stripePublishableKey: data.stripePublishableKey,
                    stripeSecretKey: '••••••••' // Masked for security
                }));
            }

            setLoading(false);

            // Fetch cash payment requests
            fetchCashPaymentRequests();
            fetchWaiterCalls();
            fetchSubscriptionInfo();
            fetchEmployees();
        } catch (error) {
            console.error('Error fetching restaurant:', error);
            toast.error('Failed to load restaurant data');
            setRestaurant(null);
            setLoading(false);
        }
    };

    const fetchSubscriptionInfo = async () => {
        setLoadingSubscription(true);
        try {
            const res = await fetch(`http://localhost:5001/api/restaurants/${restaurantSlug}/subscription`);
            if (res.ok) {
                const data = await res.json();
                setSubscriptionInfo(data);
            }
        } catch (error) {
            console.error('Error fetching subscription:', error);
        } finally {
            setLoadingSubscription(false);
        }
    };

    const fetchEmployees = async () => {
        try {
            const res = await fetch(`http://localhost:5001/api/restaurants/${restaurantSlug}/employees/dev`);
            if (res.ok) {
                const data = await res.json();
                setEmployees(data);
            }
        } catch (error) {
            console.error('Error fetching employees:', error);
        }
    };

    const handleAddEmployee = async () => {
        if (!employeeForm.name || !employeeForm.email) {
            toast.error('Name and email are required');
            return;
        }

        if (!restaurant?.id) {
            toast.error('Restaurant not found');
            return;
        }

        setAddingEmployee(true);
        try {
            const res = await fetch('http://localhost:5001/api/restaurants/employees/dev', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    restaurantId: restaurant.id,
                    name: employeeForm.name,
                    email: employeeForm.email,
                    role: employeeForm.role
                })
            });

            if (!res.ok) {
                const error = await res.json();
                throw new Error(error.error || 'Failed to add employee');
            }

            const newEmployee = await res.json();
            setEmployees([...employees, newEmployee]);
            setShowAddEmployeeModal(false);
            setEmployeeForm({ name: '', email: '', role: 'STAFF' });
            toast.success('Employee added successfully');
            fetchSubscriptionInfo(); // Refresh usage stats
        } catch (error: any) {
            console.error('Error adding employee:', error);
            toast.error(error.message || 'Failed to add employee');
        } finally {
            setAddingEmployee(false);
        }
    };

    const handleRemoveEmployee = async (memberId: string) => {
        if (!confirm('Are you sure you want to remove this employee?')) {
            return;
        }

        try {
            const res = await fetch(`http://localhost:5001/api/restaurants/employees/${memberId}`, {
                method: 'DELETE'
            });

            if (!res.ok) {
                throw new Error('Failed to remove employee');
            }

            setEmployees(employees.filter(e => e.id !== memberId));
            toast.success('Employee removed successfully');
            fetchSubscriptionInfo(); // Refresh usage stats
        } catch (error) {
            console.error('Error removing employee:', error);
            toast.error('Failed to remove employee');
        }
    };

    const fetchAnalytics = async (date?: string) => {
        setLoadingAnalytics(true);
        try {
            const dateParam = date || analyticsDate;
            const res = await fetch(`http://localhost:5001/api/restaurants/${restaurantSlug}/analytics?date=${dateParam}`);
            const data = await res.json();
            setAnalytics(data);
        } catch (error) {
            console.error('Error fetching analytics:', error);
            toast.error('Failed to load analytics');
        } finally {
            setLoadingAnalytics(false);
        }
    };

    // Fetch analytics when tab changes to analytics or date changes
    useEffect(() => {
        if (activeTab === 'analytics' && restaurantSlug) {
            fetchAnalytics();
        }
        if (activeTab === 'payments' && restaurantSlug) {
            fetchPayments();
        }
        if (activeTab === 'orders' && restaurantSlug) {
            fetchOrders();
        }
    }, [activeTab, analyticsDate, restaurantSlug, ordersStatusFilter]);

    const fetchOrders = async () => {
        setLoadingOrders(true);
        try {
            const statusParam = ordersStatusFilter !== 'all' ? `?status=${ordersStatusFilter}` : '';
            const res = await fetch(`http://localhost:5001/api/restaurants/${restaurantSlug}/orders${statusParam}`);
            const data = await res.json();
            setOrders(data);
        } catch (error) {
            console.error('Error fetching orders:', error);
            toast.error('Failed to load orders');
        } finally {
            setLoadingOrders(false);
        }
    };

    // Update order status from admin dashboard
    const handleUpdateOrderStatus = async (orderId: string, newStatus: string) => {
        try {
            await fetch(`http://localhost:5001/api/orders/${orderId}/status`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: newStatus })
            });
            toast.success(`Order status updated to ${newStatus}`);
            fetchOrders();
        } catch (error) {
            console.error('Error updating order status:', error);
            toast.error('Failed to update order status');
        }
    };

    const handleCancelOrder = async (orderId: string, reason?: string) => {
        if (!confirm('Are you sure you want to cancel this order? This action cannot be undone.')) return;

        try {
            await fetch(`http://localhost:5001/api/orders/${orderId}/cancel`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ reason: reason || 'Cancelled by admin' })
            });
            toast.success('Order cancelled successfully');
            fetchOrders();
        } catch (error) {
            console.error('Error cancelling order:', error);
            toast.error('Failed to cancel order');
        }
    };

    const handleRefundPayment = async (sessionId: string, amount: number, tableNumber: number) => {
        // Enhanced confirmation with reason input
        const reason = prompt(`Refund $${amount.toFixed(2)} for Table ${tableNumber}?\n\nPlease provide a reason (minimum 5 characters):`);
        
        if (!reason || reason.trim().length < 5) {
            if (reason !== null) { // User didn't cancel
                toast.error('Refund reason is required (minimum 5 characters)');
            }
            return;
        }

        try {
            // Get all orders from this session
            const sessionRes = await fetch(`http://localhost:5001/api/sessions/${sessionId}`);
            const sessionData = await sessionRes.json();
            
            // Process refunds using production-ready endpoint
            for (const order of sessionData.orders) {
                await fetch(`http://localhost:5001/api/refunds/order/${order.id}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ reason: reason.trim() })
                });
            }

            toast.success(`Refunded $${amount.toFixed(2)} successfully!`);
            fetchPayments();
        } catch (error) {
            console.error('Error refunding payment:', error);
            toast.error('Failed to process refund');
        }
    };

    const handleAddOrderItem = (item: MenuItem) => {
        const newOrderItems = new Map(orderItems);
        const existingItem = newOrderItems.get(item.id);

        if (existingItem) {
            newOrderItems.set(item.id, { ...existingItem, quantity: existingItem.quantity + 1 });
        } else {
            newOrderItems.set(item.id, { ...item, quantity: 1 });
        }
        setOrderItems(newOrderItems);
    };

    const handleUpdateOrderItemQuantity = (itemId: string, delta: number) => {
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

    const handleCreateAdminOrder = async () => {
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
                items
            };

            if (isFoodTruckMode) {
                requestBody.customerName = customerName.trim();
            } else {
                requestBody.tableNumber = parseInt(selectedTable);
            }

            await fetch(`http://localhost:5001/api/restaurants/${restaurantSlug}/admin-order`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(requestBody)
            });

            toast.success('Order created successfully!');
            setShowAddOrderModal(false);
            setSelectedTable('');
            setCustomerName('');
            setOrderItems(new Map());
            fetchOrders();
        } catch (error) {
            console.error('Error creating admin order:', error);
            toast.error('Failed to create order');
        } finally {
            setCreatingOrder(false);
        }
    };

    // Edit order handlers
    const handleOpenEditOrderModal = (order: Order) => {
        setEditingOrder(order);
        const itemsMap = new Map();
        order.items.forEach(item => {
            itemsMap.set(item.id, { ...item });
        });
        setEditOrderItems(itemsMap);
        setShowEditOrderModal(true);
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

    const handleAddItemToEditOrder = (menuItem: MenuItem) => {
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
            fetchOrders();
        } catch (error) {
            console.error('Error updating order:', error);
            toast.error('Failed to update order');
        } finally {
            setUpdatingOrder(false);
        }
    };

    const fetchPayments = async () => {
        setLoadingPayments(true);
        try {
            const res = await fetch(`http://localhost:5001/api/restaurants/${restaurantSlug}/payments`);
            const data = await res.json();
            setPayments(data);
        } catch (error) {
            console.error('Error fetching payments:', error);
            toast.error('Failed to load payments');
        } finally {
            setLoadingPayments(false);
        }
    };

    const fetchCashPaymentRequests = async () => {
        if (!restaurant?.id) return;

        try {
            const res = await fetch(`http://localhost:5001/api/cash-payments/${restaurant.id}/pending`);
            const data = await res.json();
            setCashPaymentRequests(data);
        } catch (error) {
            console.error('Error fetching cash payment requests:', error);
        }
    };

    const fetchWaiterCalls = async () => {
        if (!restaurant?.id) return;

        try {
            const res = await fetch(`http://localhost:5001/api/waiter-calls/${restaurant.id}/pending`);
            const data = await res.json();
            setWaiterCalls(data);
        } catch (error) {
            console.error('Error fetching waiter calls:', error);
        }
    };

    const handleResolveWaiterCall = async (callId: string) => {
        try {
            await fetch(`http://localhost:5001/api/waiter-calls/${callId}/resolve`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ resolvedBy: 'admin' })
            });
            toast.success('Waiter call resolved!');
            fetchWaiterCalls();
        } catch (error) {
            console.error('Error resolving waiter call:', error);
            toast.error('Failed to resolve waiter call');
        }
    };

    const handleApproveCashPayment = async (requestId: string) => {
        try {
            await fetch(`http://localhost:5001/api/cash-payments/${requestId}/approve`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ approvedBy: 'admin' })
            });
            toast.success('Payment approved!');
            fetchCashPaymentRequests();
        } catch (error) {
            console.error('Error approving payment:', error);
            toast.error('Failed to approve payment');
        }
    };

    const handleDeclineCashPayment = async (requestId: string) => {
        if (!confirm('Are you sure you want to decline this cash payment request?')) return;
        
        try {
            await fetch(`http://localhost:5001/api/cash-payments/${requestId}/decline`, {
                method: 'POST'
            });
            toast.success('Payment request declined');
            fetchCashPaymentRequests();
        } catch (error) {
            console.error('Error declining payment:', error);
            toast.error('Failed to decline payment');
        }
    };

    const handleSaveApiKeys = async () => {
        setSavingKeys(true);
        try {
            await fetch(`http://localhost:5001/api/restaurants/${restaurantSlug}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    razorpayKeyId: apiKeys.razorpayKeyId,
                    razorpayKeySecret: apiKeys.razorpayKeySecret !== '••••••••' ? apiKeys.razorpayKeySecret : undefined,
                    stripePublishableKey: apiKeys.stripePublishableKey,
                    stripeSecretKey: apiKeys.stripeSecretKey !== '••••••••' ? apiKeys.stripeSecretKey : undefined
                })
            });
            toast.success('API keys saved successfully!');
            fetchRestaurant();
        } catch (error) {
            console.error('Error saving API keys:', error);
            toast.error('Failed to save API keys');
        } finally {
            setSavingKeys(false);
        }
    };

    const handleUpdateRestaurantSettings = async () => {
        setSavingSettings(true);
        try {
            const res = await fetch(`http://localhost:5001/api/restaurants/${restaurantSlug}/settings`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    mode: restaurantMode,
                    billingEnabled: billingEnabled,
                    paymentBeforeOrder: paymentBeforeOrder
                })
            });

            if (!res.ok) {
                const error = await res.json();
                throw new Error(error.error || 'Failed to update settings');
            }

            toast.success('Restaurant settings updated successfully!');
            fetchRestaurant();
        } catch (error: any) {
            console.error('Error updating settings:', error);
            toast.error(error.message || 'Failed to update settings');
        } finally {
            setSavingSettings(false);
        }
    };

    const handleSaveTheme = async () => {
        setSavingTheme(true);
        try {
            const res = await fetch(`http://localhost:5001/api/restaurants/${restaurantSlug}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    themePrimary: themePrimary,
                    themeAccent: themeAccent
                })
            });

            if (!res.ok) {
                throw new Error('Failed to save theme');
            }

            toast.success('Theme colors saved successfully!');
            fetchRestaurant();
        } catch (error) {
            console.error('Error saving theme:', error);
            toast.error('Failed to save theme colors');
        } finally {
            setSavingTheme(false);
        }
    };

    const handleLogoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;

        // Validate file type
        if (!file.type.startsWith('image/')) {
            toast.error('Please upload an image file');
            return;
        }

        // Validate file size (5MB max)
        if (file.size > 5 * 1024 * 1024) {
            toast.error('Image size must be less than 5MB');
            return;
        }

        setUploadingLogo(true);
        try {
            const formData = new FormData();
            formData.append('logo', file);

            const res = await fetch(`http://localhost:5001/api/restaurants/${restaurantSlug}/upload-logo`, {
                method: 'POST',
                body: formData
            });

            if (!res.ok) throw new Error('Upload failed');

            const data = await res.json();
            toast.success('Logo uploaded successfully!');
            setLogoPreview(`http://localhost:5001${data.logoUrl}`);
            fetchRestaurant();
        } catch (error) {
            console.error('Error uploading logo:', error);
            toast.error('Failed to upload logo');
        } finally {
            setUploadingLogo(false);
        }
    };

    const handleDeleteLogo = async () => {
        if (!confirm('Are you sure you want to delete the restaurant logo?')) return;

        try {
            const res = await fetch(`http://localhost:5001/api/restaurants/${restaurantSlug}/logo`, {
                method: 'DELETE'
            });

            if (!res.ok) throw new Error('Delete failed');

            toast.success('Logo deleted successfully!');
            setLogoPreview(null);
            fetchRestaurant();
        } catch (error) {
            console.error('Error deleting logo:', error);
            toast.error('Failed to delete logo');
        }
    };

    const handleToggleAvailability = async (itemId: string, currentStatus: boolean) => {
        try {
            await fetch(`http://localhost:5001/api/menu-items/${itemId}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ isAvailable: !currentStatus }),
            });
            toast.success(!currentStatus ? 'Item marked as available' : 'Item marked as unavailable');
            fetchRestaurant();
        } catch (error) {
            console.error('Error toggling availability:', error);
            toast.error('Failed to update availability');
        }
    };

    const handleSaveItem = async () => {
        try {
            if (editingItem) {
                // Update existing item
                await fetch(`http://localhost:5001/api/menu-items/${editingItem.id}`, {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(itemForm),
                });
                toast.success('Menu item updated successfully');
            } else {
                // Create new item
                await fetch(`http://localhost:5001/api/restaurants/${restaurantSlug}/menu-items`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(itemForm),
                });
                toast.success('Menu item created successfully');
            }
            setShowItemModal(false);
            setEditingItem(null);
            resetItemForm();
            fetchRestaurant();
        } catch (error) {
            console.error('Error saving item:', error);
            toast.error('Failed to save menu item');
        }
    };

    const handleDeleteItem = async (itemId: string) => {
        if (!confirm('Are you sure you want to delete this item?')) return;

        try {
            await fetch(`http://localhost:5001/api/menu-items/${itemId}`, {
                method: 'DELETE',
            });
            toast.success('Menu item deleted successfully');
            fetchRestaurant();
        } catch (error) {
            console.error('Error deleting item:', error);
            toast.error('Failed to delete menu item');
        }
    };

    const handleSaveCategory = async () => {
        try {
            if (editingCategory) {
                await fetch(`http://localhost:5001/api/categories/${editingCategory.id}`, {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(categoryForm),
                });
                toast.success('Category updated successfully');
            } else {
                await fetch(`http://localhost:5001/api/restaurants/${restaurantSlug}/categories`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(categoryForm),
                });
                toast.success('Category created successfully');
            }
            setShowCategoryModal(false);
            setEditingCategory(null);
            resetCategoryForm();
            fetchRestaurant();
        } catch (error) {
            console.error('Error saving category:', error);
            toast.error('Failed to save category');
        }
    };

    const handleDeleteCategory = async (categoryId: string) => {
        if (!confirm('Are you sure you want to delete this category?')) return;

        try {
            await fetch(`http://localhost:5001/api/categories/${categoryId}`, {
                method: 'DELETE',
            });
            toast.success('Category deleted successfully');
            fetchRestaurant();
        } catch (error: any) {
            console.error('Error deleting category:', error);
            toast.error(error.message || 'Failed to delete category');
        }
    };

    const openEditItem = (item: MenuItem) => {
        setEditingItem(item);
        setItemForm({
            name: item.name,
            description: item.description || '',
            price: item.price.toString(),
            categoryId: item.categoryId,
            imageUrl: item.imageUrl || '',
            emoji: item.emoji || '',
            isVegetarian: item.isVegetarian,
            isVegan: item.isVegan,
            isGlutenFree: item.isGlutenFree,
            spiceLevel: item.spiceLevel,
            alternativeItemId: item.alternativeItemId || ''
        });
        setShowItemModal(true);
    };

    const openEditCategory = (category: Category) => {
        setEditingCategory(category);
        setCategoryForm({
            name: category.name,
            sortOrder: category.sortOrder
        });
        setShowCategoryModal(true);
    };

    const resetItemForm = () => {
        setItemForm({
            name: '',
            description: '',
            price: '',
            categoryId: restaurant?.categories[0]?.id || '',
            imageUrl: '',
            emoji: '',
            isVegetarian: false,
            isVegan: false,
            isGlutenFree: false,
            spiceLevel: 0,
            alternativeItemId: ''
        });
    };

    const resetCategoryForm = () => {
        setCategoryForm({
            name: '',
            sortOrder: 0
        });
    };

    // QR Code Functions
    const fetchTables = async () => {
        try {
            const res = await fetch(`http://localhost:5001/api/restaurants/${restaurantSlug}/tables`);
            const data = await res.json();
            setTables(data);
            if (data.length === 0) {
                setShowTableSetup(true);
            }
        } catch (error) {
            console.error('Error fetching tables:', error);
        }
    };

    const handleCreateTables = async () => {
        const count = parseInt(tableCount);
        if (!count || count < 1 || count > 100) {
            toast.error('Please enter a number between 1 and 100');
            return;
        }

        setCreatingTables(true);
        try {
            const res = await fetch(`http://localhost:5001/api/restaurants/${restaurantSlug}/tables/bulk`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ count }),
            });
            const data = await res.json();
            setTables(data);
            setShowTableSetup(false);
            setTableCount('');
            toast.success(`Created ${count} tables successfully!`);
        } catch (error) {
            console.error('Error creating tables:', error);
            toast.error('Failed to create tables');
        } finally {
            setCreatingTables(false);
        }
    };

    const handleAddTable = async () => {
        try {
            const res = await fetch(`http://localhost:5001/api/restaurants/${restaurantSlug}/tables`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
            });
            const newTable = await res.json();
            setTables([...tables, newTable]);
            toast.success(`Added Table ${newTable.number}`);
        } catch (error) {
            console.error('Error adding table:', error);
            toast.error('Failed to add table');
        }
    };

    const downloadQRCode = (tableNumber: number) => {
        const svgElement = qrRefs.current[tableNumber]?.querySelector('svg');
        if (!svgElement) return;

        const svgData = new XMLSerializer().serializeToString(svgElement);
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        const img = new Image();

        img.onload = () => {
            canvas.width = img.width;
            canvas.height = img.height;
            ctx?.drawImage(img, 0, 0);
            canvas.toBlob((blob) => {
                if (blob) {
                    saveAs(blob, `table-${tableNumber}-qr.png`);
                }
            });
        };

        img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgData)));
    };

    const downloadAllQRCodes = async () => {
        const zip = new JSZip();

        for (const table of tables) {
            const svgElement = qrRefs.current[table.number]?.querySelector('svg');
            if (!svgElement) continue;

            const svgData = new XMLSerializer().serializeToString(svgElement);
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            const img = new Image();

            await new Promise((resolve) => {
                img.onload = () => {
                    canvas.width = 512;
                    canvas.height = 512;
                    ctx?.drawImage(img, 0, 0);
                    canvas.toBlob((blob) => {
                        if (blob) {
                            zip.file(`table-${table.number}-qr.png`, blob);
                        }
                        resolve(null);
                    });
                };
                img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgData)));
            });
        }

        const content = await zip.generateAsync({ type: 'blob' });
        saveAs(content, `${restaurant?.name || 'restaurant'}-qr-codes.zip`);
        toast.success('Downloaded all QR codes!');
    };

    useEffect(() => {
        if (activeTab === 'qrcodes') {
            fetchTables();
        }
    }, [activeTab]);

    const filteredItems = (restaurant?.menuItems || []).filter(item =>
        item.name.toLowerCase().includes(searchTerm.toLowerCase())
    );

    if (loading) {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900 mx-auto"></div>
                    <p className="mt-4 text-gray-600">Loading admin dashboard...</p>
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

    return (
        <div className="min-h-screen bg-gradient-to-br from-gray-50 via-orange-50/20 to-gray-50">
            <Toaster position="top-right" />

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
                                <p className="text-sm text-gray-600">Admin Dashboard</p>
                            </div>
                        </div>
                        <div className="flex gap-3 items-center">
                            {/* Cash Payment Notifications */}
                            <div className="relative">
                                <button
                                    onClick={() => setShowNotifications(!showNotifications)}
                                    className="relative p-2 text-gray-600 hover:text-orange-500 hover:bg-orange-50 rounded-lg transition-colors"
                                >
                                    <Bell className="w-6 h-6" />
                                    {cashPaymentRequests.length > 0 && (
                                        <span className="absolute top-0 right-0 w-5 h-5 bg-red-500 text-white text-xs font-bold rounded-full flex items-center justify-center">
                                            {cashPaymentRequests.length}
                                        </span>
                                    )}
                                </button>

                                {/* Notifications Dropdown */}
                                {showNotifications && (
                                    <div className="absolute right-0 mt-2 w-96 bg-white rounded-xl shadow-2xl border border-gray-200 z-50">
                                        <div className="p-4 border-b border-gray-200">
                                            <h3 className="font-bold text-gray-900">Cash Payment Requests</h3>
                                            <p className="text-xs text-gray-600 mt-1">{cashPaymentRequests.length} pending</p>
                                        </div>
                                        <div className="max-h-96 overflow-y-auto">
                                            {cashPaymentRequests.length === 0 ? (
                                                <div className="p-8 text-center text-gray-500">
                                                    <Bell className="w-12 h-12 mx-auto mb-2 text-gray-300" />
                                                    <p>No pending requests</p>
                                                </div>
                                            ) : (
                                                cashPaymentRequests.map((request) => (
                                                    <div key={request.id} className="p-4 border-b border-gray-100 hover:bg-gray-50">
                                                        <div className="flex items-start justify-between mb-3">
                                                            <div>
                                                                <p className="font-semibold text-gray-900">Table {request.tableNumber}</p>
                                                                <p className="text-sm text-gray-600">₹{request.amount.toFixed(2)}</p>
                                                                <p className="text-xs text-gray-500 mt-1">
                                                                    {new Date(request.createdAt).toLocaleTimeString()}
                                                                </p>
                                                            </div>
                                                            <span className="px-2 py-1 bg-yellow-100 text-yellow-700 text-xs font-medium rounded">
                                                                Pending
                                                            </span>
                                                        </div>
                                                        <div className="flex gap-2">
                                                            <button
                                                                onClick={() => handleApproveCashPayment(request.id)}
                                                                className="flex-1 flex items-center justify-center gap-1 px-3 py-2 bg-green-500 text-white rounded-lg text-sm font-medium hover:bg-green-600 transition-colors"
                                                            >
                                                                <Check className="w-4 h-4" />
                                                                Approve
                                                            </button>
                                                            <button
                                                                onClick={() => handleDeclineCashPayment(request.id)}
                                                                className="flex-1 flex items-center justify-center gap-1 px-3 py-2 bg-red-500 text-white rounded-lg text-sm font-medium hover:bg-red-600 transition-colors"
                                                            >
                                                                <X className="w-4 h-4" />
                                                                Decline
                                                            </button>
                                                        </div>
                                                    </div>
                                                ))
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>

                            <a
                                href={`/menu/${restaurant.slug}?table=1`}
                                target="_blank"
                                className="px-4 py-2 text-sm font-medium bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 rounded-xl transition-colors shadow-sm"
                            >
                                View Menu
                            </a>
                            <a
                                href={`/kitchen/${restaurant.slug}`}
                                target="_blank"
                                className="px-4 py-2 text-sm font-semibold bg-gradient-to-r from-orange-500 to-orange-600 text-white hover:from-orange-600 hover:to-orange-700 rounded-xl transition-all shadow-lg"
                            >
                                Kitchen View
                            </a>
                        </div>
                    </div>
                </div>
            </div>

            {/* Tabs */}
            <div className="bg-white border-b border-gray-200 sticky top-[73px] z-30">
                <div className="max-w-7xl mx-auto px-4 sm:px-6">
                    <div className="flex gap-8 overflow-x-auto scrollbar-hide">
                        <button
                            onClick={() => setActiveTab('menu')}
                            className={`py-4 px-2 border-b-2 font-medium text-sm transition-colors whitespace-nowrap ${activeTab === 'menu'
                                ? 'border-orange-500 text-orange-600'
                                : 'border-transparent text-gray-600 hover:text-gray-900'
                                }`}
                        >
                            Menu Items
                        </button>
                        <button
                            onClick={() => setActiveTab('categories')}
                            className={`py-4 px-2 border-b-2 font-medium text-sm transition-colors whitespace-nowrap ${activeTab === 'categories'
                                ? 'border-orange-500 text-orange-600'
                                : 'border-transparent text-gray-600 hover:text-gray-900'
                                }`}
                        >
                            Categories
                        </button>
                        <button
                            onClick={() => setActiveTab('qrcodes')}
                            className={`py-4 px-2 border-b-2 font-medium text-sm transition-colors whitespace-nowrap ${activeTab === 'qrcodes'
                                ? 'border-orange-500 text-orange-600'
                                : 'border-transparent text-gray-600 hover:text-gray-900'
                                }`}
                        >
                            QR Codes
                        </button>
                        <button
                            onClick={() => setActiveTab('orders')}
                            className={`py-4 px-2 border-b-2 font-medium text-sm transition-colors whitespace-nowrap ${activeTab === 'orders'
                                ? 'border-orange-500 text-orange-600'
                                : 'border-transparent text-gray-600 hover:text-gray-900'
                                }`}
                        >
                            <span className="flex items-center gap-1">
                                <ClipboardList size={16} />
                                Orders
                            </span>
                        </button>
                        <button
                            onClick={() => setActiveTab('analytics')}
                            className={`py-4 px-2 border-b-2 font-medium text-sm transition-colors whitespace-nowrap ${activeTab === 'analytics'
                                ? 'border-orange-500 text-orange-600'
                                : 'border-transparent text-gray-600 hover:text-gray-900'
                                }`}
                        >
                            Analytics
                        </button>
                        <button
                            onClick={() => setActiveTab('payments')}
                            className={`py-4 px-2 border-b-2 font-medium text-sm transition-colors whitespace-nowrap ${activeTab === 'payments'
                                ? 'border-orange-500 text-orange-600'
                                : 'border-transparent text-gray-600 hover:text-gray-900'
                                }`}
                        >
                            Payments
                        </button>
                        <button
                            onClick={() => setActiveTab('settings')}
                            className={`py-4 px-2 border-b-2 font-medium text-sm transition-colors whitespace-nowrap ${activeTab === 'settings'
                                ? 'border-orange-500 text-orange-600'
                                : 'border-transparent text-gray-600 hover:text-gray-900'
                                }`}
                        >
                            Settings
                        </button>
                        <button
                            onClick={() => setActiveTab('waiter-calls')}
                            className={`py-4 px-2 border-b-2 font-medium text-sm transition-colors whitespace-nowrap ${activeTab === 'waiter-calls'
                                ? 'border-orange-500 text-orange-600'
                                : 'border-transparent text-gray-600 hover:text-gray-900'
                                }`}
                        >
                            <span className="flex items-center gap-1">
                                <Bell size={16} />
                                Waiter Calls
                            </span>
                        </button>
                    </div>
                </div>
            </div>

            {/* Content */}
            <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
                {activeTab === 'menu' && (
                    <div>
                        {/* Menu Items Header */}
                        <div className="flex justify-between items-center mb-6">
                            <div>
                                <h2 className="text-2xl font-bold text-gray-900">Menu Items</h2>
                                <p className="text-sm text-gray-600 mt-1">{restaurant.menuItems?.length || 0} items total</p>
                            </div>
                            <button
                                onClick={() => {
                                    resetItemForm();
                                    setEditingItem(null);
                                    setShowItemModal(true);
                                }}
                                className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white rounded-xl transition-all font-semibold shadow-lg hover:shadow-xl"
                            >
                                <Plus className="w-4 h-4" />
                                Add Item
                            </button>
                        </div>

                        {/* Search */}
                        <div className="mb-6">
                            <input
                                type="text"
                                placeholder="Search menu items..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all shadow-sm"
                            />
                        </div>

                        {/* Menu Items Table */}
                        <div className="bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden">
                            <table className="min-w-full divide-y divide-gray-200">
                                <thead className="bg-gray-50">
                                    <tr>
                                        <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                                            Item
                                        </th>
                                        <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                                            Category
                                        </th>
                                        <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                                            Price
                                        </th>
                                        <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                                            Available
                                        </th>
                                        <th className="px-6 py-4 text-right text-xs font-semibold text-gray-700 uppercase tracking-wider">
                                            Actions
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="bg-white divide-y divide-gray-200">
                                    {filteredItems.map((item) => (
                                        <tr key={item.id} className="hover:bg-gray-50 transition-colors">
                                            <td className="px-6 py-4">
                                                <div className="flex items-center">
                                                    <span className="text-2xl mr-3">{item.emoji || '🍽️'}</span>
                                                    <div>
                                                        <div className="text-sm font-semibold text-gray-900">{item.name}</div>
                                                        <div className="text-sm text-gray-600 line-clamp-1">{item.description}</div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className="px-2.5 py-1 text-xs font-medium bg-orange-50 text-orange-700 border border-orange-200 rounded-lg">
                                                    {item.category?.name || 'No Category'}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 text-sm font-semibold text-gray-900">
                                                ${item.price.toFixed(2)}
                                            </td>
                                            <td className="px-6 py-4">
                                                <button
                                                    onClick={() => handleToggleAvailability(item.id, item.isAvailable)}
                                                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${item.isAvailable ? 'bg-green-500' : 'bg-gray-300'
                                                        }`}
                                                >
                                                    <span
                                                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform shadow-sm ${item.isAvailable ? 'translate-x-6' : 'translate-x-1'
                                                            }`}
                                                    />
                                                </button>
                                            </td>
                                            <td className="px-6 py-4 text-right text-sm font-medium">
                                                <button
                                                    onClick={() => openEditItem(item)}
                                                    className="text-orange-600 hover:text-orange-900 mr-4 transition-colors"
                                                >
                                                    <Edit2 className="w-4 h-4" />
                                                </button>
                                                <button
                                                    onClick={() => handleDeleteItem(item.id)}
                                                    className="text-red-600 hover:text-red-900 transition-colors"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {activeTab === 'categories' && (
                    <div>
                        <div className="flex justify-between items-center mb-6">
                            <div>
                                <h2 className="text-2xl font-bold text-gray-900">Categories</h2>
                                <p className="text-sm text-gray-600 mt-1">{restaurant.categories?.length || 0} categories</p>
                            </div>
                            <button
                                onClick={() => {
                                    resetCategoryForm();
                                    setEditingCategory(null);
                                    setShowCategoryModal(true);
                                }}
                                className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white rounded-xl transition-all font-semibold shadow-lg hover:shadow-xl"
                            >
                                <Plus className="w-4 h-4" />
                                Add Category
                            </button>
                        </div>

                        <div className="bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden">
                            <table className="min-w-full divide-y divide-gray-200">
                                <thead className="bg-gray-50">
                                    <tr>
                                        <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                                            Name
                                        </th>
                                        <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                                            Sort Order
                                        </th>
                                        <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                                            Items
                                        </th>
                                        <th className="px-6 py-4 text-right text-xs font-semibold text-gray-700 uppercase tracking-wider">
                                            Actions
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="bg-white divide-y divide-gray-200">
                                    {restaurant.categories.map((category) => (
                                        <tr key={category.id} className="hover:bg-gray-50 transition-colors">
                                            <td className="px-6 py-4 text-sm font-semibold text-gray-900">
                                                {category.name}
                                            </td>
                                            <td className="px-6 py-4 text-sm text-gray-600">
                                                {category.sortOrder}
                                            </td>
                                            <td className="px-6 py-4 text-sm text-gray-600">
                                                {(restaurant.menuItems || []).filter(item => item.categoryId === category.id).length} items
                                            </td>
                                            <td className="px-6 py-4 text-right text-sm font-medium">
                                                <button
                                                    onClick={() => openEditCategory(category)}
                                                    className="text-orange-600 hover:text-orange-900 mr-4 transition-colors"
                                                >
                                                    <Edit2 className="w-4 h-4" />
                                                </button>
                                                <button
                                                    onClick={() => handleDeleteCategory(category.id)}
                                                    className="text-red-600 hover:text-red-900 transition-colors"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {activeTab === 'qrcodes' && (
                    <div>
                        <div className="flex justify-between items-center mb-6">
                            <div>
                                <h2 className="text-2xl font-bold text-gray-900">QR Codes</h2>
                                <p className="text-sm text-gray-600 mt-1">{tables.length} tables</p>
                            </div>
                            {tables.length > 0 && (
                                <div className="flex gap-3">
                                    <button
                                        onClick={handleAddTable}
                                        className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white rounded-xl transition-all font-semibold shadow-lg hover:shadow-xl"
                                    >
                                        <Plus className="w-4 h-4" />
                                        Add Table
                                    </button>
                                    <button
                                        onClick={downloadAllQRCodes}
                                        className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white rounded-xl transition-all font-semibold shadow-lg hover:shadow-xl"
                                    >
                                        <Download className="w-4 h-4" />
                                        Download All
                                    </button>
                                </div>
                            )}
                        </div>

                        {showTableSetup && (
                            <div className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-xl border border-gray-200 p-8 max-w-md mx-auto">
                                <div className="text-center mb-6">
                                    <div className="w-16 h-16 bg-gradient-to-br from-orange-500 to-orange-600 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg">
                                        <QrCode className="w-8 h-8 text-white" />
                                    </div>
                                    <h3 className="text-2xl font-bold text-gray-900 mb-2">Set Up Your Tables</h3>
                                    <p className="text-gray-600">How many tables does your restaurant have?</p>
                                </div>
                                <div className="space-y-4">
                                    <input
                                        type="number"
                                        min="1"
                                        max="100"
                                        value={tableCount}
                                        onChange={(e) => setTableCount(e.target.value)}
                                        placeholder="Enter number of tables (1-100)"
                                        className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-orange-500 focus:border-transparent text-center text-lg shadow-sm"
                                    />
                                    <button
                                        onClick={handleCreateTables}
                                        disabled={creatingTables}
                                        className="w-full px-6 py-3 bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 disabled:from-gray-400 disabled:to-gray-400 text-white rounded-xl transition-all font-semibold shadow-lg"
                                    >
                                        {creatingTables ? 'Creating...' : 'Create Tables & QR Codes'}
                                    </button>
                                </div>
                            </div>
                        )}

                        {!showTableSetup && tables.length > 0 && (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                                {tables.map((table) => (
                                    <div key={table.id} className="bg-white rounded-xl shadow-lg border border-gray-200 p-6 hover:shadow-xl transition-all hover:border-orange-200">
                                        <div className="text-center mb-4">
                                            <h3 className="text-lg font-bold text-gray-900 mb-1">Table {table.number}</h3>
                                            <p className="text-sm text-gray-600">Capacity: {table.capacity}</p>
                                        </div>
                                        <div
                                            ref={(el) => (qrRefs.current[table.number] = el)}
                                            className="bg-white p-4 rounded-xl border-2 border-gray-200 mb-4"
                                        >
                                            <QRCodeSVG
                                                value={table.qrCode}
                                                size={200}
                                                level="H"
                                                includeMargin={true}
                                                className="w-full h-auto"
                                            />
                                        </div>
                                        <div className="text-xs text-gray-500 mb-4 break-all font-mono bg-gray-50 p-2 rounded-lg">
                                            {table.qrCode}
                                        </div>
                                        <button
                                            onClick={() => downloadQRCode(table.number)}
                                            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-gray-100 to-gray-200 hover:from-gray-200 hover:to-gray-300 text-gray-700 rounded-xl transition-all font-medium shadow-sm"
                                        >
                                            <Download className="w-4 h-4" />
                                            Download
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {/* Orders Tab Content */}
                {activeTab === 'orders' && (
                    <div>
                        {/* Orders Header */}
                        <div className="flex justify-between items-center mb-6">
                            <div>
                                <h2 className="text-2xl font-bold text-gray-900">Order Management</h2>
                                <p className="text-sm text-gray-600 mt-1">{orders.length} orders</p>
                            </div>
                            <button
                                onClick={() => setShowAddOrderModal(true)}
                                className="px-4 py-2 bg-gradient-to-r from-orange-500 to-orange-600 text-white font-semibold rounded-xl hover:from-orange-600 hover:to-orange-700 transition-all shadow-lg flex items-center gap-2"
                            >
                                <ShoppingCart size={18} />
                                Add Order
                            </button>
                        </div>

                        {/* Status Filter Buttons */}
                        <div className="flex gap-2 mb-6 flex-wrap">
                            {(['all', 'received', 'cooking', 'ready', 'served'] as const).map((status) => (
                                <button
                                    key={status}
                                    onClick={() => setOrdersStatusFilter(status)}
                                    className={`px-4 py-2 rounded-lg font-medium text-sm transition-colors ${ordersStatusFilter === status
                                        ? 'bg-orange-500 text-white'
                                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                                        }`}
                                >
                                    {status === 'all' ? 'All Orders' : status.charAt(0).toUpperCase() + status.slice(1)}
                                </button>
                            ))}
                        </div>

                        {/* Orders List */}
                        {loadingOrders ? (
                            <div className="flex justify-center items-center py-12">
                                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-500"></div>
                            </div>
                        ) : orders.length === 0 ? (
                            <div className="text-center py-12 bg-gray-50 rounded-xl">
                                <ClipboardList className="mx-auto h-12 w-12 text-gray-400" />
                                <p className="mt-4 text-gray-600">No orders found</p>
                            </div>
                        ) : (
                            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                                {orders.map((order) => (
                                    <div key={order.id} className="bg-white rounded-xl shadow-md border border-gray-100 overflow-hidden">
                                        {/* Order Header */}
                                        <div className="p-4 bg-gradient-to-r from-gray-50 to-white border-b">
                                            <div className="flex justify-between items-start">
                                                <div>
                                                    <h3 className="font-bold text-lg">
                                                        {order.customerNameSnapshot || `Table ${order.tableNumberSnapshot}`}
                                                    </h3>
                                                    <p className="text-xs text-gray-500">
                                                        {new Date(order.createdAt).toLocaleTimeString()}
                                                        {order.placedByStaff && (
                                                            <span className="ml-2 px-2 py-0.5 bg-blue-100 text-blue-700 rounded-full text-xs">
                                                                Staff Order
                                                            </span>
                                                        )}
                                                    </p>
                                                </div>
                                                <span className={`px-3 py-1 rounded-full text-xs font-semibold ${order.status === 'received' ? 'bg-blue-100 text-blue-700' :
                                                    order.status === 'cooking' ? 'bg-yellow-100 text-yellow-700' :
                                                        order.status === 'ready' ? 'bg-green-100 text-green-700' :
                                                            'bg-gray-100 text-gray-700'
                                                    }`}>
                                                    {order.status === 'received' && <Clock size={12} className="inline mr-1" />}
                                                    {order.status === 'cooking' && <ChefHat size={12} className="inline mr-1" />}
                                                    {order.status === 'ready' && <CheckCircle size={12} className="inline mr-1" />}
                                                    {order.status === 'served' && <Utensils size={12} className="inline mr-1" />}
                                                    {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
                                                </span>
                                            </div>
                                        </div>

                                        {/* Order Items */}
                                        <div className="p-4">
                                            <ul className="space-y-2">
                                                {order.items.map((item, idx) => (
                                                    <li key={idx} className="flex justify-between text-sm">
                                                        <span className="text-gray-700">
                                                            {item.quantity}× {item.nameSnapshot || 'Unknown Item'}
                                                        </span>
                                                        <span className="text-gray-500">
                                                            ₹{(item.priceSnapshot * item.quantity).toFixed(2)}
                                                        </span>
                                                    </li>
                                                ))}
                                            </ul>
                                            <div className="mt-3 pt-3 border-t flex justify-between font-semibold">
                                                <span>Total</span>
                                                <span>₹{order.items.reduce((sum, item) =>
                                                    sum + (item.priceSnapshot * item.quantity), 0
                                                ).toFixed(2)}</span>
                                            </div>
                                        </div>

                                        {/* Action Buttons */}
                                        {order.status !== 'served' && (
                                            <div className="p-4 bg-gray-50 border-t flex gap-2">
                                                {order.status === 'received' && (
                                                    <button
                                                        onClick={() => handleUpdateOrderStatus(order.id, 'cooking')}
                                                        className="flex-1 px-3 py-2 bg-yellow-500 text-white rounded-lg text-sm font-medium hover:bg-yellow-600 transition-colors flex items-center justify-center gap-1"
                                                    >
                                                        <ChefHat size={14} />
                                                        Start Cooking
                                                    </button>
                                                )}
                                                {order.status === 'cooking' && (
                                                    <button
                                                        onClick={() => handleUpdateOrderStatus(order.id, 'ready')}
                                                        className="flex-1 px-3 py-2 bg-green-500 text-white rounded-lg text-sm font-medium hover:bg-green-600 transition-colors flex items-center justify-center gap-1"
                                                    >
                                                        <CheckCircle size={14} />
                                                        Mark Ready
                                                    </button>
                                                )}
                                                {order.status === 'ready' && (
                                                    <button
                                                        onClick={() => handleUpdateOrderStatus(order.id, 'served')}
                                                        className="flex-1 px-3 py-2 bg-blue-500 text-white rounded-lg text-sm font-medium hover:bg-blue-600 transition-colors flex items-center justify-center gap-1"
                                                    >
                                                        <Utensils size={14} />
                                                        Mark Served
                                                    </button>
                                                )}
                                                <button
                                                    onClick={() => handleOpenEditOrderModal(order)}
                                                    className="px-3 py-2 bg-blue-100 text-blue-600 rounded-lg text-sm font-medium hover:bg-blue-200 transition-colors flex items-center gap-1"
                                                    title="Edit Order"
                                                >
                                                    <Edit2 size={14} />
                                                </button>
                                                <button
                                                    onClick={() => handleCancelOrder(order.id)}
                                                    className="px-3 py-2 bg-red-100 text-red-600 rounded-lg text-sm font-medium hover:bg-red-200 transition-colors"
                                                >
                                                    Cancel
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {activeTab === 'analytics' && (
                    <div>
                        {/* Analytics Header with Date Picker */}
                        <div className="flex justify-between items-center mb-6">
                            <div>
                                <h2 className="text-2xl font-bold text-gray-900">Analytics Dashboard</h2>
                                <p className="text-sm text-gray-600 mt-1">View your restaurant performance metrics</p>
                            </div>
                            <div>
                                <input
                                    type="date"
                                    value={analyticsDate}
                                    onChange={(e) => setAnalyticsDate(e.target.value)}
                                    max={new Date().toISOString().split('T')[0]}
                                    className="px-4 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500 font-medium shadow-sm"
                                />
                            </div>
                        </div>

                        {loadingAnalytics ? (
                            <div className="flex justify-center items-center py-12">
                                <div className="w-12 h-12 border-4 border-orange-500 border-t-transparent rounded-full animate-spin"></div>
                            </div>
                        ) : analytics ? (
                            <div className="space-y-6">
                                {/* Metric Cards */}
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                                    {/* Total Revenue */}
                                    <div className="bg-gradient-to-br from-green-50 to-green-100 rounded-2xl p-6 border border-green-200 shadow-lg hover:shadow-xl transition-all">
                                        <div className="flex items-center justify-between mb-2">
                                            <h3 className="text-sm font-semibold text-green-900">Total Revenue</h3>
                                            <span className="text-2xl">💰</span>
                                        </div>
                                        <p className="text-3xl font-bold text-green-700">
                                            ${analytics.revenue.total.toFixed(2)}
                                        </p>
                                        <p className="text-xs text-green-600 mt-2">
                                            {analytics.revenue.sessionsCount} closed sessions
                                        </p>
                                    </div>

                                    {/* Avg Bill per Session */}
                                    <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-2xl p-6 border border-blue-200 shadow-lg hover:shadow-xl transition-all">
                                        <div className="flex items-center justify-between mb-2">
                                            <h3 className="text-sm font-semibold text-blue-900">Avg Bill/Session</h3>
                                            <span className="text-2xl">📊</span>
                                        </div>
                                        <p className="text-3xl font-bold text-blue-700">
                                            ${analytics.revenue.avgBillPerSession.toFixed(2)}
                                        </p>
                                        <p className="text-xs text-blue-600 mt-2">
                                            Per table session
                                        </p>
                                    </div>

                                    {/* Total Orders */}
                                    <div className="bg-gradient-to-br from-purple-50 to-purple-100 rounded-2xl p-6 border border-purple-200 shadow-lg hover:shadow-xl transition-all">
                                        <div className="flex items-center justify-between mb-2">
                                            <h3 className="text-sm font-semibold text-purple-900">Total Orders</h3>
                                            <span className="text-2xl">📦</span>
                                        </div>
                                        <p className="text-3xl font-bold text-purple-700">
                                            {analytics.orders.total}
                                        </p>
                                        <p className="text-xs text-purple-600 mt-2">
                                            Orders placed
                                        </p>
                                    </div>

                                    {/* Active Sessions */}
                                    <div className="bg-gradient-to-br from-orange-50 to-orange-100 rounded-xl p-6 border border-orange-200 shadow-sm">
                                        <div className="flex items-center justify-between mb-2">
                                            <h3 className="text-sm font-semibold text-orange-900">Active Sessions</h3>
                                            <span className="text-2xl">🍽️</span>
                                        </div>
                                        <p className="text-3xl font-bold text-orange-700">
                                            {analytics.sessions.active}
                                        </p>
                                        <p className="text-xs text-orange-600 mt-2">
                                            Currently dining
                                        </p>
                                    </div>
                                </div>

                                {/* Session & Order Details */}
                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                                    {/* Session Statistics */}
                                    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                                        <h3 className="text-lg font-bold text-gray-900 mb-4">Session Statistics</h3>
                                        <div className="space-y-3">
                                            <div className="flex justify-between items-center py-3 border-b border-gray-200">
                                                <span className="text-gray-700 font-medium">Total Sessions</span>
                                                <span className="font-bold text-gray-900">{analytics.sessions.total}</span>
                                            </div>
                                            <div className="flex justify-between items-center py-3 border-b border-gray-200">
                                                <span className="text-gray-700 font-medium">Closed Sessions</span>
                                                <span className="font-bold text-gray-900">{analytics.sessions.closed}</span>
                                            </div>
                                            <div className="flex justify-between items-center py-3 border-b border-gray-200">
                                                <span className="text-gray-700 font-medium">Active Sessions</span>
                                                <span className="font-bold text-green-600">{analytics.sessions.active}</span>
                                            </div>
                                            <div className="flex justify-between items-center py-3">
                                                <span className="text-gray-700 font-medium">Avg Duration</span>
                                                <span className="font-bold text-gray-900">{analytics.sessions.avgDuration} min</span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Orders by Status */}
                                    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                                        <h3 className="text-lg font-bold text-gray-900 mb-4">Orders by Status</h3>
                                        <div className="space-y-4">
                                            <div className="flex justify-between items-center">
                                                <div className="flex items-center gap-3">
                                                    <span className="w-3 h-3 bg-blue-500 rounded-full"></span>
                                                    <span className="text-gray-700 font-medium">Received</span>
                                                </div>
                                                <span className="font-bold text-gray-900">{analytics.orders.byStatus.received}</span>
                                            </div>
                                            <div className="flex justify-between items-center">
                                                <div className="flex items-center gap-3">
                                                    <span className="w-3 h-3 bg-orange-500 rounded-full"></span>
                                                    <span className="text-gray-700 font-medium">Cooking</span>
                                                </div>
                                                <span className="font-bold text-gray-900">{analytics.orders.byStatus.cooking}</span>
                                            </div>
                                            <div className="flex justify-between items-center">
                                                <div className="flex items-center gap-3">
                                                    <span className="w-3 h-3 bg-green-500 rounded-full"></span>
                                                    <span className="text-gray-700 font-medium">Ready</span>
                                                </div>
                                                <span className="font-bold text-gray-900">{analytics.orders.byStatus.ready}</span>
                                            </div>
                                            <div className="flex justify-between items-center">
                                                <div className="flex items-center gap-3">
                                                    <span className="w-3 h-3 bg-gray-500 rounded-full"></span>
                                                    <span className="text-gray-700 font-medium">Served</span>
                                                </div>
                                                <span className="font-bold text-gray-900">{analytics.orders.byStatus.served}</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Popular Items */}
                                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                                    <h3 className="text-lg font-bold text-gray-900 mb-4">Top Selling Items</h3>
                                    {analytics.popularItems.length > 0 ? (
                                        <div className="space-y-3">
                                            {analytics.popularItems.map((item: any, index: number) => (
                                                <div key={index} className="flex items-center justify-between py-3 border-b border-gray-200 last:border-0">
                                                    <div className="flex items-center gap-3">
                                                        <div className="w-10 h-10 bg-orange-100 rounded-full flex items-center justify-center text-orange-700 font-bold text-sm">
                                                            #{index + 1}
                                                        </div>
                                                        <div>
                                                            <p className="font-semibold text-gray-900">{item.name}</p>
                                                            <p className="text-sm text-gray-600">{item.quantity} orders</p>
                                                        </div>
                                                    </div>
                                                    <div className="text-right">
                                                        <p className="font-bold text-green-600">${item.revenue.toFixed(2)}</p>
                                                        <p className="text-xs text-gray-500">revenue</p>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <p className="text-gray-500 text-center py-8">No orders for this date</p>
                                    )}
                                </div>
                            </div>
                        ) : (
                            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center">
                                <p className="text-gray-500">No analytics data available</p>
                            </div>
                        )}
                    </div>
                )}

                {activeTab === 'payments' && (
                    <div>
                        <div className="mb-6">
                            <h2 className="text-2xl font-bold text-gray-900">Payment History</h2>
                            <p className="text-sm text-gray-600 mt-1">View all completed payments and transactions</p>
                        </div>

                        {loadingPayments ? (
                            <div className="flex items-center justify-center py-12">
                                <div className="w-12 h-12 border-4 border-orange-500 border-t-transparent rounded-full animate-spin"></div>
                            </div>
                        ) : payments.length === 0 ? (
                            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center">
                                <div className="text-6xl mb-4">💳</div>
                                <h3 className="text-lg font-semibold text-gray-900 mb-2">No Payments Yet</h3>
                                <p className="text-gray-600">Payment history will appear here once customers complete their orders</p>
                            </div>
                        ) : (
                            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                                <table className="min-w-full divide-y divide-gray-200">
                                    <thead className="bg-gray-50">
                                        <tr>
                                            <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                                                Session ID
                                            </th>
                                            <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                                                Table
                                            </th>
                                            <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                                                Amount
                                            </th>
                                            <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                                                Payment Method
                                            </th>
                                            <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                                                Date & Time
                                            </th>
                                            <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                                                Status
                                            </th>
                                            <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                                                Actions
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="bg-white divide-y divide-gray-200">
                                        {payments.map((payment) => (
                                            <tr key={payment.id} className="hover:bg-gray-50 transition-colors">
                                                <td className="px-6 py-4">
                                                    <div className="text-sm font-mono text-gray-900">{payment.id.substring(0, 8)}...</div>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="text-sm font-semibold text-gray-900">Table {payment.tableNumber}</div>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="text-sm font-bold text-gray-900">${payment.totalAmount.toFixed(2)}</div>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg ${payment.paymentMethod === 'card'
                                                        ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                                        : payment.paymentMethod === 'upi'
                                                            ? 'bg-purple-50 text-purple-700 border border-purple-200'
                                                            : 'bg-green-50 text-green-700 border border-green-200'
                                                        }`}>
                                                        {payment.paymentMethod === 'card' && '💳'}
                                                        {payment.paymentMethod === 'upi' && '📱'}
                                                        {payment.paymentMethod === 'cash' && '💵'}
                                                        <span className="capitalize">{payment.paymentMethod}</span>
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="text-sm text-gray-900">
                                                        {new Date(payment.closedAt).toLocaleDateString()}
                                                    </div>
                                                    <div className="text-xs text-gray-500">
                                                        {new Date(payment.closedAt).toLocaleTimeString()}
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium bg-green-50 text-green-700 border border-green-200 rounded-lg">
                                                        <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                                                            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                                                        </svg>
                                                        Paid
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <button
                                                        onClick={() => handleRefundPayment(payment.id, payment.totalAmount, payment.tableNumber)}
                                                        className="flex items-center gap-1.5 px-3 py-1.5 bg-red-50 text-red-700 border border-red-200 rounded-lg text-xs font-medium hover:bg-red-100 transition-colors"
                                                        title="Refund payment and cancel orders"
                                                    >
                                                        <X className="w-3 h-3" />
                                                        Refund
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        {/* Payment Summary Cards */}
                        {payments.length > 0 && (
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-6">
                                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                                    <div className="text-sm text-gray-600 mb-2">Total Revenue</div>
                                    <div className="text-3xl font-bold text-gray-900">
                                        ${payments.reduce((sum, p) => sum + p.totalAmount, 0).toFixed(2)}
                                    </div>
                                </div>
                                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                                    <div className="text-sm text-gray-600 mb-2">Total Transactions</div>
                                    <div className="text-3xl font-bold text-gray-900">{payments.length}</div>
                                </div>
                                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                                    <div className="text-sm text-gray-600 mb-2">Average Bill</div>
                                    <div className="text-3xl font-bold text-gray-900">
                                        ${(payments.reduce((sum, p) => sum + p.totalAmount, 0) / payments.length).toFixed(2)}
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {activeTab === 'settings' && (
                    <div>
                        <h2 className="text-2xl font-bold text-gray-900 mb-6">Restaurant Settings</h2>

                        {/* Restaurant Mode Selection */}
                        <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6 mb-6">
                            <div className="flex items-center gap-3 mb-6">
                                <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
                                    <span className="text-2xl">🍽️</span>
                                </div>
                                <div>
                                    <h3 className="text-lg font-bold text-gray-900">Restaurant Mode</h3>
                                    <p className="text-sm text-gray-600">Choose how you want to identify customers</p>
                                </div>
                            </div>

                            <div className="space-y-4">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {/* Table Service Mode */}
                                    <button
                                        onClick={() => setRestaurantMode('table')}
                                        className={`p-4 border-2 rounded-xl transition-all ${
                                            restaurantMode === 'table'
                                                ? 'border-orange-500 bg-orange-50'
                                                : 'border-gray-200 hover:border-gray-300'
                                        }`}
                                    >
                                        <div className="flex items-start gap-3">
                                            <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center mt-0.5 ${
                                                restaurantMode === 'table'
                                                    ? 'border-orange-500 bg-orange-500'
                                                    : 'border-gray-300'
                                            }`}>
                                                {restaurantMode === 'table' && (
                                                    <div className="w-2 h-2 bg-white rounded-full"></div>
                                                )}
                                            </div>
                                            <div className="flex-1 text-left">
                                                <div className="font-semibold text-gray-900 mb-1">Table Service</div>
                                                <div className="text-sm text-gray-600">
                                                    Orders are identified by table numbers. Best for dine-in restaurants.
                                                </div>
                                            </div>
                                        </div>
                                    </button>

                                    {/* Food Truck Mode */}
                                    <button
                                        onClick={() => setRestaurantMode('foodtruck')}
                                        className={`p-4 border-2 rounded-xl transition-all ${
                                            restaurantMode === 'foodtruck'
                                                ? 'border-orange-500 bg-orange-50'
                                                : 'border-gray-200 hover:border-gray-300'
                                        }`}
                                    >
                                        <div className="flex items-start gap-3">
                                            <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center mt-0.5 ${
                                                restaurantMode === 'foodtruck'
                                                    ? 'border-orange-500 bg-orange-500'
                                                    : 'border-gray-300'
                                            }`}>
                                                {restaurantMode === 'foodtruck' && (
                                                    <div className="w-2 h-2 bg-white rounded-full"></div>
                                                )}
                                            </div>
                                            <div className="flex-1 text-left">
                                                <div className="font-semibold text-gray-900 mb-1">Food Truck Mode</div>
                                                <div className="text-sm text-gray-600">
                                                    Orders are identified by customer names. Best for food trucks and takeaway.
                                                </div>
                                            </div>
                                        </div>
                                    </button>
                                </div>

                                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                                    <p className="text-sm text-blue-800">
                                        <strong>Note:</strong> Changing the mode will affect how new orders are created. Existing orders will remain unchanged.
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* Billing Control */}
                        <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6 mb-6">
                            <div className="flex items-center gap-3 mb-6">
                                <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
                                    <span className="text-2xl">💳</span>
                                </div>
                                <div>
                                    <h3 className="text-lg font-bold text-gray-900">Billing Control</h3>
                                    <p className="text-sm text-gray-600">Enable or disable online payment functionality</p>
                                </div>
                            </div>

                            <div className="space-y-4">
                                <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                                    <div className="flex-1">
                                        <div className="font-semibold text-gray-900 mb-1">Enable Online Billing</div>
                                        <div className="text-sm text-gray-600">
                                            Allow customers to pay their bills online through the menu page
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => setBillingEnabled(!billingEnabled)}
                                        className={`relative inline-flex h-8 w-14 items-center rounded-full transition-colors ${
                                            billingEnabled ? 'bg-green-500' : 'bg-gray-300'
                                        }`}
                                    >
                                        <span
                                            className={`inline-block h-6 w-6 transform rounded-full bg-white transition-transform shadow-sm ${
                                                billingEnabled ? 'translate-x-7' : 'translate-x-1'
                                            }`}
                                        />
                                    </button>
                                </div>

                                <div className={`p-3 rounded-lg border ${
                                    billingEnabled
                                        ? 'bg-green-50 border-green-200'
                                        : 'bg-yellow-50 border-yellow-200'
                                }`}>
                                    <p className={`text-sm ${
                                        billingEnabled ? 'text-green-800' : 'text-yellow-800'
                                    }`}>
                                        {billingEnabled ? (
                                            <>
                                                <strong>✓ Billing Enabled:</strong> Customers can view and pay their bills online using card, UPI, or cash payment options.
                                            </>
                                        ) : (
                                            <>
                                                <strong>⚠ Billing Disabled:</strong> Customers will be directed to pay at the counter. Online payment options will be hidden.
                                            </>
                                        )}
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* Payment Before Order */}
                        <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6 mb-6">
                            <div className="flex items-center gap-3 mb-6">
                                <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
                                    <span className="text-2xl">💰</span>
                                </div>
                                <div>
                                    <h3 className="text-lg font-bold text-gray-900">Payment Before Order</h3>
                                    <p className="text-sm text-gray-600">Require customers to pay before placing orders</p>
                                </div>
                            </div>

                            <div className="space-y-4">
                                <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                                    <div className="flex-1">
                                        <div className="font-semibold text-gray-900 mb-1">Enable Payment First</div>
                                        <div className="text-sm text-gray-600">
                                            Customers must pay before their order is sent to the kitchen
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => setPaymentBeforeOrder(!paymentBeforeOrder)}
                                        className={`relative inline-flex h-8 w-14 items-center rounded-full transition-colors ${
                                            paymentBeforeOrder ? 'bg-green-500' : 'bg-gray-300'
                                        }`}
                                    >
                                        <span
                                            className={`inline-block h-6 w-6 transform rounded-full bg-white transition-transform shadow-sm ${
                                                paymentBeforeOrder ? 'translate-x-7' : 'translate-x-1'
                                            }`}
                                        />
                                    </button>
                                </div>

                                <div className={`p-3 rounded-lg border ${
                                    paymentBeforeOrder
                                        ? 'bg-blue-50 border-blue-200'
                                        : 'bg-gray-50 border-gray-200'
                                }`}>
                                    <p className={`text-sm ${
                                        paymentBeforeOrder ? 'text-blue-800' : 'text-gray-600'
                                    }`}>
                                        {paymentBeforeOrder ? (
                                            <>
                                                <strong>✓ Payment First Enabled:</strong> Customers will be prompted to pay when they place an order. Orders are only sent to the kitchen after successful payment.
                                            </>
                                        ) : (
                                            <>
                                                <strong>Standard Flow:</strong> Customers order first and pay later at the end of their meal.
                                            </>
                                        )}
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* Menu Customization */}
                        <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6 mb-6">
                            <div className="flex items-center gap-3 mb-6">
                                <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
                                    <span className="text-2xl">🎨</span>
                                </div>
                                <div>
                                    <h3 className="text-lg font-bold text-gray-900">Menu Customization</h3>
                                    <p className="text-sm text-gray-600">Customize your menu's appearance and branding</p>
                                </div>
                            </div>

                            {subscriptionInfo && !subscriptionInfo.plan.limits.customization && (
                                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-4">
                                    <p className="text-sm text-yellow-800">
                                        <strong>⚠ Menu customization is not available in your current plan.</strong> Upgrade to Pro or Enterprise to customize your menu theme.
                                    </p>
                                </div>
                            )}

                            <div className={`space-y-4 ${subscriptionInfo && !subscriptionInfo.plan.limits.customization ? 'opacity-50 pointer-events-none' : ''}`}>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-semibold text-gray-700 mb-2">Primary Color</label>
                                        <div className="flex gap-2">
                                            <input
                                                type="color"
                                                value={themePrimary}
                                                onChange={(e) => setThemePrimary(e.target.value)}
                                                className="w-16 h-12 rounded-lg border border-gray-300 cursor-pointer"
                                            />
                                            <input
                                                type="text"
                                                value={themePrimary}
                                                onChange={(e) => setThemePrimary(e.target.value)}
                                                className="flex-1 px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all"
                                                placeholder="#FF6B35"
                                            />
                                        </div>
                                        <p className="text-xs text-gray-500 mt-1">Main brand color for buttons and accents</p>
                                    </div>

                                    <div>
                                        <label className="block text-sm font-semibold text-gray-700 mb-2">Accent Color</label>
                                        <div className="flex gap-2">
                                            <input
                                                type="color"
                                                value={themeAccent}
                                                onChange={(e) => setThemeAccent(e.target.value)}
                                                className="w-16 h-12 rounded-lg border border-gray-300 cursor-pointer"
                                            />
                                            <input
                                                type="text"
                                                value={themeAccent}
                                                onChange={(e) => setThemeAccent(e.target.value)}
                                                className="flex-1 px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all"
                                                placeholder="#F7931E"
                                            />
                                        </div>
                                        <p className="text-xs text-gray-500 mt-1">Secondary color for highlights</p>
                                    </div>
                                </div>

                                {/* Theme Preview */}
                                <div className="border-2 border-gray-200 rounded-lg p-4">
                                    <div className="text-sm font-semibold text-gray-700 mb-3">Preview</div>
                                    <div className="space-y-3">
                                        <div 
                                            className="px-4 py-2 rounded-lg text-white font-semibold text-center"
                                            style={{ backgroundColor: themePrimary }}
                                        >
                                            Primary Button
                                        </div>
                                        <div 
                                            className="px-4 py-2 rounded-lg text-white font-semibold text-center"
                                            style={{ backgroundColor: themeAccent }}
                                        >
                                            Accent Button
                                        </div>
                                        <div className="flex gap-2">
                                            <div 
                                                className="flex-1 h-20 rounded-lg"
                                                style={{ backgroundColor: themePrimary, opacity: 0.1 }}
                                            />
                                            <div 
                                                className="flex-1 h-20 rounded-lg"
                                                style={{ backgroundColor: themeAccent, opacity: 0.1 }}
                                            />
                                        </div>
                                    </div>
                                </div>

                                <button
                                    onClick={handleSaveTheme}
                                    disabled={savingTheme}
                                    className="w-full px-6 py-3 bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 disabled:from-gray-400 disabled:to-gray-400 text-white rounded-xl transition-all font-semibold shadow-lg"
                                >
                                    {savingTheme ? 'Saving Theme...' : 'Save Theme Colors'}
                                </button>
                            </div>
                        </div>

                        {/* Subscription Management */}
                        <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6 mb-6">
                            <div className="flex items-center gap-3 mb-6">
                                <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
                                    <span className="text-2xl">💎</span>
                                </div>
                                <div>
                                    <h3 className="text-lg font-bold text-gray-900">Subscription Plan</h3>
                                    <p className="text-sm text-gray-600">Manage your subscription and view usage limits</p>
                                </div>
                            </div>

                            {subscriptionInfo ? (
                                <div className="space-y-4">
                                    {/* Current Plan */}
                                    <div className="p-4 bg-gradient-to-r from-orange-50 to-orange-100 rounded-lg border border-orange-200">
                                        <div className="flex items-center justify-between mb-3">
                                            <div>
                                                <div className="text-lg font-bold text-gray-900">{subscriptionInfo.plan.name}</div>
                                                <div className="text-sm text-gray-600">
                                                    {subscriptionInfo.plan.price === 0 ? 'Free Forever' : `₹${subscriptionInfo.plan.price}/month`}
                                                </div>
                                            </div>
                                            {subscriptionInfo.plan.id !== 'free' && (
                                                <div className="px-3 py-1 bg-green-500 text-white text-xs font-semibold rounded-full">
                                                    Active
                                                </div>
                                            )}
                                        </div>
                                        
                                        {/* Usage Stats */}
                                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-4">
                                            <div className="bg-white rounded-lg p-3">
                                                <div className="text-xs text-gray-600 mb-1">Menu Items</div>
                                                <div className="text-lg font-bold text-gray-900">
                                                    {subscriptionInfo.usage.menuItems} / {subscriptionInfo.plan.limits.menuItems === -1 ? '∞' : subscriptionInfo.plan.limits.menuItems}
                                                </div>
                                                <div className="w-full bg-gray-200 rounded-full h-2 mt-2">
                                                    <div 
                                                        className={`h-2 rounded-full ${
                                                            subscriptionInfo.plan.limits.menuItems === -1 ? 'bg-green-500' :
                                                            (subscriptionInfo.usage.menuItems / subscriptionInfo.plan.limits.menuItems) >= 0.9 ? 'bg-red-500' :
                                                            (subscriptionInfo.usage.menuItems / subscriptionInfo.plan.limits.menuItems) >= 0.7 ? 'bg-yellow-500' :
                                                            'bg-green-500'
                                                        }`}
                                                        style={{ 
                                                            width: subscriptionInfo.plan.limits.menuItems === -1 ? '100%' : 
                                                            `${Math.min((subscriptionInfo.usage.menuItems / subscriptionInfo.plan.limits.menuItems) * 100, 100)}%` 
                                                        }}
                                                    />
                                                </div>
                                            </div>
                                            
                                            <div className="bg-white rounded-lg p-3">
                                                <div className="text-xs text-gray-600 mb-1">QR Codes</div>
                                                <div className="text-lg font-bold text-gray-900">
                                                    {subscriptionInfo.usage.qrCodes} / {subscriptionInfo.plan.limits.qrCodes === -1 ? '∞' : subscriptionInfo.plan.limits.qrCodes}
                                                </div>
                                                <div className="w-full bg-gray-200 rounded-full h-2 mt-2">
                                                    <div 
                                                        className={`h-2 rounded-full ${
                                                            subscriptionInfo.plan.limits.qrCodes === -1 ? 'bg-green-500' :
                                                            (subscriptionInfo.usage.qrCodes / subscriptionInfo.plan.limits.qrCodes) >= 0.9 ? 'bg-red-500' :
                                                            (subscriptionInfo.usage.qrCodes / subscriptionInfo.plan.limits.qrCodes) >= 0.7 ? 'bg-yellow-500' :
                                                            'bg-green-500'
                                                        }`}
                                                        style={{ 
                                                            width: subscriptionInfo.plan.limits.qrCodes === -1 ? '100%' : 
                                                            `${Math.min((subscriptionInfo.usage.qrCodes / subscriptionInfo.plan.limits.qrCodes) * 100, 100)}%` 
                                                        }}
                                                    />
                                                </div>
                                            </div>
                                            
                                            <div className="bg-white rounded-lg p-3">
                                                <div className="text-xs text-gray-600 mb-1">Employees</div>
                                                <div className="text-lg font-bold text-gray-900">
                                                    {subscriptionInfo.usage.employees} / {subscriptionInfo.plan.limits.employees === -1 ? '∞' : subscriptionInfo.plan.limits.employees}
                                                </div>
                                                <div className="w-full bg-gray-200 rounded-full h-2 mt-2">
                                                    <div 
                                                        className={`h-2 rounded-full ${
                                                            subscriptionInfo.plan.limits.employees === -1 ? 'bg-green-500' :
                                                            subscriptionInfo.plan.limits.employees === 0 ? 'bg-gray-300' :
                                                            (subscriptionInfo.usage.employees / subscriptionInfo.plan.limits.employees) >= 0.9 ? 'bg-red-500' :
                                                            (subscriptionInfo.usage.employees / subscriptionInfo.plan.limits.employees) >= 0.7 ? 'bg-yellow-500' :
                                                            'bg-green-500'
                                                        }`}
                                                        style={{ 
                                                            width: subscriptionInfo.plan.limits.employees === -1 ? '100%' : 
                                                            subscriptionInfo.plan.limits.employees === 0 ? '0%' :
                                                            `${Math.min((subscriptionInfo.usage.employees / subscriptionInfo.plan.limits.employees) * 100, 100)}%` 
                                                        }}
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Upgrade Options */}
                                    {subscriptionInfo.plan.id === 'free' && (
                                        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                                            <p className="text-sm text-blue-800 mb-3">
                                                <strong>Upgrade to unlock more features:</strong> More menu items, QR codes, billing, kitchen dashboard, and employee management.
                                            </p>
                                            <button
                                                onClick={() => setActiveTab('payments')}
                                                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold transition-colors"
                                            >
                                                View Plans & Upgrade
                                            </button>
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <div className="text-center py-8">
                                    <div className="w-12 h-12 border-4 border-orange-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                                    <p className="text-gray-600">Loading subscription info...</p>
                                </div>
                            )}
                        </div>

                        {/* Employee Management */}
                        <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6 mb-6">
                            <div className="flex items-center justify-between mb-6">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
                                        <span className="text-2xl">👥</span>
                                    </div>
                                    <div>
                                        <h3 className="text-lg font-bold text-gray-900">Employee Management</h3>
                                        <p className="text-sm text-gray-600">Add and manage staff members</p>
                                    </div>
                                </div>
                                <button
                                    onClick={() => setShowAddEmployeeModal(true)}
                                    disabled={subscriptionInfo && subscriptionInfo.plan.limits.employees !== -1 && subscriptionInfo.usage.employees >= subscriptionInfo.plan.limits.employees}
                                    className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 disabled:from-gray-400 disabled:to-gray-400 text-white rounded-lg transition-all font-semibold shadow-md text-sm"
                                >
                                    <Plus className="w-4 h-4" />
                                    Add Employee
                                </button>
                            </div>

                            {employees.length > 0 ? (
                                <div className="space-y-3">
                                    {employees.map((member) => (
                                        <div key={member.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg border border-gray-200">
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 bg-orange-100 rounded-full flex items-center justify-center">
                                                    <span className="text-lg font-semibold text-orange-600">
                                                        {member.user.name.charAt(0).toUpperCase()}
                                                    </span>
                                                </div>
                                                <div>
                                                    <div className="font-semibold text-gray-900">{member.user.name}</div>
                                                    <div className="text-sm text-gray-600">{member.user.email}</div>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-3">
                                                <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                                                    member.role === 'OWNER' ? 'bg-purple-100 text-purple-700' :
                                                    member.role === 'MANAGER' ? 'bg-blue-100 text-blue-700' :
                                                    member.role === 'KITCHEN' ? 'bg-green-100 text-green-700' :
                                                    'bg-gray-100 text-gray-700'
                                                }`}>
                                                    {member.role}
                                                </span>
                                                {member.role !== 'OWNER' && (
                                                    <button
                                                        onClick={() => handleRemoveEmployee(member.id)}
                                                        className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="text-center py-8 text-gray-500">
                                    <p>No employees added yet</p>
                                </div>
                            )}

                            {subscriptionInfo && subscriptionInfo.plan.limits.employees === 0 && (
                                <div className="mt-4 bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                                    <p className="text-sm text-yellow-800">
                                        <strong>⚠ Employee management is not available in the Free plan.</strong> Upgrade to add staff members.
                                    </p>
                                </div>
                            )}
                        </div>

                        {/* Save Settings Button */}
                        <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6 mb-6">
                            <div className="flex justify-end">
                                <button
                                    onClick={handleUpdateRestaurantSettings}
                                    disabled={savingSettings}
                                    className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 disabled:from-gray-400 disabled:to-gray-400 text-white rounded-xl transition-all font-semibold shadow-lg"
                                >
                                    <Save className="w-4 h-4" />
                                    {savingSettings ? 'Saving...' : 'Save Restaurant Settings'}
                                </button>
                            </div>
                        </div>

                        {/* Logo Upload Section */}
                        <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6 mb-6">
                            <div className="flex items-center gap-3 mb-6">
                                <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
                                    <span className="text-2xl">🖼️</span>
                                </div>
                                <div>
                                    <h3 className="text-lg font-bold text-gray-900">Restaurant Logo</h3>
                                    <p className="text-sm text-gray-600">Upload your restaurant logo (max 5MB)</p>
                                </div>
                            </div>

                            <div className="flex flex-col md:flex-row gap-6 items-start">
                                {/* Logo Preview */}
                                <div className="flex-shrink-0">
                                    <div className="w-40 h-40 border-2 border-dashed border-gray-300 rounded-xl flex items-center justify-center bg-gray-50 overflow-hidden">
                                        {logoPreview || restaurant?.logoUrl ? (
                                            <img
                                                src={logoPreview || `http://localhost:5001${restaurant?.logoUrl}`}
                                                alt="Restaurant Logo"
                                                className="w-full h-full object-cover"
                                            />
                                        ) : (
                                            <div className="text-center p-4">
                                                <span className="text-4xl text-gray-400">🍽️</span>
                                                <p className="text-xs text-gray-500 mt-2">No logo uploaded</p>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Upload Controls */}
                                <div className="flex-1 space-y-4">
                                    <input
                                        ref={fileInputRef}
                                        type="file"
                                        accept="image/*"
                                        onChange={handleLogoUpload}
                                        className="hidden"
                                    />

                                    <div className="flex gap-3">
                                        <button
                                            onClick={() => fileInputRef.current?.click()}
                                            disabled={uploadingLogo}
                                            className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 disabled:from-gray-400 disabled:to-gray-400 text-white rounded-xl transition-all font-semibold shadow-lg"
                                        >
                                            {uploadingLogo ? (
                                                <>
                                                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                                    Uploading...
                                                </>
                                            ) : (
                                                <>
                                                    <Plus className="w-4 h-4" />
                                                    {logoPreview || restaurant?.logoUrl ? 'Change Logo' : 'Upload Logo'}
                                                </>
                                            )}
                                        </button>

                                        {(logoPreview || restaurant?.logoUrl) && (
                                            <button
                                                onClick={handleDeleteLogo}
                                                className="flex items-center gap-2 px-6 py-3 bg-red-500 hover:bg-red-600 text-white rounded-xl transition-all font-semibold shadow-lg"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                                Delete Logo
                                            </button>
                                        )}
                                    </div>

                                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                                        <p className="text-sm text-blue-800">
                                            <strong>Tips:</strong> Use a square image (1:1 ratio) for best results. Supported formats: JPG, PNG, GIF, WebP
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* API Key Management */}
                        <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6 mb-6">
                            <div className="flex items-center gap-3 mb-6">
                                <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
                                    <Key className="w-5 h-5 text-orange-600" />
                                </div>
                                <div>
                                    <h3 className="text-lg font-bold text-gray-900">Payment Gateway API Keys</h3>
                                    <p className="text-sm text-gray-600">Configure your payment provider credentials</p>
                                </div>
                            </div>

                            <div className="space-y-6">
                                {/* Razorpay Keys */}
                                <div className="border border-gray-200 rounded-lg p-4">
                                    <h4 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                                        <span className="text-blue-600">💳</span>
                                        Razorpay (India)
                                    </h4>
                                    <div className="space-y-4">
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                                Key ID
                                            </label>
                                            <input
                                                type="text"
                                                value={apiKeys.razorpayKeyId}
                                                onChange={(e) => setApiKeys({ ...apiKeys, razorpayKeyId: e.target.value })}
                                                placeholder="rzp_live_xxxxxxxxxxxxx"
                                                className="w-full px-4 py-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                                Key Secret
                                            </label>
                                            <input
                                                type="password"
                                                value={apiKeys.razorpayKeySecret}
                                                onChange={(e) => setApiKeys({ ...apiKeys, razorpayKeySecret: e.target.value })}
                                                placeholder="Enter your Razorpay secret key"
                                                className="w-full px-4 py-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                                            />
                                            <p className="text-xs text-gray-500 mt-1">
                                                🔒 Your secret key is encrypted and stored securely
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                {/* Stripe Keys */}
                                <div className="border border-gray-200 rounded-lg p-4">
                                    <h4 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                                        <span className="text-purple-600">💳</span>
                                        Stripe (International)
                                    </h4>
                                    <div className="space-y-4">
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                                Publishable Key
                                            </label>
                                            <input
                                                type="text"
                                                value={apiKeys.stripePublishableKey}
                                                onChange={(e) => setApiKeys({ ...apiKeys, stripePublishableKey: e.target.value })}
                                                placeholder="pk_live_xxxxxxxxxxxxx"
                                                className="w-full px-4 py-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                                Secret Key
                                            </label>
                                            <input
                                                type="password"
                                                value={apiKeys.stripeSecretKey}
                                                onChange={(e) => setApiKeys({ ...apiKeys, stripeSecretKey: e.target.value })}
                                                placeholder="Enter your Stripe secret key"
                                                className="w-full px-4 py-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                                            />
                                            <p className="text-xs text-gray-500 mt-1">
                                                🔒 Your secret key is encrypted and stored securely
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                {/* Save Button */}
                                <div className="flex justify-end pt-4 border-t border-gray-200">
                                    <button
                                        onClick={handleSaveApiKeys}
                                        disabled={savingKeys}
                                        className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 disabled:from-gray-400 disabled:to-gray-400 text-white rounded-xl transition-all font-semibold shadow-lg"
                                    >
                                        <Save className="w-4 h-4" />
                                        {savingKeys ? 'Saving...' : 'Save API Keys'}
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Info Box */}
                        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                            <h4 className="font-semibold text-blue-900 mb-2">ℹ️ How to get API keys</h4>
                            <ul className="text-sm text-blue-800 space-y-1">
                                <li>• <strong>Razorpay:</strong> Sign up at <a href="https://razorpay.com" target="_blank" className="underline">razorpay.com</a> and get keys from Dashboard → Settings → API Keys</li>
                                <li>• <strong>Stripe:</strong> Sign up at <a href="https://stripe.com" target="_blank" className="underline">stripe.com</a> and get keys from Dashboard → Developers → API Keys</li>
                            </ul>
                        </div>
                    </div>
                )}
            </div>

            {/* Add/Edit Item Modal */}
            {showItemModal && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
                        <div className="p-6">
                            <div className="flex justify-between items-center mb-6">
                                <h3 className="text-2xl font-bold text-gray-900">
                                    {editingItem ? 'Edit Menu Item' : 'Add Menu Item'}
                                </h3>
                                <button
                                    onClick={() => {
                                        setShowItemModal(false);
                                        setEditingItem(null);
                                    }}
                                    className="text-gray-400 hover:text-gray-600 transition-colors"
                                >
                                    <X className="w-6 h-6" />
                                </button>
                            </div>

                            <div className="space-y-4">
                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 mb-2">Name *</label>
                                    <input
                                        type="text"
                                        value={itemForm.name}
                                        onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })}
                                        className="w-full px-4 py-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all"
                                        required
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 mb-2">Description</label>
                                    <textarea
                                        value={itemForm.description}
                                        onChange={(e) => setItemForm({ ...itemForm, description: e.target.value })}
                                        className="w-full px-4 py-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all"
                                        rows={3}
                                    />
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-semibold text-gray-700 mb-2">Price *</label>
                                        <input
                                            type="number"
                                            step="0.01"
                                            value={itemForm.price}
                                            onChange={(e) => setItemForm({ ...itemForm, price: e.target.value })}
                                            className="w-full px-4 py-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all"
                                            required
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-sm font-semibold text-gray-700 mb-2">Category *</label>
                                        <select
                                            value={itemForm.categoryId}
                                            onChange={(e) => setItemForm({ ...itemForm, categoryId: e.target.value })}
                                            className="w-full px-4 py-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all"
                                            required
                                        >
                                            {restaurant.categories.map((cat) => (
                                                <option key={cat.id} value={cat.id}>
                                                    {cat.name}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-semibold text-gray-700 mb-2">Emoji</label>
                                        <input
                                            type="text"
                                            value={itemForm.emoji}
                                            onChange={(e) => setItemForm({ ...itemForm, emoji: e.target.value })}
                                            className="w-full px-4 py-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all"
                                            placeholder="🍕"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-sm font-semibold text-gray-700 mb-2">Image URL</label>
                                        <input
                                            type="text"
                                            value={itemForm.imageUrl}
                                            onChange={(e) => setItemForm({ ...itemForm, imageUrl: e.target.value })}
                                            className="w-full px-4 py-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all"
                                            placeholder="https://..."
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 mb-3">Dietary Info</label>
                                    <div className="space-y-3">
                                        <label className="flex items-center">
                                            <input
                                                type="checkbox"
                                                checked={itemForm.isVegetarian}
                                                onChange={(e) => setItemForm({ ...itemForm, isVegetarian: e.target.checked })}
                                                className="w-4 h-4 text-orange-500 border-gray-300 rounded focus:ring-orange-500"
                                            />
                                            <span className="ml-3 text-sm font-medium text-gray-700">Vegetarian</span>
                                        </label>
                                        <label className="flex items-center">
                                            <input
                                                type="checkbox"
                                                checked={itemForm.isVegan}
                                                onChange={(e) => setItemForm({ ...itemForm, isVegan: e.target.checked })}
                                                className="w-4 h-4 text-orange-500 border-gray-300 rounded focus:ring-orange-500"
                                            />
                                            <span className="ml-3 text-sm font-medium text-gray-700">Vegan</span>
                                        </label>
                                        <label className="flex items-center">
                                            <input
                                                type="checkbox"
                                                checked={itemForm.isGlutenFree}
                                                onChange={(e) => setItemForm({ ...itemForm, isGlutenFree: e.target.checked })}
                                                className="w-4 h-4 text-orange-500 border-gray-300 rounded focus:ring-orange-500"
                                            />
                                            <span className="ml-3 text-sm font-medium text-gray-700">Gluten Free</span>
                                        </label>
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                                        Spice Level (0-3)
                                    </label>
                                    <input
                                        type="number"
                                        min="0"
                                        max="3"
                                        value={itemForm.spiceLevel}
                                        onChange={(e) => setItemForm({ ...itemForm, spiceLevel: parseInt(e.target.value) })}
                                        className="w-full px-4 py-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all"
                                    />
                                </div>
                            </div>

                            {/* Alternative Item Selector */}
                            <div className="mt-4 p-4 bg-orange-50 border border-orange-200 rounded-lg">
                                <label className="block text-sm font-semibold text-orange-700 mb-2">
                                    💡 Alternative Item (shown when unavailable)
                                </label>
                                <select
                                    value={itemForm.alternativeItemId}
                                    onChange={(e) => setItemForm({ ...itemForm, alternativeItemId: e.target.value })}
                                    className="w-full px-4 py-3 border border-orange-200 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all bg-white"
                                >
                                    <option value="">No alternative</option>
                                    {(restaurant?.menuItems || [])
                                        .filter((mi: MenuItem) => mi.id !== editingItem?.id)
                                        .map((mi: MenuItem) => (
                                            <option key={mi.id} value={mi.id}>
                                                {mi.emoji || '🍽️'} {mi.name} - ₹{mi.price}
                                            </option>
                                        ))
                                    }
                                </select>
                                <p className="text-xs text-orange-600 mt-2">
                                    When this item is marked unavailable, customers will see the alternative suggestion.
                                </p>
                            </div>

                            <div className="flex justify-end gap-3 mt-6 pt-6 border-t border-gray-200">
                                <button
                                    onClick={() => {
                                        setShowItemModal(false);
                                        setEditingItem(null);
                                    }}
                                    className="px-6 py-2.5 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors font-medium"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleSaveItem}
                                    className="flex items-center gap-2 px-6 py-2.5 bg-orange-500 hover:bg-orange-600 text-white rounded-lg transition-colors font-medium shadow-sm"
                                >
                                    <Save className="w-4 h-4" />
                                    Save Item
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Add/Edit Category Modal */}
            {showCategoryModal && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl">
                        <div className="p-6">
                            <div className="flex justify-between items-center mb-6">
                                <h3 className="text-2xl font-bold text-gray-900">
                                    {editingCategory ? 'Edit Category' : 'Add Category'}
                                </h3>
                                <button
                                    onClick={() => {
                                        setShowCategoryModal(false);
                                        setEditingCategory(null);
                                    }}
                                    className="text-gray-400 hover:text-gray-600 transition-colors"
                                >
                                    <X className="w-6 h-6" />
                                </button>
                            </div>

                            <div className="space-y-4">
                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 mb-2">Name *</label>
                                    <input
                                        type="text"
                                        value={categoryForm.name}
                                        onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value })}
                                        className="w-full px-4 py-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all"
                                        required
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 mb-2">Sort Order</label>
                                    <input
                                        type="number"
                                        value={categoryForm.sortOrder}
                                        onChange={(e) => setCategoryForm({ ...categoryForm, sortOrder: parseInt(e.target.value) })}
                                        className="w-full px-4 py-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all"
                                    />
                                </div>
                            </div>

                            <div className="flex justify-end gap-3 mt-6 pt-6 border-t border-gray-200">
                                <button
                                    onClick={() => {
                                        setShowCategoryModal(false);
                                        setEditingCategory(null);
                                    }}
                                    className="px-6 py-2.5 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors font-medium"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleSaveCategory}
                                    className="flex items-center gap-2 px-6 py-2.5 bg-orange-500 hover:bg-orange-600 text-white rounded-lg transition-colors font-medium shadow-sm"
                                >
                                    <Save className="w-4 h-4" />
                                    Save Category
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Add Order Modal */}
            {showAddOrderModal && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden">
                        <div className="p-6 border-b bg-gradient-to-r from-orange-50 to-white">
                            <div className="flex justify-between items-center">
                                <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                                    <ShoppingCart className="text-orange-500" size={24} />
                                    Add Order for Table
                                </h2>
                                <button
                                    onClick={() => {
                                        setShowAddOrderModal(false);
                                        setSelectedTable('');
                                        setOrderItems(new Map());
                                        setAddOrderSearchTerm('');
                                    }}
                                    className="p-2 hover:bg-gray-100 rounded-full transition-colors"
                                >
                                    <X size={20} />
                                </button>
                            </div>
                        </div>

                        <div className="p-6 overflow-y-auto max-h-[calc(90vh-180px)]">
                            {/* Table Selector */}
                            <div className="mb-6">
                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                    Select Table
                                </label>
                                <select
                                    value={selectedTable}
                                    onChange={(e) => setSelectedTable(e.target.value)}
                                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
                                >
                                    <option value="">Choose a table...</option>
                                    {tables.map((table) => (
                                        <option key={table.id} value={table.number}>
                                            Table {table.number}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Item Search */}
                            <div className="mb-4">
                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                    Add Items
                                </label>
                                <input
                                    type="text"
                                    placeholder="Search menu items..."
                                    value={addOrderSearchTerm}
                                    onChange={(e) => setAddOrderSearchTerm(e.target.value)}
                                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
                                />
                            </div>

                            {/* Menu Items Grid */}
                            <div className="grid grid-cols-2 gap-3 mb-6 max-h-48 overflow-y-auto bg-gray-50 p-3 rounded-xl">
                                {restaurant?.menuItems
                                    ?.filter((item: MenuItem) =>
                                        item.isAvailable &&
                                        item.name.toLowerCase().includes(addOrderSearchTerm.toLowerCase())
                                    )
                                    .map((item: MenuItem) => (
                                        <button
                                            key={item.id}
                                            onClick={() => handleAddOrderItem(item)}
                                            className="flex items-center gap-2 p-2 bg-white rounded-lg border hover:border-orange-300 hover:bg-orange-50 transition-colors text-left"
                                        >
                                            <span className="text-xl">{item.emoji || '🍽️'}</span>
                                            <div className="flex-1 min-w-0">
                                                <p className="text-sm font-medium text-gray-800 truncate">{item.name}</p>
                                                <p className="text-xs text-gray-500">₹{item.price}</p>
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
                                                    <button
                                                        onClick={() => handleUpdateOrderItemQuantity(item.id, -1)}
                                                        className="w-7 h-7 bg-gray-200 rounded-full flex items-center justify-center hover:bg-gray-300"
                                                    >
                                                        <Minus size={14} />
                                                    </button>
                                                    <span className="font-semibold w-6 text-center">{item.quantity}</span>
                                                    <button
                                                        onClick={() => handleUpdateOrderItemQuantity(item.id, 1)}
                                                        className="w-7 h-7 bg-orange-100 text-orange-600 rounded-full flex items-center justify-center hover:bg-orange-200"
                                                    >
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
                                onClick={handleCreateAdminOrder}
                                disabled={!selectedTable || orderItems.size === 0 || creatingOrder}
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
                                    <Edit2 className="text-blue-500" size={24} />
                                    Edit Order - Table {editingOrder.tableNumberSnapshot}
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
                                    value={addOrderSearchTerm}
                                    onChange={(e) => setAddOrderSearchTerm(e.target.value)}
                                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 mb-3"
                                />
                                <div className="grid grid-cols-2 gap-3 max-h-48 overflow-y-auto bg-gray-50 p-3 rounded-xl">
                                    {restaurant?.menuItems
                                        .filter(item => item.isAvailable && item.name.toLowerCase().includes(addOrderSearchTerm.toLowerCase()))
                                        .map(item => (
                                            <button
                                                key={item.id}
                                                onClick={() => handleAddItemToEditOrder(item)}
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
                                    <Edit2 size={18} />
                                )}
                                Update Order
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Add Employee Modal */}
            {showAddEmployeeModal && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl">
                        <div className="p-6">
                            <div className="flex justify-between items-center mb-6">
                                <h3 className="text-2xl font-bold text-gray-900">Add Employee</h3>
                                <button
                                    onClick={() => {
                                        setShowAddEmployeeModal(false);
                                        setEmployeeForm({ name: '', email: '', role: 'STAFF' });
                                    }}
                                    className="text-gray-400 hover:text-gray-600 transition-colors"
                                >
                                    <X className="w-6 h-6" />
                                </button>
                            </div>

                            <div className="space-y-4">
                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 mb-2">Name *</label>
                                    <input
                                        type="text"
                                        value={employeeForm.name}
                                        onChange={(e) => setEmployeeForm({ ...employeeForm, name: e.target.value })}
                                        className="w-full px-4 py-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all"
                                        placeholder="John Doe"
                                        required
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 mb-2">Email *</label>
                                    <input
                                        type="email"
                                        value={employeeForm.email}
                                        onChange={(e) => setEmployeeForm({ ...employeeForm, email: e.target.value })}
                                        className="w-full px-4 py-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all"
                                        placeholder="john@example.com"
                                        required
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 mb-2">Role *</label>
                                    <select
                                        value={employeeForm.role}
                                        onChange={(e) => setEmployeeForm({ ...employeeForm, role: e.target.value })}
                                        className="w-full px-4 py-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all"
                                    >
                                        <option value="STAFF">Staff</option>
                                        <option value="KITCHEN">Kitchen</option>
                                        <option value="MANAGER">Manager</option>
                                    </select>
                                </div>

                                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                                    <p className="text-sm text-blue-800">
                                        A temporary password will be generated and the employee can change it after first login.
                                    </p>
                                </div>
                            </div>

                            <div className="flex gap-3 mt-6">
                                <button
                                    onClick={() => {
                                        setShowAddEmployeeModal(false);
                                        setEmployeeForm({ name: '', email: '', role: 'STAFF' });
                                    }}
                                    className="flex-1 px-6 py-3 border border-gray-300 text-gray-700 rounded-xl hover:bg-gray-50 transition-all font-semibold"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleAddEmployee}
                                    disabled={addingEmployee}
                                    className="flex-1 px-6 py-3 bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 disabled:from-gray-400 disabled:to-gray-400 text-white rounded-xl transition-all font-semibold shadow-lg"
                                >
                                    {addingEmployee ? 'Adding...' : 'Add Employee'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {activeTab === 'waiter-calls' && restaurant && (
                <WaiterNotificationPanel restaurantId={restaurant.id} />
            )}
        </div>
    );
};

export default AdminPage;
