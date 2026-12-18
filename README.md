# FeastSave — Intelligent Food Commerce, Surplus Rescue & Sustainable Delivery Platform

**Tagline:** Save Food. Save Money. Celebrate Responsibly.  
**Target Market:** India (Pune launch focus)  
**Built for:** AWS Winter Hacks (including the 100-Meal Christmas Surplus Rescue Demo)

---

## Implemented vs. Simulated vs. Planned

| Capability | Status | Details |
|---|---|---|
| **Auth & RBAC (6 Roles)** | Implemented | JWT auth (`scrypt` + HMAC-SHA256 locally, Cognito adapter ready), strict RBAC & ownership checks, Admin verification queue |
| **Marketplace & Regular Ordering** | Implemented | Unified React + Tailwind + Redux Toolkit marketplace for Surplus, Festival, Surprise Boxes, and Regular Restaurant Menus |
| **Dynamic Pricing Engine** | Implemented | Time-decay, surplus-ratio, demand, and festival-aware pricing respecting `minSellingPrice` with `PriceHistory` audit trail |
| **Concurrency-Safe Inventory** | Implemented | Serializable atomic reservations, idempotent order creation (`Idempotency-Key`), cancellation stock release, DynamoDB `TransactWriteItems` adapter |
| **Deadline-Aware Delivery & Takeaway QR/OTP** | Implemented | Prep + travel + safety buffer check against `safeConsumptionDeadline`, single-use backend-validated QR/OTP tokens, Delivery Partner OTP workflow |
| **Sell-to-Donate & NGO Redistribution** | Implemented | Verified NGO ranking, atomic donation claims, QR collection verification, instant batch recall blocking |
| **Sustainability & Impact Dashboard** | Implemented | Deterministic once-only ledger (`IMPACT#ORDER#<id>` / `IMPACT#DONATION#<id>`), measured vs. estimated metrics clearly separated |
| **Payments / GPS / ML Sidecar** | Simulated / Demo | Simulated Razorpay + HMAC-SHA256 webhook verification, Pune Haversine routing, Python FastAPI Gradient Boosting model on clearly labeled synthetic data (with statistical fallback) |
| **Production Rollout** | Planned | Live Razorpay credentials, Amazon Location Service routing, multi-city expansion, SageMaker training pipeline |

---

## Quick Start (Local Zero-Cost Mode)

### 1. Backend API
```bash
cd backend
npm install
npm run seed
npm run dev
# API runs on http://localhost:4000/api/v1
# OpenAPI spec: http://localhost:4000/api/v1/docs/openapi.json
```

### 2. Frontend App
```bash
cd frontend
npm install
npm run dev
# App runs on http://localhost:5173
```

### 3. Optional Python ML Forecasting Service
```bash
cd ml-service
pip install -r requirements.txt
uvicorn app:app --reload --port 8000
```

---

## Demo Accounts (Password: `FeastSave@2026`)
- **Customer:** `aarav@feastsave.in`
- **Restaurant Partner:** `seller@feastsave.in`
- **Christmas Festival Organizer:** `christmas@feastsave.in`
- **Delivery Partner:** `driver@feastsave.in`
- **NGO Partner (Hope Foundation Pune):** `ngo@feastsave.in`
- **Admin:** `admin@feastsave.in`

---

## Documentation
- [Project Overview](docs/PROJECT_OVERVIEW.md)
- [Functional Requirements & Roles](docs/REQUIREMENTS.md)
- [System Architecture & AWS Costs](docs/ARCHITECTURE.md)
- [Database Design & Access Patterns](docs/DATABASE_DESIGN.md)
- [REST API Documentation](docs/API_DOCUMENTATION.md)
- [Food Safety & Traceability](docs/FOOD_SAFETY.md)
- [Security Architecture](docs/SECURITY.md)
- [Deployment Guide (AWS SAM & Amplify)](docs/DEPLOYMENT.md)
- [3-Minute Hackathon Demo Script](docs/DEMO_SCRIPT.md)
- [Development Progress](docs/DEVELOPMENT_PROGRESS.md)
