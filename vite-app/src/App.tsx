import { Routes, Route } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import HomePage from './pages/HomePage'
import MenuPage from './pages/MenuPage'
import OrderStatusPage from './pages/OrderStatusPage'
import KitchenPage from './pages/KitchenPage'
import AdminPage from './pages/AdminPage'
import SuperAdminPage from './pages/SuperAdminPage'
import LoginPage from './pages/LoginPage'
import SignupPage from './pages/SignupPage'
import SubscriptionPage from './pages/SubscriptionPage'
import RoleSelectionPage from './pages/RoleSelectionPage'
import CheckoutPage from './pages/CheckoutPage'

function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/subscription" element={<SubscriptionPage />} />
        <Route path="/checkout" element={<CheckoutPage />} />
        <Route path="/role-selection" element={<RoleSelectionPage />} />
        <Route path="/menu" element={<MenuPage />} />
        <Route path="/menu/:restaurantSlug" element={<MenuPage />} />
        <Route path="/orders/:orderId" element={<OrderStatusPage />} />
        <Route path="/kitchen/:restaurantSlug" element={<KitchenPage />} />
        <Route path="/admin/:restaurantSlug" element={<AdminPage />} />
        <Route path="/super-admin" element={<SuperAdminPage />} />
      </Routes>
    </AuthProvider>
  )
}

export default App
