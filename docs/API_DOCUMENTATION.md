# FeastSave – REST API Design (`/api/v1`)

All endpoints return consistent JSON envelopes:
```json
{
  "success": true,
  "data": {},
  "meta": { "requestId": "req_...", "pagination": { "page": 1, "limit": 20, "total": 42 } }
}
```
Error format:
```json
{
  "success": false,
  "error": { "code": "INSUFFICIENT_INVENTORY", "message": "Only 1 meal remaining", "details": {} },
  "meta": { "requestId": "req_..." }
}
```

---

## Endpoint Groups

### 1. Auth & Users (`/api/v1/auth`, `/api/v1/users`)
- `POST /auth/register` — Register customer or partner (partner enters `PENDING_VERIFICATION`; `ADMIN` forbidden)
- `POST /auth/login` — Authenticate and receive JWT + user profile
- `GET /auth/me` — Get current authenticated user
- `POST /auth/forgot-password`, `POST /auth/reset-password` — Simulated reset flow
- `PUT /users/profile` — Update name, phone, dietary preferences, notification prefs
- `GET /users/addresses`, `POST /users/addresses`, `DELETE /users/addresses/:id` — Manage delivery addresses
- `POST /users/favorites/:restaurantId` — Toggle favorite restaurant

### 2. Restaurants & Regular Menus (`/api/v1/restaurants`)
- `GET /restaurants` — List approved restaurants (filter by city/area, cuisine, search)
- `GET /restaurants/:id` — Restaurant profile + active regular menu + active surplus listings
- `POST /restaurants` — Create/update seller restaurant profile (`RESTAURANT_PARTNER`)
- `PATCH /restaurants/:id/status` — Toggle open/closed (`RESTAURANT_PARTNER` owner)
- `POST /restaurants/:id/menu` — Add regular menu item (`RESTAURANT_PARTNER` owner)
- `PATCH /restaurants/:id/menu/:itemId` — Update/toggle regular menu item

### 3. Surplus Listings, Dynamic Pricing & Food Safety (`/api/v1/listings`)
- `GET /listings` — Discover active, non-expired, non-recalled listings (filters: `type`, `area`, `dietary`, `maxPrice`, `minDiscount`, `fulfillment`, `sort`, `search`)
- `GET /listings/:id` — Listing details + live dynamic price + fulfillment feasibility quote + price history
- `POST /listings` — Create surplus/festival/surprise listing + FoodBatch (`RESTAURANT_PARTNER` / `FESTIVAL_ORGANIZER` approved)
- `PATCH /listings/:id` — Update quantity/price floor/donation consent (owner)
- `POST /listings/:id/reprice` — Trigger dynamic pricing recalculation and log `PriceHistory`
- `POST /listings/:id/recall` — Emergency food safety recall (`ADMIN` or owner) — blocks orders & donations immediately
- `GET /listings/recommendations` — Personalized & urgency-aware eligible recommendations with explanations

### 4. Festivals & Events (`/api/v1/festivals`)
- `GET /festivals` — List approved festivals/events (includes Christmas 100-meal showcase)
- `GET /festivals/:id` — Festival details, surplus listings & sustainability summary
- `POST /festivals` — Create festival/wedding event (`FESTIVAL_ORGANIZER`)
- `PATCH /festivals/:id/metrics` — Update actual guest count & surplus calculation
- `GET /festivals/leaderboard` — Festival food rescue leaderboard

### 5. Cart, Feasibility & Checkout (`/api/v1/cart`, `/api/v1/orders`)
- `POST /orders/quote` — Validate items, compute dynamic price, check delivery vs. takeaway feasibility, apply coupon
- `POST /orders` — Idempotent (`Idempotency-Key` header) atomic order creation & inventory reservation
- `GET /orders` — List orders for current customer, seller, or admin
- `GET /orders/:id` — Full order detail, timeline, Takeaway QR/OTP (customer/owner), delivery status
- `PATCH /orders/:id/status` — Enforce valid state transitions (`ACCEPTED`, `PREPARING`, `PACKAGING`, `READY_FOR_PICKUP`)
- `POST /orders/:id/cancel` — Cancel eligible order & atomically release reserved inventory + refund

### 6. Takeaway Verification (`/api/v1/takeaway`)
- `GET /takeaway/:orderId/pass` — Customer gets single-use QR payload & OTP
- `POST /takeaway/verify` — Seller verifies QR token or OTP atomically (`COLLECTED`, marks token used, records impact)

### 7. Payments & Webhooks (`/api/v1/payments`)
- `POST /payments/intent` — Create simulated Razorpay order intent
- `POST /payments/webhook` — Verify HMAC-SHA256 webhook signature, idempotently confirm payment (`CONFIRMED`)
- `GET /payments/coupons/validate` — Validate coupon code

### 8. Delivery Partner (`/api/v1/delivery`)
- `PATCH /delivery/availability` — Toggle partner online/offline (`DELIVERY_PARTNER`)
- `GET /delivery/available` — List unassigned feasible delivery jobs
- `POST /delivery/:deliveryId/accept` — Atomically claim delivery assignment
- `POST /delivery/:deliveryId/pickup` — Verify pickup OTP → `PICKED_UP`
- `POST /delivery/:deliveryId/complete` — Verify delivery OTP → `DELIVERED` & record impact
- `GET /delivery/my-jobs` — Partner active & completed deliveries + earnings

