# FeastSave – Functional Requirements Summary & User Roles

## 1. User Roles and Permissions Matrix

| Role | Self-Registration | Approval Required | Core Capabilities |
|---|---|---|---|
| `CUSTOMER` | Yes | No (Immediate) | Browse regular/surplus/festival food, search/filter, cart & checkout, delivery/takeaway selection, live tracking, Takeaway QR/OTP view, order history, favorites, impact dashboard, safety reports, reviews. |
| `RESTAURANT_PARTNER` | Yes | Yes (Admin verifies FSSAI/business) | Manage restaurant profile, regular menu items, surplus food listings & batches, incoming orders (accept/prepare/pack/handover), QR/OTP takeaway verification, dynamic pricing floor, donation opt-in, revenue & waste analytics. |
| `FESTIVAL_ORGANIZER` | Yes | Yes (Admin verifies event) | Create festival/wedding events, forecast/record guest & food quantities, publish bulk surplus listings, manage collection points, view festival rescue leaderboard & impact reports. |
| `DELIVERY_PARTNER` | Yes | Yes (Admin verifies ID/vehicle) | Toggle online/offline, view feasible nearby delivery requests, accept delivery, verify pickup OTP, update status (`PICKED_UP`, `OUT_FOR_DELIVERY`, `DELIVERED`) with delivery OTP, track earnings. |
| `NGO_PARTNER` | Yes | Yes (Admin verifies NGO registration) | Register capacity/storage/beneficiaries, discover eligible surplus donations, atomically claim donations, verify pickup QR/OTP, view NGO impact & distribution history. |
| `ADMIN` | **No** (Seeded / Admin-created only) | N/A | Approve/reject sellers, festivals, NGOs, delivery partners; moderate listings; trigger food safety recalls; manage coupons, complaints, audit logs, and platform-wide impact analytics. |

> **Backend Authorization Rule:** Every protected endpoint validates JWT signature, extracts `userId` and `role`, verifies partner `verificationStatus === 'APPROVED'` where required, and enforces resource ownership (`listing.sellerId === req.user.id`, `order.customerId === req.user.id`, etc.) before mutating state.

---

## 2. Functional Requirements Summary by Module

