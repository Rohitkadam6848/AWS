# FeastSave – Project Overview & Planning

**Title:** FeastSave – Intelligent Food Commerce, Surplus Rescue and Sustainable Delivery Platform  
**Tagline:** Save Food. Save Money. Celebrate Responsibly.  
**Target Market:** India (Initial launch focus: Pune, expandable to additional cities)  
**Target Date / Hackathon:** AWS Winter Hacks (Christmas & New Year Surplus Rescue Demo)

---

## 1. Project Understanding

FeastSave is a unified, sustainability-first food commerce and food rescue ecosystem that connects:
1. **Customers** seeking both freshly prepared restaurant meals and safe, heavily discounted surplus food (individual dishes, surprise food boxes, grocery/bakery surplus, and bulk festival/wedding meals).
2. **Food Businesses (Restaurants, Hotels, Bakeries, Cafés, Caterers)** looking to recover revenue from unsold surplus inventory while maintaining regular menu commerce.
3. **Festival & Event Organizers** managing large-scale surplus meals from festivals (Christmas, New Year, Diwali, Ganesh Utsav), weddings, college fests, and corporate events.
4. **Delivery Partners** executing deadline-aware, temperature- and handling-compliant food deliveries.
5. **Verified NGO Partners** receiving eligible unsold surplus food automatically before its food safety deadline.
6. **Platform Administrators** overseeing onboarding verification, food safety recalls, listing moderation, platform analytics, and audit logs.

### Core Architectural Principles
- **Food Safety Over Revenue:** AI never certifies food safety. Seller-declared preparation timestamps, storage conditions, allergens, and safety deadlines are enforced strictly at listing creation, pricing, cart, checkout, delivery feasibility, and donation steps. Expired or recalled batches are blocked immediately.
- **Concurrency-Safe Inventory:** Uses atomic reservations and conditional/transactional writes (`TransactWriteItems` in DynamoDB; atomic compare-and-swap transactions in the local/test transactional store) so the last meal cannot be oversold or claimed simultaneously by a customer and an NGO.
- **Clear Separation of Implemented vs. Simulated vs. Planned:** All AWS integrations (DynamoDB, Cognito, S3, EventBridge, Location Service, SAM) are structured behind clean adapters with full AWS SDK v3 support and deterministic local/simulated modes for zero-cost local development and hackathon evaluation.

---

## 2. MVP Development Priorities (Phase 1 — AWS Winter Hacks)

### Must-Have MVP Scope (Implemented & Tested)
1. **Auth & RBAC:** Registration, login, JWT authentication, role-based middleware (`CUSTOMER`, `RESTAURANT_PARTNER`, `FESTIVAL_ORGANIZER`, `DELIVERY_PARTNER`, `NGO_PARTNER`, `ADMIN`), resource ownership checks, and admin approval workflow.
2. **Marketplace & Discovery:** Unified homepage + dedicated Regular Food, Surplus Rescue, and Festival Marketplaces with Pune location context, search, dietary/price/discount/urgency filters, and food safety countdowns.
3. **Dynamic Pricing Engine:** Rule-based explainable discount engine factoring remaining safe fulfillment time, remaining quantity, demand, festival context, and seller-defined `minSellingPrice` (never extending deadlines or violating floor price).
4. **Deadline-Aware Fulfillment Eligibility:** Evaluates prep/packaging + delivery travel + safety buffer against `safeConsumptionDeadline`. Falls back to Takeaway if delivery is infeasible, or blocks both if expired/infeasible.
5. **Concurrency-Safe Inventory & Cart/Checkout:** Single-seller cart, atomic inventory reservation, idempotent order creation, simulated Razorpay/UPI/Pay-at-Pickup payment & webhook verification with idempotency.
6. **Order Lifecycle, Delivery & Takeaway QR/OTP:** Enforced state machine, single-use backend-validated Takeaway QR/OTP, Delivery Partner accept/pickup/deliver flow with OTP verification, and stock release on eligible cancellation.
7. **Festival & Christmas Demo Scenario:** Event organizer creates a 100-meal Christmas surplus listing (original ₹300) → dynamic pricing → delivery + takeaway purchases → delivery fulfillment + QR verification → automated sell-to-donate transition → NGO claim & QR collection → live Impact Dashboard updates → expired listing auto-block.
8. **Sell-to-Donate & NGO Workflow:** Automated threshold check + manual trigger for eligible unsold food → verified NGO ranking & atomic claim → QR verification.
9. **Sustainability & Impact Dashboard:** Tracks fulfilled rescued meals, sold vs. donated (zero double counting), customer savings, seller revenue recovered, and clearly labeled estimated food waste (kg) and CO2e avoided.
10. **Food Safety & Traceability:** Batch tracking, recall workflow (immediately blocks purchases/donations), safety complaint reporting, and audit logs.
11. **ML Surplus Forecasting Service:** FastAPI/Python statistical + Gradient Boosting/Ridge baseline trained on synthetic clearly-labeled Pune restaurant & festival data with MAE/RMSE metrics.

