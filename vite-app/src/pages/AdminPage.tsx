import { useEffect, useState, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { Plus, Edit2, Trash2, Save, X, Download, QrCode } from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';
import { QRCodeSVG } from 'qrcode.react';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';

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
    categories: Category[];
    menuItems: MenuItem[];
}

const AdminPage = () => {
    const { restaurantSlug } = useParams<{ restaurantSlug: string }>();
    const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState<'menu' | 'categories' | 'qrcodes' | 'analytics' | 'settings'>('menu');
    const [showItemModal, setShowItemModal] = useState(false);
    const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
    const [showCategoryModal, setShowCategoryModal] = useState(false);
    const [editingCategory, setEditingCategory] = useState<Category | null>(null);
    const [searchTerm, setSearchTerm] = useState('');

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
        spiceLevel: 0
    });

    const [categoryForm, setCategoryForm] = useState({
        name: '',
        sortOrder: 0
    });

    useEffect(() => {
        fetchRestaurant();
    }, [restaurantSlug]);

    const fetchRestaurant = async () => {
        try {
            const res = await fetch(`http://localhost:5001/api/restaurants/${restaurantSlug}`);
            const data = await res.json();
            setRestaurant(data);
            setLoading(false);
        } catch (error) {
            console.error('Error fetching restaurant:', error);
            toast.error('Failed to load restaurant data');
            setLoading(false);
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
    }, [activeTab, analyticsDate, restaurantSlug]);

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
            spiceLevel: item.spiceLevel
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
            spiceLevel: 0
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
        <div className="min-h-screen bg-gray-50">
            <Toaster position="top-right" />

            {/* Header */}
            <div className="bg-white shadow-sm border-b">
                <div className="max-w-7xl mx-auto px-4 py-4">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <span className="text-4xl">{restaurant.emoji || '🍽️'}</span>
                            <div>
                                <h1 className="text-2xl font-bold text-gray-900">{restaurant.name}</h1>
                                <p className="text-sm text-gray-500">Admin Dashboard</p>
                            </div>
                        </div>
                        <div className="flex gap-2">
                            <a
                                href={`/menu/${restaurant.slug}?table=1`}
                                target="_blank"
                                className="px-4 py-2 text-sm bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
                            >
                                View Menu
                            </a>
                            <a
                                href={`/kitchen/${restaurant.slug}`}
                                target="_blank"
                                className="px-4 py-2 text-sm bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
                            >
                                Kitchen View
                            </a>
                        </div>
                    </div>
                </div>
            </div>

            {/* Tabs */}
            <div className="bg-white border-b">
                <div className="max-w-7xl mx-auto px-4">
                    <div className="flex gap-8">
                        <button
                            onClick={() => setActiveTab('menu')}
                            className={`py-4 px-2 border-b-2 font-medium text-sm transition-colors ${activeTab === 'menu'
                                ? 'border-blue-500 text-blue-600'
                                : 'border-transparent text-gray-500 hover:text-gray-700'
                                }`}
                        >
                            Menu Items
                        </button>
                        <button
                            onClick={() => setActiveTab('categories')}
                            className={`py-4 px-2 border-b-2 font-medium text-sm transition-colors ${activeTab === 'categories'
                                ? 'border-blue-500 text-blue-600'
                                : 'border-transparent text-gray-500 hover:text-gray-700'
                                }`}
                        >
                            Categories
                        </button>
                        <button
                            onClick={() => setActiveTab('qrcodes')}
                            className={`py-4 px-2 border-b-2 font-medium text-sm transition-colors ${activeTab === 'qrcodes'
                                ? 'border-blue-500 text-blue-600'
                                : 'border-transparent text-gray-500 hover:text-gray-700'
                                }`}
                        >
                            QR Codes
                        </button>
                        <button
                            onClick={() => setActiveTab('analytics')}
                            className={`py-4 px-2 border-b-2 font-medium text-sm transition-colors ${activeTab === 'analytics'
                                ? 'border-blue-500 text-blue-600'
                                : 'border-transparent text-gray-500 hover:text-gray-700'
                                }`}
                        >
                            Analytics
                        </button>
                        <button
                            onClick={() => setActiveTab('settings')}
                            className={`py-4 px-2 border-b-2 font-medium text-sm transition-colors ${activeTab === 'settings'
                                ? 'border-blue-500 text-blue-600'
                                : 'border-transparent text-gray-500 hover:text-gray-700'
                                }`}
                        >
                            Settings
                        </button>
                    </div>
                </div>
            </div>

            {/* Content */}
            <div className="max-w-7xl mx-auto px-4 py-6">
                {activeTab === 'menu' && (
                    <div>
                        {/* Menu Items Header */}
                        <div className="flex justify-between items-center mb-6">
                            <div>
                                <h2 className="text-xl font-bold text-gray-900">Menu Items</h2>
                                <p className="text-sm text-gray-500">{restaurant.menuItems?.length || 0} items total</p>
                            </div>
                            <button
                                onClick={() => {
                                    resetItemForm();
                                    setEditingItem(null);
                                    setShowItemModal(true);
                                }}
                                className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
                            >
                                <Plus className="w-4 h-4" />
                                Add Item
                            </button>
                        </div>

                        {/* Search */}
                        <div className="mb-4">
                            <input
                                type="text"
                                placeholder="Search menu items..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            />
                        </div>

                        {/* Menu Items Table */}
                        <div className="bg-white rounded-lg shadow overflow-hidden">
                            <table className="min-w-full divide-y divide-gray-200">
                                <thead className="bg-gray-50">
                                    <tr>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                            Item
                                        </th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                            Category
                                        </th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                            Price
                                        </th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                            Available
                                        </th>
                                        <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                                            Actions
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="bg-white divide-y divide-gray-200">
                                    {filteredItems.map((item) => (
                                        <tr key={item.id} className="hover:bg-gray-50">
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <div className="flex items-center">
                                                    <span className="text-2xl mr-3">{item.emoji || '🍽️'}</span>
                                                    <div>
                                                        <div className="text-sm font-medium text-gray-900">{item.name}</div>
                                                        <div className="text-sm text-gray-500">{item.description}</div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <span className="px-2 py-1 text-xs font-medium bg-gray-100 text-gray-800 rounded">
                                                    {item.category?.name || 'No Category'}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                                ${item.price.toFixed(2)}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <button
                                                    onClick={() => handleToggleAvailability(item.id, item.isAvailable)}
                                                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${item.isAvailable ? 'bg-green-600' : 'bg-gray-300'
                                                        }`}
                                                >
                                                    <span
                                                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${item.isAvailable ? 'translate-x-6' : 'translate-x-1'
                                                            }`}
                                                    />
                                                </button>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                                                <button
                                                    onClick={() => openEditItem(item)}
                                                    className="text-blue-600 hover:text-blue-900 mr-4"
                                                >
                                                    <Edit2 className="w-4 h-4" />
                                                </button>
                                                <button
                                                    onClick={() => handleDeleteItem(item.id)}
                                                    className="text-red-600 hover:text-red-900"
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
                            <h2 className="text-xl font-bold text-gray-900">Categories</h2>
                            <button
                                onClick={() => {
                                    resetCategoryForm();
                                    setEditingCategory(null);
                                    setShowCategoryModal(true);
                                }}
                                className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
                            >
                                <Plus className="w-4 h-4" />
                                Add Category
                            </button>
                        </div>

                        <div className="bg-white rounded-lg shadow overflow-hidden">
                            <table className="min-w-full divide-y divide-gray-200">
                                <thead className="bg-gray-50">
                                    <tr>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                            Name
                                        </th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                            Sort Order
                                        </th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                            Items
                                        </th>
                                        <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                                            Actions
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="bg-white divide-y divide-gray-200">
                                    {restaurant.categories.map((category) => (
                                        <tr key={category.id} className="hover:bg-gray-50">
                                            <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                                                {category.name}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                                {category.sortOrder}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                                {(restaurant.menuItems || []).filter(item => item.categoryId === category.id).length} items
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                                                <button
                                                    onClick={() => openEditCategory(category)}
                                                    className="text-blue-600 hover:text-blue-900 mr-4"
                                                >
                                                    <Edit2 className="w-4 h-4" />
                                                </button>
                                                <button
                                                    onClick={() => handleDeleteCategory(category.id)}
                                                    className="text-red-600 hover:text-red-900"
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
                                <h2 className="text-xl font-bold text-gray-900">QR Codes</h2>
                                <p className="text-sm text-gray-500">{tables.length} tables</p>
                            </div>
                            {tables.length > 0 && (
                                <div className="flex gap-3">
                                    <button
                                        onClick={handleAddTable}
                                        className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors"
                                    >
                                        <Plus className="w-4 h-4" />
                                        Add Table
                                    </button>
                                    <button
                                        onClick={downloadAllQRCodes}
                                        className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
                                    >
                                        <Download className="w-4 h-4" />
                                        Download All
                                    </button>
                                </div>
                            )}
                        </div>

                        {showTableSetup && (
                            <div className="bg-white rounded-lg shadow p-8 max-w-md mx-auto">
                                <div className="text-center mb-6">
                                    <QrCode className="w-16 h-16 mx-auto mb-4 text-blue-600" />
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
                                        className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-center text-lg"
                                    />
                                    <button
                                        onClick={handleCreateTables}
                                        disabled={creatingTables}
                                        className="w-full px-6 py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white rounded-lg transition-colors font-medium"
                                    >
                                        {creatingTables ? 'Creating...' : 'Create Tables & QR Codes'}
                                    </button>
                                </div>
                            </div>
                        )}

                        {!showTableSetup && tables.length > 0 && (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                                {tables.map((table) => (
                                    <div key={table.id} className="bg-white rounded-lg shadow-lg p-6 hover:shadow-xl transition-shadow">
                                        <div className="text-center mb-4">
                                            <h3 className="text-lg font-bold text-gray-900 mb-1">Table {table.number}</h3>
                                            <p className="text-sm text-gray-500">Capacity: {table.capacity}</p>
                                        </div>
                                        <div
                                            ref={(el) => (qrRefs.current[table.number] = el)}
                                            className="bg-white p-4 rounded-lg border-2 border-gray-200 mb-4"
                                        >
                                            <QRCodeSVG
                                                value={table.qrCode}
                                                size={200}
                                                level="H"
                                                includeMargin={true}
                                                className="w-full h-auto"
                                            />
                                        </div>
                                        <div className="text-xs text-gray-500 mb-4 break-all">
                                            {table.qrCode}
                                        </div>
                                        <button
                                            onClick={() => downloadQRCode(table.number)}
                                            className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors"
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

                {activeTab === 'analytics' && (
                    <div>
                        {/* Analytics Header with Date Picker */}
                        <div className="flex justify-between items-center mb-6">
                            <div>
                                <h2 className="text-xl font-bold text-gray-900">Analytics Dashboard</h2>
                                <p className="text-sm text-gray-500">View your restaurant performance metrics</p>
                            </div>
                            <div>
                                <input
                                    type="date"
                                    value={analyticsDate}
                                    onChange={(e) => setAnalyticsDate(e.target.value)}
                                    max={new Date().toISOString().split('T')[0]}
                                    className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </div>
                        </div>

                        {loadingAnalytics ? (
                            <div className="flex justify-center items-center py-12">
                                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
                            </div>
                        ) : analytics ? (
                            <div className="space-y-6">
                                {/* Metric Cards */}
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                                    {/* Total Revenue */}
                                    <div className="bg-gradient-to-br from-green-50 to-green-100 rounded-lg p-6 border border-green-200">
                                        <div className="flex items-center justify-between mb-2">
                                            <h3 className="text-sm font-medium text-green-900">Total Revenue</h3>
                                            <span className="text-2xl">💰</span>
                                        </div>
                                        <p className="text-3xl font-bold text-green-700">
                                            ${analytics.revenue.total.toFixed(2)}
                                        </p>
                                        <p className="text-xs text-green-600 mt-1">
                                            {analytics.revenue.sessionsCount} closed sessions
                                        </p>
                                    </div>

                                    {/* Avg Bill per Session */}
                                    <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-lg p-6 border border-blue-200">
                                        <div className="flex items-center justify-between mb-2">
                                            <h3 className="text-sm font-medium text-blue-900">Avg Bill/Session</h3>
                                            <span className="text-2xl">📊</span>
                                        </div>
                                        <p className="text-3xl font-bold text-blue-700">
                                            ${analytics.revenue.avgBillPerSession.toFixed(2)}
                                        </p>
                                        <p className="text-xs text-blue-600 mt-1">
                                            Per table session
                                        </p>
                                    </div>

                                    {/* Total Orders */}
                                    <div className="bg-gradient-to-br from-purple-50 to-purple-100 rounded-lg p-6 border border-purple-200">
                                        <div className="flex items-center justify-between mb-2">
                                            <h3 className="text-sm font-medium text-purple-900">Total Orders</h3>
                                            <span className="text-2xl">📦</span>
                                        </div>
                                        <p className="text-3xl font-bold text-purple-700">
                                            {analytics.orders.total}
                                        </p>
                                        <p className="text-xs text-purple-600 mt-1">
                                            Orders placed
                                        </p>
                                    </div>

                                    {/* Active Sessions */}
                                    <div className="bg-gradient-to-br from-orange-50 to-orange-100 rounded-lg p-6 border border-orange-200">
                                        <div className="flex items-center justify-between mb-2">
                                            <h3 className="text-sm font-medium text-orange-900">Active Sessions</h3>
                                            <span className="text-2xl">🍽️</span>
                                        </div>
                                        <p className="text-3xl font-bold text-orange-700">
                                            {analytics.sessions.active}
                                        </p>
                                        <p className="text-xs text-orange-600 mt-1">
                                            Currently dining
                                        </p>
                                    </div>
                                </div>

                                {/* Session & Order Details */}
                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                                    {/* Session Statistics */}
                                    <div className="bg-white rounded-lg shadow p-6">
                                        <h3 className="text-lg font-bold text-gray-900 mb-4">Session Statistics</h3>
                                        <div className="space-y-3">
                                            <div className="flex justify-between items-center py-2 border-b">
                                                <span className="text-gray-600">Total Sessions</span>
                                                <span className="font-semibold text-gray-900">{analytics.sessions.total}</span>
                                            </div>
                                            <div className="flex justify-between items-center py-2 border-b">
                                                <span className="text-gray-600">Closed Sessions</span>
                                                <span className="font-semibold text-gray-900">{analytics.sessions.closed}</span>
                                            </div>
                                            <div className="flex justify-between items-center py-2 border-b">
                                                <span className="text-gray-600">Active Sessions</span>
                                                <span className="font-semibold text-green-600">{analytics.sessions.active}</span>
                                            </div>
                                            <div className="flex justify-between items-center py-2">
                                                <span className="text-gray-600">Avg Duration</span>
                                                <span className="font-semibold text-gray-900">{analytics.sessions.avgDuration} min</span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Orders by Status */}
                                    <div className="bg-white rounded-lg shadow p-6">
                                        <h3 className="text-lg font-bold text-gray-900 mb-4">Orders by Status</h3>
                                        <div className="space-y-3">
                                            <div className="flex justify-between items-center">
                                                <div className="flex items-center gap-2">
                                                    <span className="w-3 h-3 bg-blue-500 rounded-full"></span>
                                                    <span className="text-gray-600">Received</span>
                                                </div>
                                                <span className="font-semibold text-gray-900">{analytics.orders.byStatus.received}</span>
                                            </div>
                                            <div className="flex justify-between items-center">
                                                <div className="flex items-center gap-2">
                                                    <span className="w-3 h-3 bg-orange-500 rounded-full"></span>
                                                    <span className="text-gray-600">Cooking</span>
                                                </div>
                                                <span className="font-semibold text-gray-900">{analytics.orders.byStatus.cooking}</span>
                                            </div>
                                            <div className="flex justify-between items-center">
                                                <div className="flex items-center gap-2">
                                                    <span className="w-3 h-3 bg-green-500 rounded-full"></span>
                                                    <span className="text-gray-600">Ready</span>
                                                </div>
                                                <span className="font-semibold text-gray-900">{analytics.orders.byStatus.ready}</span>
                                            </div>
                                            <div className="flex justify-between items-center">
                                                <div className="flex items-center gap-2">
                                                    <span className="w-3 h-3 bg-gray-500 rounded-full"></span>
                                                    <span className="text-gray-600">Served</span>
                                                </div>
                                                <span className="font-semibold text-gray-900">{analytics.orders.byStatus.served}</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Popular Items */}
                                <div className="bg-white rounded-lg shadow p-6">
                                    <h3 className="text-lg font-bold text-gray-900 mb-4">Top Selling Items</h3>
                                    {analytics.popularItems.length > 0 ? (
                                        <div className="space-y-3">
                                            {analytics.popularItems.map((item: any, index: number) => (
                                                <div key={index} className="flex items-center justify-between py-3 border-b last:border-0">
                                                    <div className="flex items-center gap-3">
                                                        <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center text-blue-700 font-bold text-sm">
                                                            #{index + 1}
                                                        </div>
                                                        <div>
                                                            <p className="font-semibold text-gray-900">{item.name}</p>
                                                            <p className="text-sm text-gray-500">{item.quantity} orders</p>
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
                            <div className="bg-white rounded-lg shadow p-12 text-center">
                                <p className="text-gray-500">No analytics data available</p>
                            </div>
                        )}
                    </div>
                )}

                {activeTab === 'settings' && (
                    <div>
                        <h2 className="text-xl font-bold text-gray-900 mb-6">Restaurant Settings</h2>
                        <div className="bg-white rounded-lg shadow p-6">
                            <p className="text-gray-500">Settings panel coming soon...</p>
                        </div>
                    </div>
                )}
            </div>

            {/* Add/Edit Item Modal */}
            {showItemModal && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
                        <div className="p-6">
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="text-xl font-bold">
                                    {editingItem ? 'Edit Menu Item' : 'Add Menu Item'}
                                </h3>
                                <button
                                    onClick={() => {
                                        setShowItemModal(false);
                                        setEditingItem(null);
                                    }}
                                    className="text-gray-400 hover:text-gray-600"
                                >
                                    <X className="w-6 h-6" />
                                </button>
                            </div>

                            <div className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Name *</label>
                                    <input
                                        type="text"
                                        value={itemForm.name}
                                        onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                        required
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                                    <textarea
                                        value={itemForm.description}
                                        onChange={(e) => setItemForm({ ...itemForm, description: e.target.value })}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                        rows={3}
                                    />
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">Price *</label>
                                        <input
                                            type="number"
                                            step="0.01"
                                            value={itemForm.price}
                                            onChange={(e) => setItemForm({ ...itemForm, price: e.target.value })}
                                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                            required
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">Category *</label>
                                        <select
                                            value={itemForm.categoryId}
                                            onChange={(e) => setItemForm({ ...itemForm, categoryId: e.target.value })}
                                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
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
                                        <label className="block text-sm font-medium text-gray-700 mb-1">Emoji</label>
                                        <input
                                            type="text"
                                            value={itemForm.emoji}
                                            onChange={(e) => setItemForm({ ...itemForm, emoji: e.target.value })}
                                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                            placeholder="🍕"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">Image URL</label>
                                        <input
                                            type="text"
                                            value={itemForm.imageUrl}
                                            onChange={(e) => setItemForm({ ...itemForm, imageUrl: e.target.value })}
                                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                            placeholder="https://..."
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">Dietary Info</label>
                                    <div className="space-y-2">
                                        <label className="flex items-center">
                                            <input
                                                type="checkbox"
                                                checked={itemForm.isVegetarian}
                                                onChange={(e) => setItemForm({ ...itemForm, isVegetarian: e.target.checked })}
                                                className="mr-2"
                                            />
                                            <span className="text-sm">Vegetarian</span>
                                        </label>
                                        <label className="flex items-center">
                                            <input
                                                type="checkbox"
                                                checked={itemForm.isVegan}
                                                onChange={(e) => setItemForm({ ...itemForm, isVegan: e.target.checked })}
                                                className="mr-2"
                                            />
                                            <span className="text-sm">Vegan</span>
                                        </label>
                                        <label className="flex items-center">
                                            <input
                                                type="checkbox"
                                                checked={itemForm.isGlutenFree}
                                                onChange={(e) => setItemForm({ ...itemForm, isGlutenFree: e.target.checked })}
                                                className="mr-2"
                                            />
                                            <span className="text-sm">Gluten Free</span>
                                        </label>
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        Spice Level (0-3)
                                    </label>
                                    <input
                                        type="number"
                                        min="0"
                                        max="3"
                                        value={itemForm.spiceLevel}
                                        onChange={(e) => setItemForm({ ...itemForm, spiceLevel: parseInt(e.target.value) })}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                    />
                                </div>
                            </div>

                            <div className="flex justify-end gap-3 mt-6">
                                <button
                                    onClick={() => {
                                        setShowItemModal(false);
                                        setEditingItem(null);
                                    }}
                                    className="px-4 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleSaveItem}
                                    className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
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
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-lg max-w-md w-full">
                        <div className="p-6">
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="text-xl font-bold">
                                    {editingCategory ? 'Edit Category' : 'Add Category'}
                                </h3>
                                <button
                                    onClick={() => {
                                        setShowCategoryModal(false);
                                        setEditingCategory(null);
                                    }}
                                    className="text-gray-400 hover:text-gray-600"
                                >
                                    <X className="w-6 h-6" />
                                </button>
                            </div>

                            <div className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Name *</label>
                                    <input
                                        type="text"
                                        value={categoryForm.name}
                                        onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value })}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                        required
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Sort Order</label>
                                    <input
                                        type="number"
                                        value={categoryForm.sortOrder}
                                        onChange={(e) => setCategoryForm({ ...categoryForm, sortOrder: parseInt(e.target.value) })}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                    />
                                </div>
                            </div>

                            <div className="flex justify-end gap-3 mt-6">
                                <button
                                    onClick={() => {
                                        setShowCategoryModal(false);
                                        setEditingCategory(null);
                                    }}
                                    className="px-4 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleSaveCategory}
                                    className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
                                >
                                    <Save className="w-4 h-4" />
                                    Save Category
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AdminPage;
