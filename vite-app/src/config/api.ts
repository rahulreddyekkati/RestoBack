// API Configuration
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5001';

export const API_ENDPOINTS = {
    // Restaurant
    getRestaurant: (slug: string) => `${API_URL}/api/restaurants/${slug}`,
    getRestaurants: () => `${API_URL}/api/restaurants`,
    updateRestaurant: (slug: string) => `${API_URL}/api/restaurants/${slug}`,

    // Menu Items
    createMenuItem: (slug: string) => `${API_URL}/api/restaurants/${slug}/menu-items`,
    updateMenuItem: (itemId: string) => `${API_URL}/api/menu-items/${itemId}`,
    deleteMenuItem: (itemId: string) => `${API_URL}/api/menu-items/${itemId}`,

    // Categories
    createCategory: (slug: string) => `${API_URL}/api/restaurants/${slug}/categories`,
    updateCategory: (categoryId: string) => `${API_URL}/api/categories/${categoryId}`,
    deleteCategory: (categoryId: string) => `${API_URL}/api/categories/${categoryId}`,

    // Tables
    getTables: (slug: string) => `${API_URL}/api/restaurants/${slug}/tables`,
    createTablesBulk: (slug: string) => `${API_URL}/api/restaurants/${slug}/tables/bulk`,
    createTable: (slug: string) => `${API_URL}/api/restaurants/${slug}/tables`,

    // Orders
    getOrders: (slug: string) => `${API_URL}/api/restaurants/${slug}/orders`,
    createOrder: () => `${API_URL}/api/orders`,
    updateOrderStatus: (orderId: string) => `${API_URL}/api/orders/${orderId}/status`,
    getOrder: (orderId: string) => `${API_URL}/api/orders/${orderId}`,
};

export const SOCKET_URL = import.meta.env.VITE_API_URL || 'http://localhost:5001';

export default API_URL;
