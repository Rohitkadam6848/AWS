# FeastSave — Bug Fix Report

## 1. Notification Privacy & Cross-Account Leakage
- **Root Cause:** Notifications lacked centralized recipient enforcement, deduplication, delete/preferences endpoints, and Redux state clearing when switching accounts or logging out.
- **Fix:** Implemented `NotificationService` (`backend/src/modules/notifications/notification.service.ts`) enforcing JWT-derived `recipientUserId` checks on read/unread-count/mark-read/mark-all-read/delete/preferences, Socket.IO `user:<id>` private room emission, and automatic Redux + Socket.IO cleanup in `store.ts` and `LoginRegisterPage.tsx`.

## 2. Role-Based Navigation & Mixed-Role UI Exposure
- **Root Cause:** All authenticated roles shared a single `Navbar` containing customer links (Cart, Rescue Food, Floating AI Support Drawer) alongside a dashboard link.
- **Fix:** Replaced shared shell with 7 dedicated layouts (`PublicLayout`, `CustomerLayout`, `RestaurantLayout`, `FestivalOrganizerLayout`, `DeliveryPartnerLayout`, `NGOLayout`, `AdminLayout`) using React Router nested routes + `<Outlet />`, `ProtectedRoute`/`RoleGuard`, and role-based post-login redirects.

## 3. Multi-Restaurant Demo Isolation
- **Root Cause:** Both seeded restaurants in `seedData.ts` originally shared one owner (`usr_rest_meera`), preventing true cross-restaurant notification isolation and multi-restaurant NGO contribution testing.
- **Fix:** Added a second verified Restaurant Partner (`usr_rest_kabir`, `seller2@feastsave.in`, `Sahyadri Green Kitchen`) with a 45-meal veg surplus batch while preserving existing restaurant IDs for backward compatibility.
