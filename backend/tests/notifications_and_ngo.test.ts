import http from 'node:http';
import { io as ioClient } from 'socket.io-client';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { dbStore } from '../src/db/localStore.js';
import { DEMO_PASSWORD, seedDatabase } from '../src/db/seedData.js';
import { attachSocketServer } from '../src/realtime/socketServer.js';

const app = createApp();

async function loginAs(email: string) {
  const res = await request(app)
    .post('/api/v1/auth/login')
    .send({ email, password: DEMO_PASSWORD });
  expect(res.status).toBe(200);
  return {
    token: res.body.data.token as string,
    user: res.body.data.user as { id: string; role: string; email: string },
  };
}

describe('FeastSave Critical Notification Privacy & Two-Way NGO Food Request System', () => {
  beforeEach(() => {
    seedDatabase(true);
  });

  it('Notification Privacy: Customer A vs B & Restaurant A vs B isolation, unauthorized read/delete, mark-all-read & Socket.IO room isolation', async () => {
    const custA = await loginAs('aarav@feastsave.in');
    const restA = await loginAs('seller@feastsave.in');
    const restB = await loginAs('seller2@feastsave.in');
    const ngo = await loginAs('ngo@feastsave.in');

    const regCustB = await request(app).post('/api/v1/auth/register').send({
      email: 'custb@feastsave.in',
      password: 'Password@123',
      name: 'Customer B',
      phone: '+91 98230 11223',
    });
    const custBToken = regCustB.body.data.token as string;

    // Start Socket.IO server to verify real-time recipient-only delivery
    const server = http.createServer(app);
    attachSocketServer(server);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = (server.address() as { port: number }).port;

    const sockCustA = ioClient(`http://127.0.0.1:${port}`, { auth: { token: custA.token } });
    const sockCustB = ioClient(`http://127.0.0.1:${port}`, { auth: { token: custBToken } });

    const receivedByA: unknown[] = [];
    const receivedByB: unknown[] = [];
    sockCustA.on('notification:new', (p) => receivedByA.push(p));
    sockCustB.on('notification:new', (p) => receivedByB.push(p));

    try {
      await Promise.all([
        new Promise<void>((r) => sockCustA.once('connect', () => r())),
        new Promise<void>((r) => sockCustB.once('connect', () => r())),
      ]);

      // Customer A places an order -> generates notification ONLY for Customer A and Restaurant A (not Customer B or Restaurant B)
      const orderRes = await request(app)
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${custA.token}`)
        .send({
          sellerId: 'rest_spice_atelier',
          orderType: 'SURPLUS',
          fulfillmentType: 'TAKEAWAY',
          items: [{ itemId: 'lst_spice_evening_thali', quantity: 1 }],
          paymentMethod: 'PAY_AT_PICKUP',
        });
      expect(orderRes.status).toBe(201);

      await new Promise((r) => setTimeout(r, 120));

      // Socket.IO check: Customer A received real-time notification; Customer B received ZERO
      expect(receivedByA.length).toBeGreaterThan(0);
      expect(receivedByB.length).toBe(0);

      // REST check: Customer A has notifications, Customer B has 0
      const notifsA = await request(app)
        .get('/api/v1/notifications')
        .set('Authorization', `Bearer ${custA.token}`);
      const notifsB = await request(app)
        .get('/api/v1/notifications')
        .set('Authorization', `Bearer ${custBToken}`);
      expect(notifsA.body.data.notifications.length).toBeGreaterThan(0);
      expect(notifsB.body.data.notifications.length).toBe(0);

      // Restaurant A sees its order notification; Restaurant B sees 0
      const notifsRestA = await request(app)
        .get('/api/v1/notifications')
        .set('Authorization', `Bearer ${restA.token}`);
      const notifsRestB = await request(app)
        .get('/api/v1/notifications')
        .set('Authorization', `Bearer ${restB.token}`);
      expect(notifsRestA.body.data.notifications.length).toBeGreaterThan(0);
      expect(notifsRestB.body.data.notifications.length).toBe(0);

      // Customer B cannot read or delete Customer A's notification
      const targetNotifId = notifsA.body.data.notifications[0].id as string;
      const badRead = await request(app)
        .patch(`/api/v1/notifications/${targetNotifId}/read`)
        .set('Authorization', `Bearer ${custBToken}`);
      expect(badRead.status).toBe(403);

      const badDel = await request(app)
        .delete(`/api/v1/notifications/${targetNotifId}`)
        .set('Authorization', `Bearer ${custBToken}`);
      expect(badDel.status).toBe(403);

      // NGO marks all read -> does NOT mark Customer A's notifications as read
      await request(app)
        .patch('/api/v1/notifications/read-all')
        .set('Authorization', `Bearer ${ngo.token}`);
      const unreadA = await request(app)
        .get('/api/v1/notifications/unread-count')
        .set('Authorization', `Bearer ${custA.token}`);
      expect(unreadA.body.data.unreadCount).toBeGreaterThan(0);

      // Customer A marks all read and deletes own notification
      const markAllA = await request(app)
        .patch('/api/v1/notifications/read-all')
        .set('Authorization', `Bearer ${custA.token}`);
      expect(markAllA.body.data.unreadCount).toBe(0);

      const delA = await request(app)
        .delete(`/api/v1/notifications/${targetNotifId}`)
        .set('Authorization', `Bearer ${custA.token}`);
      expect(delA.status).toBe(200);
    } finally {
      sockCustA.disconnect();
      sockCustB.disconnect();
      server.close();
    }
  });

  it('Unverified NGO cannot create food requests; Verified NGO creates 100-meal Christmas request & 3 partners (40+35+25) fulfill it', async () => {
    const unverifiedReg = await request(app).post('/api/v1/auth/register').send({
      email: 'unverified_ngo@feastsave.in',
      password: 'Password@123',
      name: 'Pending NGO',
      phone: '+91 98230 55111',
      role: 'NGO_PARTNER',
      organizationName: 'Pending Shelter Pune',
    });
    const unverifiedToken = unverifiedReg.body.data.token as string;

    const blockedReq = await request(app)
      .post('/api/v1/ngo/food-requests')
      .set('Authorization', `Bearer ${unverifiedToken}`)
      .send({
        title: 'Should Fail',
        description: 'Unverified NGO test',
        beneficiaryCount: 20,
        requestedMealQuantity: 20,
        foodCategory: 'Main Course',
        dietaryPreference: 'VEG',
        urgencyLevel: 'HIGH',
        requiredBefore: new Date(Date.now() + 3600000).toISOString(),
        collectionAddress: 'Pune',
        area: 'Baner',
        transportationAvailable: true,
        preferredFulfillmentMethod: 'NGO_SELF_PICKUP',
      });
    expect(blockedReq.status).toBe(403);

    // Verified NGO creates 100-meal Christmas community request
    const ngo = await loginAs('ngo@feastsave.in');
    const restA = await loginAs('seller@feastsave.in');
    const restB = await loginAs('seller2@feastsave.in');
    const fest = await loginAs('christmas@feastsave.in');

    const reqRes = await request(app)
      .post('/api/v1/ngo/food-requests')
      .set('Authorization', `Bearer ${ngo.token}`)
      .send({
        title: 'Christmas Community Dinner — 100 Veg Meals',
        description: '100 nutritious vegetarian meals for Pune shelter event',
        beneficiaryCount: 100,
        requestedMealQuantity: 100,
        foodCategory: 'Main Course',
        dietaryPreference: 'VEG',
        urgencyLevel: 'HIGH',
        requiredBefore: new Date(Date.now() + 4 * 3600000).toISOString(),
        collectionAddress: 'FC Road Annex, Shivajinagar, Pune',
        area: 'Shivajinagar',
        transportationAvailable: true,
        preferredFulfillmentMethod: 'NGO_SELF_PICKUP',
      });
    expect(reqRes.status).toBe(201);
    const requestId = reqRes.body.data.foodRequest.id as string;

    // Eligible restaurants receive personalized notifications & discover request
    const discA = await request(app)
      .get('/api/v1/seller/ngo-requests')
      .set('Authorization', `Bearer ${restA.token}`);
    expect(discA.status).toBe(200);
    expect(discA.body.data.requests.some((r: { id: string }) => r.id === requestId)).toBe(true);

    // Restaurant A offers 40 meals from lst_spice_bulk_veg_45
    const listingA = dbStore.getState().listings['lst_spice_bulk_veg_45'];
    const offerARes = await request(app)
      .post('/api/v1/donation-offers')
      .set('Authorization', `Bearer ${restA.token}`)
      .send({
        requestId,
        sellerId: listingA.sellerId,
        foodListingIds: [listingA.id],
        offeredQuantity: 40,
        foodDescription: listingA.title,
        dietaryType: 'VEG',
        preparedAt: listingA.preparedAt,
        storageCondition: listingA.storageCondition,
        ingredients: listingA.ingredients,
        allergens: listingA.allergens,
        packagingInfo: listingA.packagingInfo,
        safeConsumptionDeadline: listingA.safeConsumptionDeadline,
        latestPickupTime: listingA.latestPickupTime,
        fulfillmentMethod: 'NGO_SELF_PICKUP',
        isUnservedOnly: true,
      });
    expect(offerARes.status).toBe(201);
    // Pending offer must NOT deduct inventory yet
    expect(dbStore.getState().listings['lst_spice_bulk_veg_45'].availableQuantity).toBe(45);

    // Restaurant B offers 35 meals from lst_sahyadri_veg_45
    const listingB = dbStore.getState().listings['lst_sahyadri_veg_45'];
    const offerBRes = await request(app)
      .post('/api/v1/donation-offers')
      .set('Authorization', `Bearer ${restB.token}`)
      .send({
        requestId,
        sellerId: listingB.sellerId,
        foodListingIds: [listingB.id],
        offeredQuantity: 35,
        foodDescription: listingB.title,
        dietaryType: 'VEG',
        preparedAt: listingB.preparedAt,
        storageCondition: listingB.storageCondition,
        ingredients: listingB.ingredients,
        allergens: listingB.allergens,
        packagingInfo: listingB.packagingInfo,
        safeConsumptionDeadline: listingB.safeConsumptionDeadline,
        latestPickupTime: listingB.latestPickupTime,
        fulfillmentMethod: 'NGO_SELF_PICKUP',
        isUnservedOnly: true,
      });
    expect(offerBRes.status).toBe(201);

    // Festival Organizer offers 25 meals from lst_xmas_100_meals
    const listingF = dbStore.getState().listings['lst_xmas_100_meals'];
    const offerFRes = await request(app)
      .post('/api/v1/donation-offers')
      .set('Authorization', `Bearer ${fest.token}`)
      .send({
        requestId,
        sellerId: listingF.sellerId,
        foodListingIds: [listingF.id],
        offeredQuantity: 25,
        foodDescription: listingF.title,
        dietaryType: 'VEG',
        preparedAt: listingF.preparedAt,
        storageCondition: listingF.storageCondition,
        ingredients: listingF.ingredients,
        allergens: listingF.allergens,
        packagingInfo: listingF.packagingInfo,
        safeConsumptionDeadline: listingF.safeConsumptionDeadline,
        latestPickupTime: listingF.latestPickupTime,
        fulfillmentMethod: 'NGO_SELF_PICKUP',
        isUnservedOnly: true,
      });
    expect(offerFRes.status).toBe(201);

    // NGO accepts all 3 offers -> 40 + 35 + 25 = 100 -> FULLY_COMMITTED (not FULFILLED yet!)
    const accA = await request(app)
      .post(`/api/v1/donation-offers/${offerARes.body.data.offer.id}/accept`)
      .set('Authorization', `Bearer ${ngo.token}`);
    expect(accA.status).toBe(200);
    expect(accA.body.data.request.status).toBe('PARTIALLY_COMMITTED');
    expect(dbStore.getState().listings['lst_spice_bulk_veg_45'].availableQuantity).toBe(5);

    const accB = await request(app)
      .post(`/api/v1/donation-offers/${offerBRes.body.data.offer.id}/accept`)
      .set('Authorization', `Bearer ${ngo.token}`);
    expect(accB.status).toBe(200);
    expect(accB.body.data.request.remainingUncommittedQuantity).toBe(25);

    const accF = await request(app)
      .post(`/api/v1/donation-offers/${offerFRes.body.data.offer.id}/accept`)
      .set('Authorization', `Bearer ${ngo.token}`);
    expect(accF.status).toBe(200);
    expect(accF.body.data.request.status).toBe('FULLY_COMMITTED');
    expect(accF.body.data.request.receivedMealQuantity).toBe(0);

    // Impact must STILL be 0 until physical QR/OTP collection succeeds!
    const preImpact = await request(app).get('/api/v1/analytics/impact');
    expect(preImpact.body.data.measured.totalMealsRescued).toBe(0);

    // Verify all 3 QR/OTP collections + reject reused QR/OTP
    const vA = await request(app)
      .post(`/api/v1/donation-offers/${offerARes.body.data.offer.id}/verify-collection`)
      .set('Authorization', `Bearer ${restA.token}`)
      .send({ otpOrToken: accA.body.data.offer.otp });
    expect(vA.status).toBe(200);

    const reusedOtp = await request(app)
      .post(`/api/v1/donation-offers/${offerARes.body.data.offer.id}/verify-collection`)
      .set('Authorization', `Bearer ${restA.token}`)
      .send({ otpOrToken: accA.body.data.offer.otp });
    expect(reusedOtp.status).toBe(409);

    await request(app)
      .post(`/api/v1/donation-offers/${offerBRes.body.data.offer.id}/verify-collection`)
      .set('Authorization', `Bearer ${restB.token}`)
      .send({ otpOrToken: accB.body.data.offer.otp });

    const vF = await request(app)
      .post(`/api/v1/donation-offers/${offerFRes.body.data.offer.id}/verify-collection`)
      .set('Authorization', `Bearer ${fest.token}`)
      .send({ otpOrToken: accF.body.data.offer.otp });
    expect(vF.status).toBe(200);
    expect(vF.body.data.request.status).toBe('FULFILLED');
    expect(vF.body.data.request.receivedMealQuantity).toBe(100);

    const postImpact = await request(app).get('/api/v1/analytics/impact');
    expect(postImpact.body.data.measured.totalMealsRescued).toBe(100);
    expect(postImpact.body.data.measured.mealsDonated).toBe(100);
  });

  it('Concurrency, safety, cancellation, and FeastSave Delivery Partner tracking/chat for NGO donations', async () => {
    const ngo = await loginAs('ngo@feastsave.in');
    const restA = await loginAs('seller@feastsave.in');
    const restB = await loginAs('seller2@feastsave.in');
    const cust = await loginAs('aarav@feastsave.in');
    const driver = await loginAs('driver@feastsave.in');

    // Create 30-meal request with FEASTSAVE_DELIVERY_PARTNER
    const reqRes = await request(app)
      .post('/api/v1/ngo/food-requests')
      .set('Authorization', `Bearer ${ngo.token}`)
      .send({
        title: 'Urgent Shelter Dinner (30 Meals)',
        description: 'Need delivery partner pickup',
        beneficiaryCount: 30,
        requestedMealQuantity: 30,
        foodCategory: 'Main Course',
        dietaryPreference: 'VEG',
        urgencyLevel: 'CRITICAL',
        requiredBefore: new Date(Date.now() + 4 * 3600000).toISOString(),
        collectionAddress: 'FC Road Annex, Shivajinagar, Pune',
        area: 'Shivajinagar',
        transportationAvailable: false,
        preferredFulfillmentMethod: 'FEASTSAVE_DELIVERY_PARTNER',
      });
    const reqId = reqRes.body.data.foodRequest.id as string;

    // Two sellers both offer 30 meals concurrently; NGO tries accepting both concurrently -> only 1 can succeed (no overcommit!)
    const lA = dbStore.getState().listings['lst_spice_bulk_veg_45'];
    const lB = dbStore.getState().listings['lst_sahyadri_veg_45'];

    const oA = await request(app)
      .post('/api/v1/donation-offers')
      .set('Authorization', `Bearer ${restA.token}`)
      .send({
        requestId: reqId,
        sellerId: lA.sellerId,
        foodListingIds: [lA.id],
        offeredQuantity: 30,
        foodDescription: lA.title,
        dietaryType: 'VEG',
        preparedAt: lA.preparedAt,
        storageCondition: lA.storageCondition,
        ingredients: lA.ingredients,
        allergens: lA.allergens,
        packagingInfo: lA.packagingInfo,
        safeConsumptionDeadline: lA.safeConsumptionDeadline,
        latestPickupTime: lA.latestPickupTime,
        fulfillmentMethod: 'FEASTSAVE_DELIVERY_PARTNER',
        isUnservedOnly: true,
      });

    const oB = await request(app)
      .post('/api/v1/donation-offers')
      .set('Authorization', `Bearer ${restB.token}`)
      .send({
        requestId: reqId,
        sellerId: lB.sellerId,
        foodListingIds: [lB.id],
        offeredQuantity: 30,
        foodDescription: lB.title,
        dietaryType: 'VEG',
        preparedAt: lB.preparedAt,
        storageCondition: lB.storageCondition,
        ingredients: lB.ingredients,
        allergens: lB.allergens,
        packagingInfo: lB.packagingInfo,
        safeConsumptionDeadline: lB.safeConsumptionDeadline,
        latestPickupTime: lB.latestPickupTime,
        fulfillmentMethod: 'FEASTSAVE_DELIVERY_PARTNER',
        isUnservedOnly: true,
      });

    const [acc1, acc2] = await Promise.all([
      request(app)
        .post(`/api/v1/donation-offers/${oA.body.data.offer.id}/accept`)
        .set('Authorization', `Bearer ${ngo.token}`),
      request(app)
        .post(`/api/v1/donation-offers/${oB.body.data.offer.id}/accept`)
        .set('Authorization', `Bearer ${ngo.token}`),
    ]);
    expect([acc1.status, acc2.status].sort()).toEqual([200, 409]);

    const acceptedOffer = acc1.status === 200 ? acc1.body.data.offer : acc2.body.data.offer;

    // Delivery partner accepts donation delivery job -> enables NGO tracking & chat
    await request(app)
      .post(`/api/v1/delivery/${acceptedOffer.deliveryId}/accept`)
      .set('Authorization', `Bearer ${driver.token}`);

    const ngoTrack = await request(app)
      .get(`/api/v1/orders/${acceptedOffer.id}/tracking`)
      .set('Authorization', `Bearer ${ngo.token}`);
    expect(ngoTrack.status).toBe(200);
    expect(ngoTrack.body.data.conversationId).toBeTruthy();

    // Unrelated customer cannot view NGO donation tracking
    const custTrack = await request(app)
      .get(`/api/v1/orders/${acceptedOffer.id}/tracking`)
      .set('Authorization', `Bearer ${cust.token}`);
    expect(custTrack.status).toBe(403);

    // Cancellation releases non-expired stock back to listing
    const offerListingId = acceptedOffer.foodListingIds[0] as string;
    const qtyBeforeCancel = dbStore.getState().listings[offerListingId].availableQuantity;
    const cancelRes = await request(app)
      .post(`/api/v1/donation-offers/${acceptedOffer.id}/cancel`)
      .set('Authorization', `Bearer ${ngo.token}`)
      .send({ reason: 'Testing safe release' });
    expect(cancelRes.status).toBe(200);
    expect(dbStore.getState().listings[offerListingId].availableQuantity).toBe(qtyBeforeCancel + 30);
    expect(dbStore.getState().foodRequests[reqId].remainingUncommittedQuantity).toBe(30);
  });
});
