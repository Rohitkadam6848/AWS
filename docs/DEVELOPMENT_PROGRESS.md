# FeastSave – Development Progress Log

## Completed (Phase 0 & Phase 1 AWS Winter Hacks MVP)
- **Planning & Architecture Docs (`docs/`):** Complete architecture, DynamoDB single-table access patterns, OpenAPI/REST contracts, security, food safety, deployment, roadmap, and 3-minute Christmas demo script.
- **Backend (`backend/`):** Express + TypeScript modular API with AWS Lambda + EventBridge handler, dual-mode transactional DB store + AWS SDK v3 DynamoDB `TransactWriteCommand` adapter, JWT auth & RBAC, dynamic pricing engine, deadline-aware delivery feasibility, single-use Takeaway QR/OTP, delivery partner workflow, NGO Sell-to-Donate engine, food safety recall, idempotent simulated Razorpay webhooks, and zero-double-counting impact analytics.
- **Frontend (`frontend/`):** React + Vite + TypeScript + Tailwind CSS (`#15803D` Forest Green & `#F97316` Warm Orange) + Redux Toolkit + Recharts + QRCode.react covering Home, Surplus Rescue Marketplace, Regular Food, Festivals, Listing Details, Cart/Checkout, Orders & Takeaway QR, Impact Dashboard, and all 5 role dashboards.
- **ML Service (`ml-service/`):** Python FastAPI + Scikit-learn Gradient Boosting surplus forecasting baseline on clearly labeled synthetic Pune data with MAE/RMSE metrics (plus built-in backend fallback).
- **Infrastructure (`infrastructure/template.yaml` & `.github/workflows/ci.yml`):** AWS SAM template (DynamoDB, S3, Cognito, API Gateway, Lambda, EventBridge) and GitHub Actions CI workflow.
- **Automated Tests:** All 20 mandatory functional/concurrency/safety test scenarios + end-to-end Christmas 100-Meal Hackathon Demo test.

## Architecture Decisions
1. **Dual-Mode Transactional Repository:** Serialized in-process/JSON transactional store paired with AWS SDK v3 DynamoDB `TransactWriteCommand` adapter so concurrency & safety guarantees run identically in local tests and AWS Lambda.
2. **Authoritative Server-Side Pricing & Feasibility:** Dynamic prices and delivery feasibility are always recomputed and locked on the backend during `POST /orders`.
3. **Zero Double-Counting Impact Accounting:** Deterministic keys (`IMPACT#ORDER#<id>` and `IMPACT#DONATION#<id>`) written only on terminal fulfillment (`DELIVERED`, `COLLECTED`).
