# FeastSave — UI/UX, Live Delivery Tracking, Real-Time Chat & AI Support Improvement Plan

## 1. Repository Inspection Summary

### Existing Working Features (Verified)
- **Backend Core (`backend/src/`):** Express + TypeScript modular API (`/api/v1`) with AWS Lambda entrypoint (`handlers/lambda.ts`), dual-mode transactional DB (`db/localStore.ts` & `db/dynamoAdapter.ts`), JWT auth + scrypt hashing (`modules/auth/`), 6-role RBAC middleware (`middleware/auth.ts`), rule-based Dynamic Pricing Engine (`modules/pricing/`), Deadline-Aware Delivery Feasibility (`modules/delivery/delivery.feasibility.ts`), Atomic Order Creation & State Machine (`modules/orders/`), Single-use Takeaway QR/OTP (`modules/takeaway/`), NGO Sell-to-Donate Engine (`modules/donations/`), Food Safety Batch Recall (`modules/foodSafety/`), Simulated Razorpay HMAC Webhooks (`modules/payments/`), and Once-Only Impact Analytics (`modules/analytics/`).
- **Frontend Core (`frontend/src/`):** React 18 + Vite + TypeScript + Tailwind CSS + Redux Toolkit with Home, Surplus Marketplace, Regular Food, Festivals, Listing Details, Cart/Checkout, Orders, Impact, Login/Register, and 5 role dashboards.
- **ML & Infra:** Python FastAPI synthetic surplus forecasting service (`ml-service/`) and AWS SAM template (`infrastructure/template.yaml`).

### Current UI/UX & Functional Gaps Identified
1. **Navbar Wrapping:** On desktop widths, long user role text + links cause wrapping onto a second row; lacks compact notifications bell dropdown, favorites shortcut, search icon trigger, profile dropdown menu, and mobile bottom navigation bar.
2. **Homepage Visuals & Structure:** Hero lacks a balanced 2-column food photography showcase; missing food category image carousel ("What's on your mind?"), How FeastSave Works, Partner CTA, and clear separation between customer-friendly festival messaging and technical hackathon demo (`/showcase`).
3. **Icons Consistency:** Uses `lucide-react` exclusively; upgrade calls for `react-icons` (`fi`, `lu`, `hi2`, etc.) across all navigation, cards, tracking, chat, and support UIs.
4. **Food Cards & Restaurant Detail Pages:** Need unified `FoodCard` with favorite toggle, savings badge, live countdown, delivery/takeaway tags, and inline +/- cart quantity controls; restaurant detail page needs dedicated `/restaurants/:id` route with cover banner, FSSAI safety badge, menu search, dietary filters, and sticky cart summary.
5. **Marketplace Filtering:** Needs recent/popular searches, price/discount/rating/distance filters, and removable active filter chips.
6. **Live Delivery Tracking:** Currently no real-time GPS coordinate store, no Socket.IO transport, no interactive map (`Leaflet`/OSM + Amazon Location Service adapter), and no continuous deadline-aware safety monitoring on live coordinates.
7. **Real-Time Customer ↔ Delivery Partner Chat:** No `Conversations` or `Messages` persistence, no authenticated Socket.IO rooms, no typing/read-receipts/quick-replies/image attachments, and no reassignment access revocation.
8. **AI Customer Support ("FeastSave Assist"):** No Bedrock/rule-based tool-calling support assistant, no `SupportTickets`/`SupportMessages`/`ComplaintEvidence`/`RefundRequests` models, no S3 presigned/local private evidence upload, and no Admin Support or Restaurant Complaint dashboards.

---

## 2. Database & API Extensions

