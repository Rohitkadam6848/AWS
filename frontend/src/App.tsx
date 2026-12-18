import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './components/ProtectedRoute';
import {
  AdminLayout,
  CustomerOrPublicLayout,
  DeliveryPartnerLayout,
  FestivalOrganizerLayout,
  NGOLayout,
  RestaurantLayout,
} from './layouts/RoleLayouts';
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
      <Suspense
        fallback={<div className="mx-auto max-w-6xl p-8 text-sm text-muted">Loading workspace...</div>}
      >
        <Routes>
          {/* Public & Customer Marketplace Routes */}
          <Route element={<CustomerOrPublicLayout />}>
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
            <Route element={<ProtectedRoute />}>
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/orders" element={<OrdersPage />} />
              <Route path="/orders/:id/track" element={<OrderTrackingPage />} />
            </Route>
          </Route>

          {/* Restaurant Partner Role Layout & Nested Routes */}
          <Route element={<ProtectedRoute allowedRoles={['RESTAURANT_PARTNER', 'ADMIN']} />}>
            <Route path="/dashboard/restaurant" element={<RestaurantLayout />}>
              <Route index element={<RestaurantDashboardPage />} />
              <Route path="orders" element={<RestaurantDashboardPage />} />
              <Route path="menu" element={<RestaurantDashboardPage />} />
              <Route path="surplus" element={<RestaurantDashboardPage />} />
              <Route path="ngo-requests" element={<RestaurantDashboardPage />} />
              <Route path="donations" element={<RestaurantDashboardPage />} />
              <Route path="verify" element={<RestaurantDashboardPage />} />
              <Route path="complaints" element={<RestaurantDashboardPage />} />
              <Route path="analytics" element={<RestaurantDashboardPage />} />
              <Route path="settings" element={<RestaurantDashboardPage />} />
            </Route>
          </Route>

          {/* Festival Organizer Role Layout & Nested Routes */}
          <Route element={<ProtectedRoute allowedRoles={['FESTIVAL_ORGANIZER', 'ADMIN']} />}>
            <Route path="/dashboard/festival" element={<FestivalOrganizerLayout />}>
              <Route index element={<FestivalDashboardPage />} />
              <Route path="events" element={<FestivalDashboardPage />} />
              <Route path="listings" element={<FestivalDashboardPage />} />
              <Route path="orders" element={<FestivalDashboardPage />} />
              <Route path="ngo-requests" element={<FestivalDashboardPage />} />
              <Route path="donations" element={<FestivalDashboardPage />} />
              <Route path="analytics" element={<FestivalDashboardPage />} />
              <Route path="settings" element={<FestivalDashboardPage />} />
            </Route>
          </Route>

          {/* Delivery Partner Mobile-First Role Layout & Nested Routes */}
          <Route element={<ProtectedRoute allowedRoles={['DELIVERY_PARTNER', 'ADMIN']} />}>
            <Route path="/dashboard/delivery" element={<DeliveryPartnerLayout />}>
              <Route index element={<DeliveryDashboardPage />} />
              <Route path="active" element={<DeliveryDashboardPage />} />
              <Route path="chat" element={<DeliveryDashboardPage />} />
              <Route path="earnings" element={<DeliveryDashboardPage />} />
              <Route path="profile" element={<DeliveryDashboardPage />} />
            </Route>
          </Route>

          {/* NGO Partner Role Layout & Nested Routes */}
          <Route element={<ProtectedRoute allowedRoles={['NGO_PARTNER', 'ADMIN']} />}>
            <Route path="/dashboard/ngo" element={<NGOLayout />}>
              <Route index element={<NgoDashboardPage />} />
              <Route path="requests/new" element={<NgoDashboardPage />} />
              <Route path="requests" element={<NgoDashboardPage />} />
              <Route path="offers" element={<NgoDashboardPage />} />
              <Route path="available" element={<NgoDashboardPage />} />
              <Route path="collections" element={<NgoDashboardPage />} />
              <Route path="settings" element={<NgoDashboardPage />} />
            </Route>
          </Route>

          {/* Admin Governance Role Layout & Nested Routes */}
          <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
            <Route path="/dashboard/admin" element={<AdminLayout />}>
              <Route index element={<AdminDashboardPage />} />
              <Route path="verifications" element={<AdminDashboardPage />} />
              <Route path="donations" element={<AdminDashboardPage />} />
              <Route path="safety" element={<AdminDashboardPage />} />
              <Route path="support" element={<AdminDashboardPage />} />
              <Route path="audit" element={<AdminDashboardPage />} />
            </Route>
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
};

export default App;