### Clearly Labeled Simulated / Local Adapters (Zero Paid AWS Cost Required Locally)
- **Database:** Dual-mode repository supporting **Amazon DynamoDB (AWS SDK v3 TransactWriteItems)** and a **local JSON-persisted transactional DynamoDB-semantics store** for immediate offline/hackathon testing.
- **Auth:** Dual-mode **Amazon Cognito JWT verifier** and local HMAC-SHA256 JWT + scrypt password hashing.
- **Payments:** Simulated Razorpay test mode + HMAC-SHA256 webhook signature verification.
- **Location / Routing:** Distance & travel-time estimator via Haversine + Pune traffic factor, with Amazon Location Service adapter interface.
- **Storage & Notifications:** Local presigned-URL simulation & in-app/event-bus notification log alongside S3 / SES / SNS / EventBridge IaC definitions.

---

## 3. Estimated Development Effort (Full Roadmap vs. MVP)

| Phase | Scope | Estimated Effort (Team / Solo Senior Engineer) |
|---|---|---|
| Phase 0 | Architecture, DB access patterns, API contracts, Docs | 1–2 days |
| Phase 1 | AWS Winter Hacks MVP (Core backend, atomic inventory, pricing, safety, frontend, demo, 20 tests) | 5–7 days |
| Phase 2 | Full Regular Food customization, reviews, staff/branch mgmt, full Admin suite | 5–7 days |
| Phase 3 | Live Razorpay production webhooks, Amazon Location Service GPS tracking, settlements | 4–5 days |
| Phase 4 | Full multi-volunteer NGO logistics, EventBridge automated cron transitions | 3–4 days |
| Phase 5 | SageMaker / XGBoost production training pipeline, Bedrock multilingual assistant | 5–7 days |
| Phase 6–7 | Group orders, subscriptions, load/penetration testing, FSSAI/legal compliance review | 7–10 days |

---

## 4. Technical Risks & Mitigation Strategies

| Risk | Impact | Mitigation |
|---|---|---|
| **Race conditions / overselling last meal** | Customer pays for non-existent food; NGO & customer double-claim | Atomic DynamoDB `TransactWriteItems` / conditional `availableQuantity >= :qty` updates with idempotency keys and unit concurrency tests. |
| **Unsafe / expired food sold or donated** | Severe health & legal risk | Explicit timestamp validation (`now < safeConsumptionDeadline` and `now < latestPickupTime`) on every read, price quote, cart, checkout, and claim; never rely on DynamoDB TTL. |
| **Duplicate payment webhooks creating duplicate orders** | Double charge / double stock deduction | Idempotency key on `PaymentWebhookEvents` and `Orders` (`webhookEventId` uniqueness check inside transaction). |
| **Privilege escalation** | User registers as `ADMIN` | Public signup strictly restricts roles to non-admin roles (`CUSTOMER` default; partner roles start in `PENDING_VERIFICATION` until Admin approval; `ADMIN` cannot be self-assigned). |
| **Double counting impact metrics** | Inflated sustainability numbers | Impact records written idempotently only upon terminal fulfillment (`DELIVERED`, `COLLECTED`, `DONATION_COLLECTED`) keyed by `orderId` or `claimId`. |
| **Accidental paid AWS deployment** | Unexpected cloud bill | SAM template parameterized; local mode works 100% locally; deployment instructions include cost estimates and explicit confirmation warning. |
