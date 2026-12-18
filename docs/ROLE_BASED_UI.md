# FeastSave — Role-Based UI & Navigation Architecture

## Overview
FeastSave enforces strict visual and functional separation across 7 dedicated React Router `<Outlet />` layouts:

| Layout Component | Target Role(s) | Navigation & Features |
|---|---|---|
| `PublicLayout` | Unauthenticated Visitors | Logo, Pune area selector, Home, Rescue Food, Regular Food, Festivals, Impact, Search, Cart, Sign In, Mobile bottom nav, Customer Support Assist |
| `CustomerLayout` | `CUSTOMER` | Customer nav + My Orders, Favorites, Cart, Personalized `NotificationCenter`, Profile dropdown, Customer footer, Mobile bottom nav, Floating `SupportAssistDrawer` |
| `RestaurantLayout` | `RESTAURANT_PARTNER` | Collapsible Sidebar: Overview, Incoming & Active Orders, Regular Menu, Surplus & Batches, NGO Food Requests, Donation Offers & History, QR/OTP Verification, Customer Complaints, Revenue & Impact, Settings, Logout. **Customer cart and marketplace links are excluded.** |
| `FestivalOrganizerLayout` | `FESTIVAL_ORGANIZER` | Collapsible Sidebar: Dashboard, Events & Surplus Calc, Bulk Food Listings, Festival Orders & QR, NGO Food Requests, Donation Management, Sustainability Impact, Settings |
| `DeliveryPartnerLayout` | `DELIVERY_PARTNER` | Mobile-first top + 5-tab bottom navigation: Jobs, Active & GPS, Chat, Earnings, Profile, plus `NotificationCenter` |
| `NGOLayout` | `NGO_PARTNER` | Collapsible Sidebar: NGO Dashboard, Create Food Request, My Food Requests, Incoming Donation Offers, Available Donations, Schedule & QR Pickup, NGO Profile & Capacity |
| `AdminLayout` | `ADMIN` | Collapsible Sidebar: Platform Overview, Verifications & Users, NGO Requests & Donations, Food Safety & Recalls, Complaints & Refunds, Audit Logs & Analytics |

## Route Protection & Session Isolation
- `ProtectedRoute` / `RoleGuard` (`frontend/src/components/ProtectedRoute.tsx`) validates both authentication state and `allowedRoles` before rendering child `<Outlet />` routes, displaying an **Access Restricted** screen with a role-appropriate return link if accessed directly via URL.
- `LoginRegisterPage` automatically redirects authenticated users to their role's workspace via `getHomeRouteForRole(role)`.
- Logout and account switching disconnect the shared Socket.IO client and dispatch `resetNotifications()` + `logout()` in Redux so zero stale UI state carries over.
