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

## Mapbox Setup & Geospatial Intelligence

FeastSave uses **Mapbox GL JS**, **Mapbox Geocoding**, **Directions**, **Matrix**, **Isochrone**, and **Optimization APIs** (with automatic offline/rate-limit Pune road fallbacks clearly labeled as simulated estimates).

### 1. Environment Variables
- **Frontend (`frontend/.env`):** `VITE_MAPBOX_ACCESS_TOKEN=pk.your_public_token`
  - Configure **URL restrictions** in your Mapbox Account Dashboard (`http://localhost:5173/*` and your production Amplify domain).
  - Use a **public token (`pk.*`)** with read-only `styles:tiles`, `styles:read`, `fonts:read`, and `geocoding:read` scopes.
- **Backend (`backend/.env`):** `MAPBOX_ACCESS_TOKEN=your_server_side_mapbox_token`
  - Keep secret (`sk.*`) or server-side tokens strictly on the backend; never expose secret tokens to client bundles or commit `.env` files to GitHub.

### 2. Cost Control & Geospatial Architecture
- Debounced address search (minimum 3 characters, 280 ms debounce) with request cancellation (`AbortController`).
- Straight-line distance (`haversineDistanceKm` + DynamoDB `GSI_GEO` geohash prefix + `[lng, lat]` GeoJSON `Point`) used for initial candidate shortlisting; **Mapbox Matrix API** runs only on top shortlisted NGO/restaurant candidates and caches results server-side with TTL.
- Safety-first delivery routing: `optimizeDeliveryStops` prioritizes earliest `safeConsumptionDeadline` / `latestPickupTime` before minimizing travel distance.

### 3. New & Extended Geospatial Endpoints (`/api/v1`)
- `GET /geo/nearby-restaurants` — Geospatial radius & viewport-bounds restaurant/festival/bakery discovery
- `GET /geo/festivals` — Event-filtered geographical festival food discovery
- `POST /geo/route` — Mapbox Directions road route & alternative polylines
- `POST /geo/optimize-route` — Safety-deadline-prioritized multi-stop optimization
- `GET /geo/isochrone/:restaurantId` — Delivery travel-time polygon & coverage metadata
- `PATCH /restaurants/:id/location` — Owner-verified location pin & delivery radius/area coverage
- `GET /restaurants/:id/nearby-insights` — Privacy-preserving NGO meal needs & aggregated locality demand
- `GET /ngo/nearby-donations` — Shortlisted NGO food donations with Matrix road travel feasibility
- `GET /admin/geo-analytics` — Admin-only aggregated GeoJSON & heatmap analytics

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
