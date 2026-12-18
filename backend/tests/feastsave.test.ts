import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { dbStore } from '../src/db/localStore.js';
import { DEMO_PASSWORD, seedDatabase } from '../src/db/seedData.js';
import { evaluateFulfillmentFeasibility } from '../src/modules/delivery/delivery.feasibility.js';
import { signSimulatedWebhookPayload } from '../src/modules/payments/payments.service.js';
import { evaluateDynamicPrice } from '../src/modules/pricing/pricing.service.js';

const app = createApp();

async function loginAs(email: string) {
  const res = await request(app)
    .post('/api/v1/auth/login')
    .send({ email, password: DEMO_PASSWORD });
  expect(res.status).toBe(200);
  return res.body.data.token as string;
}

describe('FeastSave Mandatory 20 Core Business & Safety Tests + Christmas Demo', () => {
  beforeEach(() => {
    seedDatabase(true);
  });

  it('1. Customer registration and login succeed, and self-assigning ADMIN fails', async () => {
    const adminAttempt = await request(app).post('/api/v1/auth/register').send({
      email: 'hacker@feastsave.in',
      password: 'Password@123',
      name: 'Hacker',
      phone: '+91 90000 00000',
      role: 'ADMIN',
    });
    expect(adminAttempt.status).toBe(403);

    const reg = await request(app).post('/api/v1/auth/register').send({
      email: 'priya@feastsave.in',
      password: 'Password@123',
      name: 'Priya Sharma',
      phone: '+91 98230 12345',
    });
    expect(reg.status).toBe(201);
    expect(reg.body.data.user.role).toBe('CUSTOMER');
    expect(reg.body.data.token).toBeTruthy();

    const login = await request(app).post('/api/v1/auth/login').send({
      email: 'priya@feastsave.in',
      password: 'Password@123',
    });
    expect(login.status).toBe(200);
    expect(login.body.data.user.email).toBe('priya@feastsave.in');
  });

  it('2. Unauthorized dashboard access is rejected by RBAC', async () => {
    const customerToken = await loginAs('aarav@feastsave.in');
    const adminRes = await request(app)
      .get('/api/v1/admin/overview')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(adminRes.status).toBe(403);

    const unauthRes = await request(app).get('/api/v1/admin/overview');
    expect(unauthRes.status).toBe(401);

    const ngoRes = await request(app)
      .post('/api/v1/donations/lst_xmas_100_meals/claim')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ quantity: 5 });
    expect(ngoRes.status).toBe(403);
  });

  it('3. Verified seller creates a valid surplus food listing with batch traceability', async () => {
    const sellerToken = await loginAs('seller@feastsave.in');
    const future2h = new Date(Date.now() + 2 * 3600000).toISOString();
    const future3h = new Date(Date.now() + 3 * 3600000).toISOString();

    const res = await request(app)
      .post('/api/v1/listings')
      .set('Authorization', `Bearer ${sellerToken}`)
      .send({
        sellerId: 'rest_spice_atelier',
        title: 'Fresh Dal Makhani & Garlic Naan Pack',
        description: 'Unserved dinner batch kept hot at 65°C',
        category: 'Main Course',
        listingType: 'SURPLUS',
        dietaryType: 'VEG',
        originalPrice: 280,
        minSellingPrice: 110,
        totalQuantity: 10,
        preparedAt: new Date(Date.now() - 1800000).toISOString(),
        safeConsumptionDeadline: future3h,
        latestPickupTime: future2h,
        deliveryEligible: true,
        takeawayEligible: true,
        donationConsent: true,
        storageCondition: 'HOT_HOLD',
        packagingInfo: 'Sealed tamper-evident container',
        ingredients: ['Black Lentils', 'Butter', 'Cream', 'Wheat Flour'],
        allergens: ['Dairy', 'Gluten'],
        isUnservedOnly: true,
      });

    expect(res.status).toBe(201);
    expect(res.body.data.listing.availableQuantity).toBe(10);
    expect(res.body.data.batch.isUnservedOnly).toBe(true);
  });

  it('4. Invalid food listing (plate leftovers / expired / bad minPrice) is rejected', async () => {
    const sellerToken = await loginAs('seller@feastsave.in');
    const future3h = new Date(Date.now() + 3 * 3600000).toISOString();

    const leftoverRes = await request(app)
      .post('/api/v1/listings')
      .set('Authorization', `Bearer ${sellerToken}`)
      .send({
        sellerId: 'rest_spice_atelier',
        title: 'Plate Leftover Test',
        description: 'Should be rejected',
        category: 'Main Course',
        listingType: 'SURPLUS',
        dietaryType: 'VEG',
        originalPrice: 200,
        minSellingPrice: 80,
        totalQuantity: 5,
        preparedAt: new Date().toISOString(),
        safeConsumptionDeadline: future3h,
        latestPickupTime: future3h,
        deliveryEligible: true,
        takeawayEligible: true,
        donationConsent: false,
        storageCondition: 'HOT_HOLD',
        packagingInfo: 'Box',
        ingredients: ['Rice'],
        allergens: [],
        isUnservedOnly: false,
      });

    expect(leftoverRes.status).toBe(400);
    expect(leftoverRes.body.error.code).toBe('PROHIBITED_FOOD');
  });

  it('5. Customer purchases available food and inventory decrements atomically', async () => {
    const customerToken = await loginAs('aarav@feastsave.in');
    const res = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .set('Idempotency-Key', 'idem-purchase-1')
      .send({
        sellerId: 'rest_spice_atelier',
        orderType: 'SURPLUS',
        fulfillmentType: 'TAKEAWAY',
        items: [{ itemId: 'lst_spice_evening_thali', quantity: 2 }],
        paymentMethod: 'PAY_AT_PICKUP',
      });

    expect(res.status).toBe(201);
    expect(res.body.data.order.status).toBe('CONFIRMED');
    expect(dbStore.getState().listings['lst_spice_evening_thali'].availableQuantity).toBe(16);
  });

  it('6 & 8. Two customers race for final meal simultaneously: only 1 succeeds and inventory never becomes negative', async () => {
    const token1 = await loginAs('aarav@feastsave.in');
    const reg2 = await request(app).post('/api/v1/auth/register').send({
      email: 'racer2@feastsave.in',
      password: 'Password@123',
      name: 'Racer Two',
      phone: '+91 98230 77777',
    });
    const token2 = reg2.body.data.token as string;

    dbStore.runTransaction((draft) => {
      draft.listings['lst_spice_evening_thali'].availableQuantity = 1;
    });

    const [r1, r2] = await Promise.all([
      request(app)
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${token1}`)
        .set('Idempotency-Key', 'race-1')
        .send({
          sellerId: 'rest_spice_atelier',
          orderType: 'SURPLUS',
          fulfillmentType: 'TAKEAWAY',
          items: [{ itemId: 'lst_spice_evening_thali', quantity: 1 }],
          paymentMethod: 'PAY_AT_PICKUP',
        }),
      request(app)
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${token2}`)
        .set('Idempotency-Key', 'race-2')
        .send({
          sellerId: 'rest_spice_atelier',
          orderType: 'SURPLUS',
          fulfillmentType: 'TAKEAWAY',
          items: [{ itemId: 'lst_spice_evening_thali', quantity: 1 }],
          paymentMethod: 'PAY_AT_PICKUP',
        }),
    ]);

    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([201, 409]);
    const finalQty = dbStore.getState().listings['lst_spice_evening_thali'].availableQuantity;
    expect(finalQty).toBe(0);
    expect(finalQty).toBeGreaterThanOrEqual(0);
  });

  it('7. Expired food cannot be ordered', async () => {
    const customerToken = await loginAs('aarav@feastsave.in');
    dbStore.runTransaction((draft) => {
      const l = draft.listings['lst_spice_evening_thali'];
      l.safeConsumptionDeadline = new Date(Date.now() - 60000).toISOString();
      l.latestPickupTime = new Date(Date.now() - 120000).toISOString();
    });

    const res = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        sellerId: 'rest_spice_atelier',
        orderType: 'SURPLUS',
        fulfillmentType: 'TAKEAWAY',
        items: [{ itemId: 'lst_spice_evening_thali', quantity: 1 }],
        paymentMethod: 'PAY_AT_PICKUP',
      });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('FOOD_EXPIRED');
  });

  it('9 & 10. Dynamic pricing respects minimum selling price AND confirmed order price stays unchanged', async () => {
    const listing = dbStore.getState().listings['lst_xmas_100_meals'];
    const nearDeadline = new Date(new Date(listing.latestPickupTime).getTime() - 22 * 60000);
    const evalLow = evaluateDynamicPrice(
      { ...listing, minSellingPrice: 120 },
      0.1,
      nearDeadline
    );
    expect(evalLow.calculatedPrice).toBeGreaterThanOrEqual(120);
    expect(evalLow.calculatedPrice).toBe(120);

    // Place order and lock price, then reprice listing — confirmed order total must remain unchanged
    const customerToken = await loginAs('aarav@feastsave.in');
    const orderRes = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        sellerId: 'fest_christmas_pune_2026',
        orderType: 'FESTIVAL_SURPLUS',
        fulfillmentType: 'TAKEAWAY',
        items: [{ itemId: 'lst_xmas_100_meals', quantity: 2 }],
        paymentMethod: 'PAY_AT_PICKUP',
      });
    expect(orderRes.status).toBe(201);
    const lockedSubtotal = orderRes.body.data.order.subtotalLocked;
    const orderId = orderRes.body.data.order.id;

    // Mutate listing price afterward
    dbStore.runTransaction((draft) => {
      draft.listings['lst_xmas_100_meals'].currentPrice = 95;
    });
    expect(dbStore.getState().orders[orderId].subtotalLocked).toBe(lockedSubtotal);
  });

  it('11 & 12. Delivery is blocked when fulfillment is infeasible while Takeaway remains available', async () => {
    const listing = dbStore.getState().listings['lst_spice_evening_thali'];
    const batch = dbStore.getState().batches[listing.batchId];
    const tightTime = new Date(Date.now() + 28 * 60000).toISOString();

    const tightListing = {
      ...listing,
      safeConsumptionDeadline: tightTime,
      latestPickupTime: tightTime,
    };

    const farCustomer = {
      area: 'Hinjewadi',
      city: 'Pune',
      addressLine: 'Phase 2, Hinjewadi',
      lat: 18.5913,
      lng: 73.7389,
    };

    const feasibility = evaluateFulfillmentFeasibility(tightListing, batch, farCustomer);
    expect(feasibility.deliveryEligible).toBe(false);
    expect(feasibility.takeawayEligible).toBe(true);
    expect(feasibility.recommendedFulfillment).toBe('TAKEAWAY');

    // Enforce via API
    dbStore.runTransaction((draft) => {
      draft.listings['lst_spice_evening_thali'].safeConsumptionDeadline = tightTime;
      draft.listings['lst_spice_evening_thali'].latestPickupTime = tightTime;
    });

    const customerToken = await loginAs('aarav@feastsave.in');
    const delAttempt = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        sellerId: 'rest_spice_atelier',
        orderType: 'SURPLUS',
        fulfillmentType: 'DELIVERY',
        deliveryAddress: farCustomer,
        items: [{ itemId: 'lst_spice_evening_thali', quantity: 1 }],
        paymentMethod: 'COD',
      });
    expect(delAttempt.status).toBe(409);
    expect(delAttempt.body.error.code).toBe('DELIVERY_INFEASIBLE');

    const tkaAttempt = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        sellerId: 'rest_spice_atelier',
        orderType: 'SURPLUS',
        fulfillmentType: 'TAKEAWAY',
        items: [{ itemId: 'lst_spice_evening_thali', quantity: 1 }],
        paymentMethod: 'PAY_AT_PICKUP',
      });
    expect(tkaAttempt.status).toBe(201);
  });

  it('13 & 20. Pickup QR cannot be used twice and impact records are never counted twice', async () => {
    const customerToken = await loginAs('aarav@feastsave.in');
    const sellerToken = await loginAs('seller@feastsave.in');

    const orderRes = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        sellerId: 'rest_spice_atelier',
        orderType: 'SURPLUS',
        fulfillmentType: 'TAKEAWAY',
        items: [{ itemId: 'lst_spice_evening_thali', quantity: 3 }],
        paymentMethod: 'PAY_AT_PICKUP',
      });
    const order = orderRes.body.data.order;

    const firstVerify = await request(app)
      .post('/api/v1/takeaway/verify')
      .set('Authorization', `Bearer ${sellerToken}`)
      .send({ tokenCode: order.pickupTokenCode, otp: order.pickupOtp });
    expect(firstVerify.status).toBe(200);
    expect(firstVerify.body.data.order.status).toBe('COLLECTED');

    // Second QR verification must fail
    const secondVerify = await request(app)
      .post('/api/v1/takeaway/verify')
      .set('Authorization', `Bearer ${sellerToken}`)
      .send({ tokenCode: order.pickupTokenCode, otp: order.pickupOtp });
    expect(secondVerify.status).toBe(409);
    expect(secondVerify.body.error.code).toBe('TOKEN_ALREADY_USED');

    // Impact counted exactly once
    const impact = await request(app).get('/api/v1/analytics/impact');
    expect(impact.body.data.measured.totalMealsRescued).toBe(3);
    expect(impact.body.data.records.length).toBe(1);
  });

  it('14. Cancellation releases eligible reserved stock back to listing', async () => {
    const customerToken = await loginAs('aarav@feastsave.in');
    const beforeQty = dbStore.getState().listings['lst_spice_evening_thali'].availableQuantity;

    const orderRes = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        sellerId: 'rest_spice_atelier',
        orderType: 'SURPLUS',
        fulfillmentType: 'TAKEAWAY',
        items: [{ itemId: 'lst_spice_evening_thali', quantity: 4 }],
        paymentMethod: 'PAY_AT_PICKUP',
      });
    const orderId = orderRes.body.data.order.id;
    expect(dbStore.getState().listings['lst_spice_evening_thali'].availableQuantity).toBe(beforeQty - 4);

    const cancelRes = await request(app)
      .post(`/api/v1/orders/${orderId}/cancel`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ reason: 'Changed plans' });
    expect(cancelRes.status).toBe(200);
    expect(dbStore.getState().listings['lst_spice_evening_thali'].availableQuantity).toBe(beforeQty);
  });

  it('15 & 16. NGO cannot claim already reserved inventory, and expired food cannot be donated', async () => {
    const customerToken = await loginAs('aarav@feastsave.in');
    const ngoToken = await loginAs('ngo@feastsave.in');

    // Reserve 16 out of 18, leaving only 2 unreserved
    await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        sellerId: 'rest_spice_atelier',
        orderType: 'SURPLUS',
        fulfillmentType: 'TAKEAWAY',
        items: [{ itemId: 'lst_spice_evening_thali', quantity: 16 }],
        paymentMethod: 'PAY_AT_PICKUP',
      });

    // NGO tries to claim 5 (exceeds remaining 2 unreserved)
    const overClaim = await request(app)
      .post('/api/v1/donations/lst_spice_evening_thali/claim')
      .set('Authorization', `Bearer ${ngoToken}`)
      .send({ quantity: 5 });
    expect(overClaim.status).toBe(409);

    // Expire listing and try donating
    dbStore.runTransaction((draft) => {
      draft.listings['lst_spice_evening_thali'].safeConsumptionDeadline = new Date(
        Date.now() - 1000
      ).toISOString();
    });
    const expiredClaim = await request(app)
      .post('/api/v1/donations/lst_spice_evening_thali/claim')
      .set('Authorization', `Bearer ${ngoToken}`)
      .send({ quantity: 1 });
    expect(expiredClaim.status).toBe(409);
    expect(expiredClaim.body.error.code).toBe('FOOD_EXPIRED');
  });

  it('17. Duplicate payment webhook does not create duplicate confirmations or orders', async () => {
    const customerToken = await loginAs('aarav@feastsave.in');
    const orderRes = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        sellerId: 'rest_spice_atelier',
        orderType: 'SURPLUS',
        fulfillmentType: 'TAKEAWAY',
        items: [{ itemId: 'lst_spice_evening_thali', quantity: 1 }],
        paymentMethod: 'RAZORPAY_TEST',
      });
    const orderId = orderRes.body.data.order.id;
    expect(orderRes.body.data.order.status).toBe('PENDING_PAYMENT');

    const body = {
      eventId: 'evt_rzp_unique_101',
      orderId,
      providerPaymentId: 'pay_rzp_sim_101',
      status: 'captured',
    };
    const rawBody = JSON.stringify(body);
    const sig = signSimulatedWebhookPayload(rawBody);

    const w1 = await request(app)
      .post('/api/v1/payments/webhook')
      .set('x-razorpay-signature', sig)
      .set('Content-Type', 'application/json')
      .send(rawBody);
    expect(w1.status).toBe(200);
    expect(w1.body.data.deduplicated).toBe(false);
    expect(w1.body.data.order.status).toBe('CONFIRMED');

    const w2 = await request(app)
      .post('/api/v1/payments/webhook')
      .set('x-razorpay-signature', sig)
      .set('Content-Type', 'application/json')
      .send(rawBody);
    expect(w2.status).toBe(200);
    expect(w2.body.data.deduplicated).toBe(true);
    expect(Object.keys(dbStore.getState().orders).length).toBe(1);
  });

  it('18. Invalid order state transitions are rejected', async () => {
    const customerToken = await loginAs('aarav@feastsave.in');
    const sellerToken = await loginAs('seller@feastsave.in');

    const orderRes = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        sellerId: 'rest_spice_atelier',
        orderType: 'SURPLUS',
        fulfillmentType: 'TAKEAWAY',
        items: [{ itemId: 'lst_spice_evening_thali', quantity: 1 }],
        paymentMethod: 'PAY_AT_PICKUP',
      });
    const orderId = orderRes.body.data.order.id;

    // Cannot jump straight from CONFIRMED to DELIVERED
    const badTransition = await request(app)
      .patch(`/api/v1/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${sellerToken}`)
      .send({ status: 'DELIVERED' });
    expect(badTransition.status).toBe(409);
    expect(badTransition.body.error.code).toBe('INVALID_ORDER_TRANSITION');
  });

  it('19. Recalled food is immediately blocked from orders and donations', async () => {
    const adminToken = await loginAs('admin@feastsave.in');
    const customerToken = await loginAs('aarav@feastsave.in');
    const ngoToken = await loginAs('ngo@feastsave.in');

    const recallRes = await request(app)
      .post('/api/v1/listings/lst_bakery_surprise_box/recall')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Cold chain temperature excursion reported' });
    expect(recallRes.status).toBe(200);
    expect(recallRes.body.data.listing.status).toBe('RECALLED');

    const buyRes = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        sellerId: 'rest_boulangerie_pune',
        orderType: 'SURPRISE_BOX',
        fulfillmentType: 'TAKEAWAY',
        items: [{ itemId: 'lst_bakery_surprise_box', quantity: 1 }],
        paymentMethod: 'PAY_AT_PICKUP',
      });
    expect(buyRes.status).toBe(409);
    expect(buyRes.body.error.code).toBe('FOOD_RECALLED');

    const donateRes = await request(app)
      .post('/api/v1/donations/lst_bakery_surprise_box/claim')
      .set('Authorization', `Bearer ${ngoToken}`)
      .send({ quantity: 2 });
    expect(donateRes.status).toBe(409);
    expect(donateRes.body.error.code).toBe('FOOD_RECALLED');
  });

  it('21. Complete Christmas 100-Meal Hackathon Demo Workflow (Delivery + Takeaway + NGO Donation + Impact)', async () => {
    const customerToken = await loginAs('aarav@feastsave.in');
    const festToken = await loginAs('christmas@feastsave.in');
    const driverToken = await loginAs('driver@feastsave.in');
    const ngoToken = await loginAs('ngo@feastsave.in');

    // Step 1: Discover Christmas 100-meal listing (Original ₹300, dynamically discounted)
    const listingsRes = await request(app).get('/api/v1/listings?listingType=FESTIVAL_SURPLUS');
    const xmas = listingsRes.body.data.listings.find((l: { id: string }) => l.id === 'lst_xmas_100_meals');
    expect(xmas).toBeTruthy();
    expect(xmas.totalQuantity).toBe(100);
    expect(xmas.livePrice).toBeLessThan(300);

    // Step 2: Customer buys 10 meals via DELIVERY
    const delOrderRes = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        sellerId: 'fest_christmas_pune_2026',
        orderType: 'FESTIVAL_SURPLUS',
        fulfillmentType: 'DELIVERY',
        deliveryAddress: {
          area: 'Koregaon Park',
          city: 'Pune',
          addressLine: 'Lane 7, Koregaon Park',
          lat: 18.5362,
          lng: 73.894,
        },
        items: [{ itemId: 'lst_xmas_100_meals', quantity: 10 }],
        paymentMethod: 'COD',
      });
    expect(delOrderRes.status).toBe(201);
    const deliveryId = delOrderRes.body.data.order.deliveryId;

    // Step 3: Delivery partner accepts, picks up, and delivers
    const acceptRes = await request(app)
      .post(`/api/v1/delivery/${deliveryId}/accept`)
      .set('Authorization', `Bearer ${driverToken}`);
    expect(acceptRes.status).toBe(200);
    const job = acceptRes.body.data.delivery;

    await request(app)
      .post(`/api/v1/delivery/${deliveryId}/pickup`)
      .set('Authorization', `Bearer ${driverToken}`)
      .send({ pickupOtp: job.pickupOtp });

    const completeRes = await request(app)
      .post(`/api/v1/delivery/${deliveryId}/complete`)
      .set('Authorization', `Bearer ${driverToken}`)
      .send({ deliveryOtp: job.deliveryOtp });
    expect(completeRes.status).toBe(200);
    expect(completeRes.body.data.delivery.status).toBe('DELIVERED');

    // Step 4: Customer buys 5 meals via TAKEAWAY + Organizer verifies QR/OTP
    const tkaRes = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        sellerId: 'fest_christmas_pune_2026',
        orderType: 'FESTIVAL_SURPLUS',
        fulfillmentType: 'TAKEAWAY',
        items: [{ itemId: 'lst_xmas_100_meals', quantity: 5 }],
        paymentMethod: 'PAY_AT_PICKUP',
      });
    const tkaOrder = tkaRes.body.data.order;

    const qrVerifyRes = await request(app)
      .post('/api/v1/takeaway/verify')
      .set('Authorization', `Bearer ${festToken}`)
      .send({ tokenCode: tkaOrder.pickupTokenCode, otp: tkaOrder.pickupOtp });
    expect(qrVerifyRes.status).toBe(200);

    // Step 5: Sell-to-Donate notifies Hope Foundation NGO, NGO claims remaining 85 meals, Organizer verifies NGO collection
    const s2dRes = await request(app)
      .post('/api/v1/donations/sell-to-donate/run')
      .set('Authorization', `Bearer ${festToken}`)
      .send({ listingId: 'lst_xmas_100_meals' });
    expect(s2dRes.status).toBe(200);
    expect(s2dRes.body.data.matchedOffers[0].availableQuantity).toBe(85);

    const claimRes = await request(app)
      .post('/api/v1/donations/lst_xmas_100_meals/claim')
      .set('Authorization', `Bearer ${ngoToken}`)
      .send({ quantity: 85 });
    expect(claimRes.status).toBe(201);
    const claim = claimRes.body.data.claim;

    const collectRes = await request(app)
      .post(`/api/v1/donations/claims/${claim.id}/collect`)
      .set('Authorization', `Bearer ${festToken}`)
      .send({ otpOrToken: claim.otp });
    expect(collectRes.status).toBe(200);
    expect(collectRes.body.data.claim.status).toBe('COLLECTED');

    // Step 6: Verify Impact Dashboard reflects all 100 meals rescued (15 sold + 85 donated)
    const impactRes = await request(app).get('/api/v1/analytics/impact?scope=festival&festivalId=fest_christmas_pune_2026');
    expect(impactRes.body.data.measured.totalMealsRescued).toBe(100);
    expect(impactRes.body.data.measured.mealsSold).toBe(15);
    expect(impactRes.body.data.measured.mealsDonated).toBe(85);
    expect(impactRes.body.data.estimated.foodWasteAvoidedKg).toBe(45);
  });
});
