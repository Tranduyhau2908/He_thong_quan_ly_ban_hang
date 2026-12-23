import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { CartProvider } from './context/CartContext';
import { StaffChatProvider } from './context/StaffChatContext';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import ShopLayout from './components/ShopLayout';

import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import CategoriesPage from './pages/CategoriesPage';
import ProductsPage from './pages/ProductsPage';
import CustomersPage from './pages/CustomersPage';
import OrdersPage from './pages/OrdersPage';
import CreateOrderPage from './pages/CreateOrderPage';
import OrderDetailPage from './pages/OrderDetailPage';
import PurchaseReceiptsPage from './pages/PurchaseReceiptsPage';
import InventoryPage from './pages/InventoryPage';
import SuppliersPage from './pages/SuppliersPage';
import UsersPage from './pages/UsersPage';
import PromotionsPage from './pages/PromotionsPage';
import ChatSupportPage from './pages/ChatSupportPage';

import ShopHomePage from './pages/shop/ShopHomePage';
import ShopProductDetailPage from './pages/shop/ShopProductDetailPage';
import ShopCartPage from './pages/shop/ShopCartPage';
import ShopOrdersPage from './pages/shop/ShopOrdersPage';

function HomeRedirect() {
  const { isAuthenticated, user, initializing } = useAuth();
  if (initializing) return null;
  if (!isAuthenticated) return <Navigate to="/shop" replace />;
  return <Navigate to={user?.role === 'ADMIN' ? '/dashboard' : '/orders'} replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <StaffChatProvider>
            <CartProvider>
              <Routes>
                {/* Public Customer Online Storefront ("TIỆM NHỎ.") */}
                <Route path="/shop" element={<ShopLayout />}>
                  <Route index element={<ShopHomePage />} />
                  <Route path="products/:id" element={<ShopProductDetailPage />} />
                  <Route path="cart" element={<ShopCartPage />} />
                  <Route path="orders" element={<ShopOrdersPage />} />
                </Route>

                {/* Staff / Admin Login */}
                <Route path="/login" element={<LoginPage />} />

                {/* Authenticated Management Routes (ADMIN & STAFF) */}
                <Route element={<ProtectedRoute allowedRoles={['ADMIN', 'STAFF']} />}>
                  <Route element={<Layout />}>
                    <Route path="/products" element={<ProductsPage />} />
                    <Route path="/customers" element={<CustomersPage />} />
                    <Route path="/orders" element={<OrdersPage />} />
                    <Route path="/orders/create" element={<CreateOrderPage />} />
                    <Route path="/orders/:id" element={<OrderDetailPage />} />
                    <Route path="/purchase-receipts" element={<PurchaseReceiptsPage />} />
                    <Route path="/inventory" element={<InventoryPage />} />
                    <Route path="/chat" element={<ChatSupportPage />} />

                    {/* ADMIN-only Routes */}
                    <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
                      <Route path="/dashboard" element={<DashboardPage />} />
                      <Route path="/categories" element={<CategoriesPage />} />
                      <Route path="/promotions" element={<PromotionsPage />} />
                      <Route path="/suppliers" element={<SuppliersPage />} />
                      <Route path="/users" element={<UsersPage />} />
                    </Route>
                  </Route>
                </Route>

                <Route path="/" element={<HomeRedirect />} />
                <Route path="*" element={<HomeRedirect />} />
              </Routes>
            </CartProvider>
          </StaffChatProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
