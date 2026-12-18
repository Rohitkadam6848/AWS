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
