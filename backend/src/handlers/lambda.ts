import serverless from 'serverless-http';
import { createApp } from '../app.js';
import { dbStore } from '../db/localStore.js';
import { seedDatabase } from '../db/seedData.js';
import { runSellToDonateEngine } from '../modules/donations/donations.service.js';
import { reconcileExpiredRequestsAndOffers } from '../modules/ngoRequests/ngoRequests.service.js';
import { applyDynamicPricingToListing } from '../modules/pricing/pricing.service.js';

seedDatabase(false);
const app = createApp();
const httpHandler = serverless(app);

/**
 * Unified AWS Lambda entrypoint supporting both API Gateway HTTP events
 * and EventBridge scheduled dynamic pricing + sell-to-donate triggers.
 */
export const handler = async (event: Record<string, unknown>, context: Record<string, unknown>) => {
  if (event && event.source === 'aws.events' && event.action === 'reprice-and-donate') {
    dbStore.runTransaction((draft) => {
      for (const listing of Object.values(draft.listings)) {
        if (listing.status === 'ACTIVE') {
          applyDynamicPricingToListing(listing, 0.45);
        }
      }
    });
    const donationResult = runSellToDonateEngine();
    const reconciled = reconcileExpiredRequestsAndOffers();
    return { statusCode: 200, body: JSON.stringify({ repriced: true, donationResult, reconciled }) };
  }

  return httpHandler(event, context);
};
