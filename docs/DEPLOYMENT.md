# FeastSave – Deployment & AWS Setup Guide

## Local Development (Zero AWS Cost)

### 1. Backend
```bash
cd backend
npm install
npm run seed   # Optional: persists initial Pune & Christmas demo seed data
npm run dev    # Starts API at http://localhost:4000
```

### 2. Frontend
```bash
cd frontend
npm install
npm run dev    # Starts Vite app at http://localhost:5173
```

### 3. ML Forecasting Service (Optional Python Service)
```bash
cd ml-service
pip install -r requirements.txt
uvicorn app:app --reload --port 8000
```
> Note: If the Python ML service is not running, the backend automatically uses its built-in statistical baseline fallback and labels the response accordingly.

---

## AWS Deployment (SAM + Amplify)

> **Important:** Review the estimated AWS costs in `docs/ARCHITECTURE.md` before deploying. Do not deploy to a live AWS account without confirming your AWS CLI profile and budget alerts.

### Prerequisites
- AWS CLI v2 configured (`aws configure`)
- AWS SAM CLI installed
- Node.js 20+

### Deploy Backend & DynamoDB via AWS SAM
```bash
cd backend
npm run build
cd ../infrastructure
sam build
sam deploy --guided
```
Set environment variables on the Lambda function / Amplify app:
- `DB_MODE=dynamodb`
- `DYNAMODB_TABLE_NAME=FeastSaveMain`
- `AUTH_MODE=cognito` (or `local` with strong `JWT_SECRET` in AWS Secrets Manager)
- `VITE_API_BASE_URL=<API Gateway Invoke URL>/api/v1`

### Deploy Frontend via AWS Amplify
Connect your GitHub repository to AWS Amplify Hosting with root directory `frontend/`, build command `npm ci && npm run build`, and output directory `dist`.
