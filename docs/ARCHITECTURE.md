# FeastSave – System Architecture & AWS Configuration Plan

## 1. Recommended System Architecture

FeastSave follows a **modular monolith backend** (Node.js + TypeScript + Express.js) deployable cleanly to **AWS Lambda + Amazon API Gateway** via `serverless-http` / AWS SAM, paired with a **React + Vite + TypeScript + Tailwind CSS** SPA hosted on **AWS Amplify**, an optional **Python FastAPI ML microservice** for surplus forecasting, and **Amazon DynamoDB** as the single-table / multi-entity transactional data store.

```mermaid
flowchart TB
  User["Customers, Sellers, Organizers, Drivers, NGOs, Admins"] --> Amplify["AWS Amplify (React + Vite + Tailwind + RTK)"]
  Amplify -->|HTTPS REST /api/v1| APIGW["Amazon API Gateway"]
  APIGW --> Lambda["AWS Lambda (Node.js / Express Modular API)"]
  Lambda -->|TransactWriteItems / Conditional Writes| DDB["Amazon DynamoDB (FeastSaveMain Table + GSIs)"]
  Lambda -->|Presigned URLs| S3["Amazon S3 (Food Images & FSSAI Docs)"]
  Lambda -->|JWT Validation| Cognito["Amazon Cognito User Pools"]
  Lambda -->|Async Events| SQS["Amazon SQS (Notifications & Impact Aggregation)"]
  EB["Amazon EventBridge (15-min Schedule)"] -->|Dynamic Pricing & Sell-to-Donate Trigger| Lambda
  Lambda -->|Routing & Travel Estimates| Loc["Amazon Location Service"]
  Lambda -->|Forecasting Request| ML["Python FastAPI ML Service (XGBoost/Scikit-learn)"]
  Lambda -->|Logs & Metrics| CW["Amazon CloudWatch"]
```

### Why Modular Monolith for MVP?
- Avoids distributed transaction complexity across microservices while enforcing strict module boundaries (`auth`, `listings`, `pricing`, `inventory`, `orders`, `delivery`, `takeaway`, `donations`, `foodSafety`, `analytics`, `admin`).
- Enables atomic DynamoDB transactions across inventory, orders, pickup tokens, and audit logs in one repository layer.
- Compiles into a single AWS Lambda handler for serverless scaling or runs as a standard Node HTTP server locally.

---

## 2. Backend Module Architecture

```
backend/src/
├── config/           # Environment validation, constants, food safety conversion factors
├── db/               # Repository abstraction: DynamoDB AWS SDK v3 + Local Transactional Store
├── middleware/       # Auth (JWT), RBAC, Error handler, Request ID, Rate limiter, Idempotency
├── modules/
│   ├── auth/         # Register, login, JWT issue/verify, Cognito adapter
│   ├── users/        # Profile, saved addresses, preferences
│   ├── restaurants/  # Restaurant CRUD, branches, verification status, open/close
│   ├── menus/        # Regular menu items & customizations
│   ├── listings/     # Surplus listings, food batches, search & filtering
│   ├── pricing/      # Dynamic pricing engine + PriceHistory audit
│   ├── inventory/    # Atomic reservations, stock deduction, stock release
│   ├── festivals/    # Events, guest/surplus calculator, festival marketplace
│   ├── cart/         # Server-validated cart & checkout quote
│   ├── orders/       # State machine, order creation, cancellation, refunds
│   ├── delivery/     # Deadline-aware feasibility engine, driver dispatch, OTPs
│   ├── takeaway/     # Single-use QR/OTP generation & atomic verification
│   ├── donations/    # Sell-to-donate matching engine, NGO claims, QR collection
│   ├── foodSafety/   # Batch traceability, recalls, safety complaints
│   ├── payments/     # Simulated Razorpay + HMAC webhook verification
│   ├── notifications/# In-app & async notification dispatch
│   ├── analytics/    # Impact calculation (zero double-counting) & dashboards
│   └── admin/        # Approvals, moderation, coupons, audit logs
└── shared/           # Custom errors, geo distance, time helpers, OpenAPI spec
```

---

## 3. AWS Service Configuration Plan & Estimated Costs

| AWS Service | Purpose in FeastSave | MVP / Free-Tier Strategy | Est. Monthly Cost (Hackathon / Dev) |
|---|---|---|---|
| **AWS Amplify** | React SPA hosting & CI/CD | Free Tier (1,000 build mins, 15 GB served) | \$0.00 |
| **Amazon API Gateway** | HTTP/REST API routing (`/api/v1/*`) | HTTP API Free Tier (1M calls/mo for 12 mos) | \$0.00 |
| **AWS Lambda** | Serverless Express API & EventBridge workers | Free Tier (1M requests + 400k GB-sec/mo) | \$0.00 |
| **Amazon DynamoDB** | Core transactional database (`PAY_PER_REQUEST`) | Free Tier (25 GB storage, 25 WCU/RCU equiv) | \$0.00 |
| **Amazon S3** | Private bucket for FSSAI docs, public/presigned food images | Free Tier (5 GB storage, 20k GETs) | \$0.00 |
| **Amazon Cognito** | Identity & JWT auth (with local fallback) | Free Tier (up to 50,000 MAUs) | \$0.00 |
| **Amazon EventBridge** | 15-min scheduled pricing refresh & sell-to-donate check | Free for AWS service & custom schedule invocations | \$0.00 |
| **Amazon SQS / SNS** | Async notification queue & alerts | Free Tier (1M SQS requests) | \$0.00 |
| **Amazon Location Service** | Distance matrix / route estimation | Free Tier for initial requests; local Haversine fallback | \$0.00 – \$1.00 |
| **Amazon CloudWatch** | Structured JSON logs & alarms | Free Tier (5 GB log ingestion) | \$0.00 |

> **Deployment Safety Rule:** No paid AWS resources are deployed automatically. Infrastructure is defined cleanly in `infrastructure/template.yaml` (AWS SAM), and the entire application runs locally in full fidelity without AWS credentials.

---

## 4. Required Environment Variables

| Variable | Description | Example / Default |
|---|---|---|
| `NODE_ENV` | Runtime environment | `development` / `production` |
| `PORT` | Backend HTTP port | `4000` |
| `DB_MODE` | `local` (transactional JSON store) or `dynamodb` | `local` |
| `DYNAMODB_TABLE_NAME` | DynamoDB table name | `FeastSaveMain` |
| `AWS_REGION` | AWS region (Mumbai recommended for India) | `ap-south-1` |
| `AUTH_MODE` | `local` (HMAC JWT) or `cognito` | `local` |
| `JWT_SECRET` | Signing secret for local JWTs (never commit prod secret) | `dev-change-me-in-production` |
| `COGNITO_USER_POOL_ID` | Cognito Pool ID (when `AUTH_MODE=cognito`) | `""` |
| `COGNITO_CLIENT_ID` | Cognito App Client ID | `""` |
| `RAZORPAY_KEY_ID` | Razorpay Test Key ID (simulated locally) | `rzp_test_placeholder` |
| `RAZORPAY_WEBHOOK_SECRET` | HMAC secret for payment webhook signature check | `whsec_dev_placeholder` |
| `S3_BUCKET_NAME` | S3 bucket for media & documents | `feastsave-media-dev` |
| `ML_SERVICE_URL` | FastAPI ML forecasting endpoint | `http://localhost:8000` |
| `CORS_ORIGIN` | Allowed frontend origin | `http://localhost:5173` |