### New Database Entities (`backend/src/types/domain.ts` & `localStore.ts`)
- `DeliveryLocationRecord` (coordinate history, speed, heading, accuracy, timestamp, stale detection)
- `Conversation` (`id`, `orderId`, `customerId`, `deliveryPartnerId`, `status`, `lastMessageAt`, `closedAt`)
- `ChatMessage` (`id`, `conversationId`, `senderId`, `senderRole`, `messageType`, `content`, `attachmentUrl`, `clientMessageId`, `deliveredAt`, `readAt`)
- `SupportTicket` (`id`, `orderId`, `customerId`, `restaurantId`, `complaintCategory`, `priority`, `description`, `affectedItems`, `evidenceIds`, `aiSummary`, `status`, `resolutionType`, `requestedRefundAmount`, `approvedRefundAmount`, `restaurantResponse`, `history`)
- `SupportMessage` (`id`, `ticketId`, `senderId`, `senderType`, `content`, `createdAt`)
- `ComplaintEvidence` (`id`, `ticketId`, `customerId`, `storageKey`, `mimeType`, `sizeBytes`, `aiObservation`, `createdAt`)
- `RefundRequest` (`id`, `ticketId`, `orderId`, `paymentId`, `amount`, `reason`, `status`, `approvedBy`, `idempotencyKey`)
- `NotificationItem` extended with real-time Socket.IO push & mark-as-read APIs.

### New / Extended `/api/v1` Endpoints
- **Tracking:** `GET /orders/:orderId/tracking`, `POST /deliveries/:deliveryId/location`, `GET /deliveries/:deliveryId/location`, `GET /deliveries/:deliveryId/route`
- **Chat:** `GET /conversations`, `GET /conversations/:conversationId`, `GET /conversations/:conversationId/messages`, `POST /conversations/:conversationId/messages`, `PATCH /conversations/:conversationId/read`
- **AI Support & Resolutions:** `POST /support/assistant/chat`, `GET /support/assistant/history`, `GET /support/orders`, `POST /support/tickets`, `GET /support/tickets`, `GET /support/tickets/:ticketId`, `POST /support/tickets/:ticketId/messages`, `POST /support/tickets/:ticketId/evidence`, `POST /support/tickets/:ticketId/escalate`, `POST /support/tickets/:ticketId/refund-request`, `POST /support/tickets/:ticketId/replacement-request`, `POST /admin/support/tickets/:ticketId/resolve`, `GET /refunds/:refundId`, `POST /seller/support/tickets/:ticketId/respond`
- **Notifications:** `PATCH /notifications/:id/read`, `PATCH /notifications/read-all`

---

## 3. Real-Time, AI & Security Architecture
- **Real-Time Abstraction (`backend/src/realtime/socketServer.ts`):** Socket.IO attached to the Node HTTP server locally (with JWT handshake authentication, room authorization for `order:<id>` and `conv:<id>`, rate limiting, duplicate `clientMessageId` prevention, and AWS API Gateway WebSocket adapter hooks in `infrastructure/template.yaml`).
- **Map & Routing (`frontend/src/components/DeliveryMap.tsx` + backend route builder):** Interactive Leaflet + OpenStreetMap map with Amazon Location Service adapter interface and clearly labeled Pune road-waypoint simulation fallback when no AWS Location credentials are present.
- **FeastSave Assist (`backend/src/modules/support/assistant.service.ts`):** Provider abstraction supporting Amazon Bedrock (`@aws-sdk/client-bedrock-runtime`) with a deterministic tool-backed rule engine fallback. All customer input is treated as untrusted; every tool enforces `req.user.id` ownership, Zod validation, prompt-injection safeguards, and deterministic refund/replacement policy validation.
- **AWS Deployment Rule:** Do **not** deploy paid AWS resources automatically; update `infrastructure/template.yaml` and `.env.example` so the user can deploy later.

---

## 4. Implementation Priorities
1. Dependencies (`react-icons`, `socket.io`, `socket.io-client`, `leaflet`, `@aws-sdk/client-bedrock-runtime`) & Type/Store extensions.
2. Backend Real-Time Tracking, GPS Validation, Deadline Monitor & Socket.IO Chat.
3. Backend AI Support ("FeastSave Assist"), Evidence Upload, Tickets & Idempotent Policy Refunds.
4. Frontend Navbar, Mobile Bottom Nav, Homepage, Categories, `FoodCard`, Restaurant Profile, Marketplace Filters, `/showcase` Demo Page, and Checkout improvements.
5. Frontend Live Tracking Map Page, Real-Time Chat Drawer, FeastSave Assist Drawer/Page, Notifications Bell, and Upgraded Dashboards (Restaurant, Delivery, NGO, Festival, Admin Support, Customer Profile).
6. Comprehensive Vitest test suite covering UI, tracking, chat, AI support/security, refunds, and regression tests.
