export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'FeastSave API',
    version: '1.0.0',
    description:
      'FeastSave – Intelligent Food Commerce, Surplus Rescue, Festival Redistribution, Dynamic Pricing & NGO Donation Platform API.',
  },
  servers: [{ url: '/api/v1' }],
  paths: {
    '/health': { get: { summary: 'Health check', responses: { '200': { description: 'OK' } } } },
    '/auth/register': { post: { summary: 'Register user (Admin role prohibited)', responses: { '201': { description: 'Created' } } } },
    '/auth/login': { post: { summary: 'Login and get JWT', responses: { '200': { description: 'OK' } } } },
    '/listings': {
      get: { summary: 'Discover active non-expired non-recalled listings', responses: { '200': { description: 'OK' } } },
      post: { summary: 'Create surplus listing with FoodBatch safety traceability', responses: { '201': { description: 'Created' } } },
    },
    '/listings/{id}/recall': { post: { summary: 'Trigger food safety recall', responses: { '200': { description: 'Recalled' } } } },
    '/orders/quote': { post: { summary: 'Compute dynamic price & deadline-aware delivery/takeaway feasibility', responses: { '200': { description: 'Quote' } } } },
    '/orders': { post: { summary: 'Idempotent atomic order creation & inventory reservation', responses: { '201': { description: 'Created' } } } },
    '/orders/{id}/cancel': { post: { summary: 'Cancel order & release stock', responses: { '200': { description: 'Cancelled' } } } },
    '/takeaway/verify': { post: { summary: 'Verify single-use takeaway QR/OTP', responses: { '200': { description: 'Collected' } } } },
    '/delivery/{id}/accept': { post: { summary: 'Delivery partner accepts job', responses: { '200': { description: 'Assigned' } } } },
    '/donations/sell-to-donate/run': { post: { summary: 'Run automated Sell-to-Donate NGO matching', responses: { '200': { description: 'Matched' } } } },
    '/donations/{listingId}/claim': { post: { summary: 'Verified NGO atomically claims donation', responses: { '201': { description: 'Claimed' } } } },
    '/payments/webhook': { post: { summary: 'Idempotent Razorpay simulated HMAC webhook', responses: { '200': { description: 'Processed' } } } },
    '/analytics/impact': { get: { summary: 'Sustainability & impact analytics (measured vs estimated)', responses: { '200': { description: 'OK' } } } },
  },
};
