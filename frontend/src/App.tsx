import React from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Navbar } from './components/Navbar';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { CartCheckoutPage } from './pages/CartCheckoutPage';
import { DeliveryDashboardPage } from './pages/DeliveryDashboardPage';
import { FestivalDashboardPage } from './pages/FestivalDashboardPage';
import { FestivalsPage } from './pages/FestivalsPage';
import { HomePage } from './pages/HomePage';
import { ImpactPage } from './pages/ImpactPage';
import { ListingDetailPage } from './pages/ListingDetailPage';
import { LoginRegisterPage } from './pages/LoginRegisterPage';
import { MarketplacePage } from './pages/MarketplacePage';
import { NgoDashboardPage } from './pages/NgoDashboardPage';
import { OrdersPage } from './pages/OrdersPage';
import { RegularFoodPage } from './pages/RegularFoodPage';
import { RestaurantDashboardPage } from './pages/RestaurantDashboardPage';

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <div className="flex min-h-screen flex-col bg-[#F8FAF5] text-[#17251C]">
        <Navbar />
        <main className="flex-1">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/login" element={<LoginRegisterPage />} />
            <Route path="/marketplace" element={<MarketplacePage />} />
            <Route path="/regular-food" element={<RegularFoodPage />} />
            <Route path="/festivals" element={<FestivalsPage />} />
            <Route path="/food/:id" element={<ListingDetailPage />} />
            <Route path="/cart" element={<CartCheckoutPage />} />
            <Route path="/impact" element={<ImpactPage />} />
            <Route
              path="/orders"
              element={
                <ProtectedRoute>
                  <OrdersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/restaurant"
              element={
                <ProtectedRoute allowedRoles={['RESTAURANT_PARTNER', 'ADMIN']}>
                  <RestaurantDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/festival"
              element={
                <ProtectedRoute allowedRoles={['FESTIVAL_ORGANIZER', 'ADMIN']}>
                  <FestivalDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/delivery"
              element={
                <ProtectedRoute allowedRoles={['DELIVERY_PARTNER', 'ADMIN']}>
                  <DeliveryDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/ngo"
              element={
                <ProtectedRoute allowedRoles={['NGO_PARTNER', 'ADMIN']}>
                  <NgoDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/admin"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AdminDashboardPage />
                </ProtectedRoute>
              }
            />
          </Routes>
        </main>
        <footer className="border-t border-emerald-950/10 bg-white py-6 text-center text-xs text-ink/60">
          FeastSave — Save Food. Save Money. Celebrate Responsibly. • AWS Winter Hacks Pune MVP
        </footer>
      </div>
    </BrowserRouter>
  );
};

export default App;