### 9. NGO & Sell-to-Donate (`/api/v1/donations`)
- `GET /donations/eligible` — Verified NGOs discover eligible surplus donations
- `POST /donations/sell-to-donate/run` — Run Sell-to-Donate matching engine on eligible listings
- `POST /donations/:listingId/claim` — Verified NGO atomically claims quantity + receives QR/OTP
- `POST /donations/claims/:claimId/collect` — Seller/Organizer verifies NGO QR/OTP → `COLLECTED` & records impact
- `GET /donations/claims` — View NGO or seller donation claims

### 10. Impact, Safety, ML & Admin (`/api/v1/analytics`, `/api/v1/safety`, `/api/v1/admin`, `/api/v1/ml`)
- `GET /analytics/impact` — Platform, customer, seller, festival, or NGO impact metrics (measured vs. estimated clearly separated)
- `POST /safety/complaints` — Report food safety issue
- `GET /admin/overview`, `GET /admin/verifications`, `PATCH /admin/verifications/:type/:id`, `GET /admin/audit-logs`, `POST /admin/coupons`
- `POST /ml/forecast-surplus` — Proxy/integrate with Python FastAPI surplus prediction engine (with statistical fallback if ML service offline)
- `GET /api/v1/docs/openapi.json` — OpenAPI 3.0 JSON specification

### 11. Live Delivery Tracking (`/api/v1/orders`, `/api/v1/deliveries`)
- `GET /orders/:orderId/tracking` — Authorized tracking snapshot, route, ETA, stale GPS flag, and safety delay alerts (live GPS hidden once completed/cancelled)
- `POST /deliveries/:deliveryId/location` — Assigned delivery partner shares GPS coordinates (validated & broadcast over Socket.IO)
- `GET /deliveries/:deliveryId/location` — Latest authorized GPS location
- `GET /deliveries/:deliveryId/route` — Simulated Pune road route or configured Amazon Location Service route
- `POST /delivery/:id/reassign` — Admin reassigns delivery & immediately revokes previous partner chat/tracking access

### 12. Real-Time Conversations & Chat (`/api/v1/conversations`)
- `GET /conversations` — List active conversations with unread counts
- `GET /conversations/:conversationId/messages` — Paginated persistent message history
- `POST /conversations/:conversationId/messages` — Send message/quick-reply/image (idempotent `clientMessageId`)
- `PATCH /conversations/:conversationId/read` — Mark unread messages as read

### 13. FeastSave Assist AI Support, Evidence & Refunds (`/api/v1/support`, `/api/v1/admin/support`)
- `POST /support/assistant/chat` — FeastSave Assist (Amazon Bedrock / rule-fallback) with ownership-restricted tools
- `GET /support/assistant/history` — Assistant chat history
- `GET /support/orders` — Customer's authorized orders for support selection
- `POST /support/tickets`, `GET /support/tickets`, `GET /support/tickets/:ticketId` — Support ticket lifecycle
- `POST /support/tickets/:ticketId/evidence` — Private image evidence upload (MIME & size validated)
- `POST /support/tickets/:ticketId/refund-request`, `POST /support/tickets/:ticketId/replacement-request`, `POST /support/tickets/:ticketId/escalate`
- `POST /seller/support/tickets/:ticketId/respond` — Restaurant responds to complaints on its own orders
- `POST /admin/support/tickets/:ticketId/resolve` — Admin approves policy-validated refunds/resolutions

### 14. Personalized Notifications (`/api/v1/notifications`)
- `GET /notifications` — Paginated personalized notifications (`unreadOnly`, `category`, `page`, `limit`)
- `GET /notifications/unread-count` — Authenticated user's unread count
- `PATCH /notifications/:id/read` — Mark owned notification read (`403` for other users)
- `PATCH /notifications/read-all` — Mark all owned notifications read
- `DELETE /notifications/:id` — Delete owned notification (`403` for other users)
- `GET /notifications/preferences`, `PATCH /notifications/preferences` — Manage preferences (food safety/recall alerts always mandatory)

### 15. Two-Way NGO Food Requests, Donation Offers & Analytics
- `POST /ngo/food-requests`, `GET /ngo/food-requests`, `GET /ngo/food-requests/:id`, `PATCH /ngo/food-requests/:id`, `POST /ngo/food-requests/:id/cancel`
- `GET /ngo/analytics` — NGO demand, commitments, receipts & waste prevented
- `GET /seller/ngo-requests`, `GET /seller/ngo-requests/:id`, `GET /seller/ngo-requests/recommendations`, `GET /seller/donation-analytics`
- `POST /donation-offers`, `GET /donation-offers`, `GET /donation-offers/:id`
- `POST /donation-offers/:id/accept`, `POST /donation-offers/:id/reject`, `POST /donation-offers/:id/withdraw`, `POST /donation-offers/:id/cancel`, `POST /donation-offers/:id/schedule`, `POST /donation-offers/:id/verify-collection`
- `GET /admin/ngo-requests`, `GET /admin/donation-offers`, `GET /admin/donation-analytics`, `POST /admin/reconcile-donations`
