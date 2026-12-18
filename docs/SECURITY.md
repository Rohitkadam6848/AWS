# FeastSave – Security Architecture

1. **Authentication & Password Storage:**
   - Passwords hashed with Node `crypto.scrypt` + per-user 16-byte random salt and timing-safe comparison (`crypto.timingSafeEqual`).
   - JWTs signed with HMAC-SHA256 (local mode) or verified against Amazon Cognito JWKS (AWS mode).
2. **RBAC & Resource Ownership:**
   - Public registration strictly forbids `ADMIN` role assignment (`403 Forbidden`).
   - Partner roles default to `PENDING_VERIFICATION` until approved by an `ADMIN`.
   - Every mutating endpoint validates role AND ownership (`sellerId`, `customerId`, `organizerId`, `ngoId`, `partnerId`).
3. **Input Validation & Sanitization:**
   - All request bodies, params, and queries validated via `zod` schemas.
   - Express `helmet` security headers, CORS origin whitelist, and per-IP rate limiting.
4. **Payment & Webhook Integrity:**
   - No raw credit card data is ever accepted or stored.
   - Razorpay webhook endpoint validates `x-razorpay-signature` via HMAC-SHA256 and enforces idempotent `webhookEventId` processing.
5. **Concurrency & Replay Protection:**
   - Order creation requires/supports `Idempotency-Key` to prevent duplicate charges/orders.
   - Pickup QR/OTP tokens are cryptographically random, single-use, and atomically marked `used = true`.
6. **Auditability & Redaction:**
   - Sensitive fields (`passwordHash`, tokens, webhook secrets) are stripped from API responses and structured logs.
   - Admin approvals, recalls, and order status transitions emit immutable `AuditLog` entries.
7. **Notification & Socket.IO Session Isolation:**
   - Every notification is keyed to an explicit server-derived `recipientUserId` from the verified JWT; cross-user reads/updates/deletes return `403`.
   - Socket.IO handshakes require a valid JWT and auto-join only `user:<authenticatedUserId>`; logout and account switching disconnect the active socket and clear Redux notification caches.
   - Private NGO beneficiary counts/addresses are sanitized when exposing requests to sellers.