1. **Auth & User Management:** Email/password registration & login, JWT access/refresh sessions, profile updates, saved Pune delivery addresses, dietary preferences (`VEG`, `NON_VEG`, `VEGAN`, `JAIN`), account deactivation, and Admin verification workflow.
2. **Customer Homepage & Discovery:** Location selector (Pune areas: Koregaon Park, Baner, Kothrud, Viman Nagar, Shivajinagar, Hinjewadi), global search, Christmas/New Year festival banner, sections for Regular Food, Surplus Rescue, Festival Surplus, Surprise Boxes, Bakery/Grocery Rescue, Under ₹99 meals, and Customer Impact summary.
3. **Regular Food Ordering:** Restaurant profiles, categories, portion/add-on customization, prep/delivery ETA, regular pricing, logically separated `orderType: 'REGULAR'` orders sharing unified checkout & fulfillment pipelines.
4. **Surplus Food Marketplace:** Listings with batch ID, prep timestamp, storage conditions (`HOT_HOLD`, `REFRIGERATED`, `AMBIENT`, `FROZEN`), safe consumption deadline, latest pickup time, allergens, veg/non-veg, live quantity, dynamic discount %, and countdown timer.
5. **Restaurant & Festival Dashboards:** Separate management for Regular Menu vs. Surplus Listings, bulk creation, open/close toggle, kitchen order queue, QR/OTP verification scanner/input, dynamic pricing settings, donation consent toggle, and analytics.
6. **Festival & Wedding Management:** Event creation (Christmas, New Year, Diwali, Ganesh Utsav, Wedding, College/Corporate), expected vs. actual guest count, surplus calculation, bulk listings, NGO allocation, and Christmas 100-meal demo workflow.
7. **Cart & Checkout:** Single-seller cart restriction (MVP), live inventory & deadline re-validation, delivery vs. takeaway quote, coupon application, price breakdown (subtotal, discount, delivery fee, packaging, GST), idempotency key, price locking on confirmation.
8. **Order Lifecycle:** Enforced finite state machine across `PENDING_PAYMENT` → `CONFIRMED` → `ACCEPTED` → `PREPARING` → `PACKAGING` → `READY_FOR_PICKUP` / `DELIVERY_PARTNER_ASSIGNED` → `PICKED_UP` → `OUT_FOR_DELIVERY` → `DELIVERED` / `COLLECTED`, plus `CANCELLED`, `EXPIRED`, `REFUND_PENDING`, `REFUNDED`.
9. **Dynamic Pricing Engine:** Deterministic rule-based pricing engine (`pricing.service.ts`) considering remaining safe time, quantity ratio, demand score, festival demand, seller `minSellingPrice`, and max discount cap (up to 80% when <30 mins and still feasible). Logs `PriceHistory`.
10. **Concurrency-Safe Inventory:** Atomic conditional reservation/deduction, idempotent order creation, stock release on cancellation, and mutual exclusion between customer purchase and NGO claim.
11. **Deadline-Aware Delivery Optimization:** Calculates `prepMinutes + packagingMinutes + driverArrivalMinutes + travelMinutes + safetyBufferMinutes`. Blocks delivery if arrival exceeds `safeConsumptionDeadline` or `latestPickupTime`; recommends Takeaway if takeaway remains feasible.
12. **Takeaway QR & OTP:** Single-use cryptographically random token + 6-digit OTP bound to `orderId`, verified atomically on seller dashboard, preventing double collection.
13. **NGO & Sell-to-Donate Engine:** Ranks verified NGOs by distance, capacity, transport, and food category compatibility; runs on threshold or manual/EventBridge trigger; atomic claim + QR collection verification.
14. **Food Safety & Traceability:** Batch IDs, allergen & storage disclosure, recall mechanism (`status = 'RECALLED'`) that immediately blocks all checkout/delivery/donation actions and notifies affected customers, plus audit logs.
15. **ML Surplus Forecasting (Python FastAPI):** Baseline statistical + Scikit-learn model predicting demand, surplus quantity, uncertainty interval, and recommended prep quantity with MAE/RMSE evaluation on clearly labeled synthetic Pune data.
16. **Sustainability & Impact Dashboard:** Measures rescued meals after terminal fulfillment only, distinguishes measured values (meals, INR saved, INR recovered) from estimated values (kg food waste avoided = `0.45 kg/meal`, CO2e avoided = `1.125 kg CO2e/meal`, documented conversion factors).

---

## 3. Frontend Page Structure

### Public & Customer Routes
- `/` — Landing & Discovery Marketplace Homepage
- `/login`, `/register` — Authentication
- `/marketplace` — Surplus Food Marketplace (filters: category, dietary, price, discount, urgency, fulfillment)
- `/regular-food` — Regular Restaurant Food Ordering
- `/restaurants` & `/restaurants/:id` — Restaurant Directory & Menu/Surplus Profile
- `/festivals` — Festival & Wedding Surplus Marketplace + Christmas Demo Banner
- `/food/:id` — Food Listing Details (safety info, allergens, price history explanation, fulfillment check)
- `/cart` & `/checkout` — Cart, Fulfillment Selector, Coupons, Simulated Razorpay/UPI/COD Checkout
- `/orders` & `/orders/:id` — Order History, Live Tracking, Takeaway QR/OTP Pass, Invoice & Safety Report
- `/impact` — Customer & Platform Sustainability Impact Dashboard
- `/profile` — Profile, Saved Addresses, Dietary & Notification Preferences, Favorites

### Role-Specific Dashboards
- `/dashboard/restaurant` — Restaurant Partner Dashboard (Overview, Incoming Orders, QR/OTP Verify, Surplus Listings, Regular Menu, Analytics, Settings)
- `/dashboard/festival` — Festival Organizer Dashboard (Events, Surplus Calculator, Bulk Listings, Impact Report)
- `/dashboard/delivery` — Delivery Partner Dashboard (Online Toggle, Available Jobs, Active Delivery + OTPs, Earnings)
- `/dashboard/ngo` — NGO Partner Dashboard (Available Donations, Claimed Pickups + QR, Capacity Profile, Impact)
- `/dashboard/admin` — Admin Dashboard (Verification Queue, Safety Recalls, Listings/Orders Moderation, Coupons, Audit Logs, Platform Analytics)
