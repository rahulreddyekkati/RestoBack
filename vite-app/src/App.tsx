import { Routes, Route } from 'react-router-dom'
import HomePage from './pages/HomePage'
import MenuPage from './pages/MenuPage'
import OrderStatusPage from './pages/OrderStatusPage'
import KitchenPage from './pages/KitchenPage'
import AdminPage from './pages/AdminPage'

function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/menu" element={<MenuPage />} />
      <Route path="/menu/:restaurantSlug" element={<MenuPage />} />
      <Route path="/orders/:orderId" element={<OrderStatusPage />} />
      <Route path="/kitchen/:restaurantSlug" element={<KitchenPage />} />
      <Route path="/admin/:restaurantSlug" element={<AdminPage />} />
    </Routes>
  )
}

export default App
