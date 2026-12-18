import dotenv from 'dotenv';

dotenv.config();

export const config = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 4000),
  dbMode: (process.env.DB_MODE || 'local') as 'local' | 'dynamodb',
  dynamoTableName: process.env.DYNAMODB_TABLE_NAME || 'FeastSaveMain',
  awsRegion: process.env.AWS_REGION || 'ap-south-1',
  authMode: (process.env.AUTH_MODE || 'local') as 'local' | 'cognito',
  jwtSecret: process.env.JWT_SECRET || 'feastsave-dev-secret-change-in-production',
  jwtExpiresInSeconds: Number(process.env.JWT_EXPIRES_IN_SECONDS || 86400 * 7),
  cognitoUserPoolId: process.env.COGNITO_USER_POOL_ID || '',
  cognitoClientId: process.env.COGNITO_CLIENT_ID || '',
  razorpayKeyId: process.env.RAZORPAY_KEY_ID || 'rzp_test_feastsave_demo',
  razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || 'whsec_feastsave_demo_secret',
  s3BucketName: process.env.S3_BUCKET_NAME || 'feastsave-media-dev',
  mlServiceUrl: process.env.ML_SERVICE_URL || 'http://localhost:8000',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  localDbPath: process.env.LOCAL_DB_PATH || '',
  ai: {
    provider: (process.env.AI_PROVIDER || 'bedrock') as 'bedrock' | 'fallback',
    bedrockModelId: process.env.BEDROCK_MODEL_ID || 'anthropic.claude-3-5-sonnet-20240620-v1:0',
    bedrockRegion: process.env.BEDROCK_REGION || process.env.AWS_REGION || 'ap-south-1',
    enableBedrock: process.env.ENABLE_BEDROCK === 'true',
  },
  locationService: {
    routeCalculatorName: process.env.AWS_LOCATION_ROUTE_CALCULATOR || '',
    placeIndexName: process.env.AWS_LOCATION_PLACE_INDEX || '',
  },
  mapbox: {
    accessToken: process.env.MAPBOX_ACCESS_TOKEN || '',
    apiBaseUrl: 'https://api.mapbox.com',
    requestTimeoutMs: Number(process.env.MAPBOX_TIMEOUT_MS || 4500),
    cacheTtlMs: Number(process.env.MAPBOX_CACHE_TTL_MS || 5 * 60 * 1000),
  },
  chat: {
    postCompletionWindowMinutes: Number(process.env.CHAT_POST_COMPLETION_MINUTES || 60),
    maxMessageLength: 1000,
    maxAttachmentBytes: 5 * 1024 * 1024,
  },
  support: {
    maxEvidenceBytes: 5 * 1024 * 1024,
    allowedEvidenceMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
  },
  // Documented environmental impact conversion factors (estimated, clearly labeled)
  impactFactors: {
    avgMealWeightKg: 0.45, // Estimated average meal portion weight in kg
    co2ePerKgFoodWaste: 2.5, // FAO-aligned estimate: ~2.5 kg CO2e per kg avoided food waste
  },
  // Delivery safety buffer and speed assumptions for Pune
  delivery: {
    avgSpeedKmh: 22,
    trafficUncertaintyFactor: 1.2,
    defaultSafetyBufferMinutes: 15,
    driverArrivalMinutes: 8,
    baseFeeInr: 25,
    perKmFeeInr: 8,
  },
};
