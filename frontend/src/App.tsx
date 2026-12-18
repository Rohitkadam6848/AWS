import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Navbar } from './components/Navbar';
import { ProtectedRoute } from './components/ProtectedRoute';
import { SupportAssistDrawer } from './components/SupportAssistDrawer';
import { HomePage } from './pages/HomePage';

const LoginRegisterPage = lazy(() =>
  import('./pages/LoginRegisterPage').then((m) => ({ default: m.LoginRegisterPage }))
);
const MarketplacePage = lazy(() =>
  import('./pages/MarketplacePage').then((m) => ({ default: m.MarketplacePage }))
);
const RegularFoodPage = lazy(() =>
  import('./pages/RegularFoodPage').then((m) => ({ default: m.RegularFoodPage }))
);
const RestaurantDetailPage = lazy(() =>
  import('./pages/RestaurantDetailPage').then((m) => ({ default: m.RestaurantDetailPage }))
);
const FestivalsPage = lazy(() =>
  import('./pages/FestivalsPage').then((m) => ({ default: m.FestivalsPage }))
);
const ShowcaseDemoPage = lazy(() =>
  import('./pages/ShowcaseDemoPage').then((m) => ({ default: m.ShowcaseDemoPage }))
);
const ListingDetailPage = lazy(() =>
  import('./pages/ListingDetailPage').then((m) => ({ default: m.ListingDetailPage }))
);
const CartCheckoutPage = lazy(() =>
  import('./pages/CartCheckoutPage').then((m) => ({ default: m.CartCheckoutPage }))
);
const OrdersPage = lazy(() =>
  import('./pages/OrdersPage').then((m) => ({ default: m.OrdersPage }))
);
const OrderTrackingPage = lazy(() =>
  import('./pages/OrderTrackingPage').then((m) => ({ default: m.OrderTrackingPage }))
);
const ImpactPage = lazy(() =>
  import('./pages/ImpactPage').then((m) => ({ default: m.ImpactPage }))
);
const SupportCenterPage = lazy(() =>
  import('./pages/SupportCenterPage').then((m) => ({ default: m.SupportCenterPage }))
);
const ProfilePage = lazy(() =>
  import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage }))
);
const RestaurantDashboardPage = lazy(() =>
  import('./pages/RestaurantDashboardPage').then((m) => ({ default: m.RestaurantDashboardPage }))
);
const FestivalDashboardPage = lazy(() =>
  import('./pages/FestivalDashboardPage').then((m) => ({ default: m.FestivalDashboardPage }))
);
const DeliveryDashboardPage = lazy(() =>
  import('./pages/DeliveryDashboardPage').then((m) => ({ default: m.DeliveryDashboardPage }))
);
const NgoDashboardPage = lazy(() =>
  import('./pages/NgoDashboardPage').then((m) => ({ default: m.NgoDashboardPage }))
);
const AdminDashboardPage = lazy(() =>
  import('./pages/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
);

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <div className="flex min-h-screen flex-col bg-[#F8FAF5] pb-16 text-[#17251C] md:pb-0">
        <Navbar />
        <main className="flex-1">
          <Suspense
            fallback={<div className="mx-auto max-w-6xl p-8 text-sm text-muted">Loading page...</div>}
          >
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/login" element={<LoginRegisterPage />} />
              <Route path="/marketplace" element={<MarketplacePage />} />
              <Route path="/regular-food" element={<RegularFoodPage />} />
              <Route path="/restaurants/:id" element={<RestaurantDetailPage />} />
              <Route path="/festivals" element={<FestivalsPage />} />
              <Route path="/showcase" element={<ShowcaseDemoPage />} />
              <Route path="/food/:id" element={<ListingDetailPage />} />
              <Route path="/cart" element={<CartCheckoutPage />} />
              <Route path="/impact" element={<ImpactPage />} />
              <Route path="/support" element={<SupportCenterPage />} />
              <Route
                path="/profile"
                element={
                  <ProtectedRoute>
                    <ProfilePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/orders"
                element={
                  <ProtectedRoute>
                    <OrdersPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/orders/:id/track"
                element={
                  <ProtectedRoute>
                    <OrderTrackingPage />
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
          </Suspense>
        </main>
        <SupportAssistDrawer />
        <footer className="border-t border-[#E5E7EB] bg-white py-6 text-center text-xs text-muted">
          FeastSave — Good Food. Great Prices. Zero Waste. • Pune Surplus Rescue & Food Commerce
        </footer>
      </div>
    </BrowserRouter>
  );
};

export default App;
