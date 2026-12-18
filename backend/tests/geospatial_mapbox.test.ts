import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { seedDatabase } from '../src/db/seedData.js';

const app = createApp();
const PASSWORD = 'FeastSave@2026';

async function loginAs(email: string) {
  const res = await request(app).post('/api/v1/auth/login').send({ email, password: PASSWORD });
  expect(res.status).toBe(200);
  return {
    token: res.body.data.token as string,
    user: res.body.data.user as { id: string; role: string },
  };
}

describe('FeastSave Mapbox & Geospatial Intelligence Suite', () => {
  let customerToken = '';
  let sellerToken = '';
  let ngoToken = '';
  let driverToken = '';
  let adminToken = '';

  beforeAll(async () => {
    process.env.VITEST = 'true';
    seedDatabase(true);
    customerToken = (await loginAs('aarav@feastsave.in')).token;
    sellerToken = (await loginAs('seller@feastsave.in')).token;
    ngoToken = (await loginAs('ngo@feastsave.in')).token;
    driverToken = (await loginAs('driver@feastsave.in')).token;
    adminToken = (await loginAs('admin@feastsave.in')).token;
  });

  it('Nearby geospatial discovery filters by radius, bounds, and excludes invalid coordinates', async () => {
    // Koregaon Park center with 3km radius
    const nearRes = await request(app)
      .get('/api/v1/geo/nearby-restaurants')
      .query({ lat: 18.5362, lng: 73.894, radiusKm: 3, sort: 'NEAREST' });
    expect(nearRes.status).toBe(200);
    expect(nearRes.body.data.providers.length).toBeGreaterThan(0);
    nearRes.body.data.providers.forEach((p: { straightDistanceKm: number }) => {
      expect(p.straightDistanceKm).toBeLessThanOrEqual(3);
    });

    // Out-of-bounds latitude must fail cleanly
    const badRes = await request(app)
      .get('/api/v1/geo/nearby-restaurants')
      .query({ lat: 120, lng: 73.894 });
    expect(badRes.status).toBe(400);
    expect(badRes.body.error.code).toBe('INVALID_COORDINATES');
  });

  it('Customer can save GeoJSON-indexed delivery address, set default, and delete it', async () => {
    const createRes = await request(app)
      .post('/api/v1/users/addresses')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        label: 'Work (Kalyani Nagar)',
        addressLine: 'Cerebrum IT Park, Kalyani Nagar',
        area: 'Kalyani Nagar',
        city: 'Pune',
        pincode: '411006',
        lat: 18.5463,
        lng: 73.9033,
        isDefault: true,
      });
    expect(createRes.status).toBe(201);
    const created = createRes.body.data.addresses.find(
      (a: { label: string }) => a.label === 'Work (Kalyani Nagar)'
    );
    expect(created).toBeTruthy();
    expect(created.geoPoint.coordinates).toEqual([73.9033, 18.5463]);
    expect(created.isDefault).toBe(true);

    const delRes = await request(app)
      .delete(`/api/v1/users/addresses/${created.id}`)
      .set('Authorization', `Bearer ${customerToken}`);
    expect(delRes.status).toBe(200);
  });

  it('Restaurant owner updates location & delivery coverage; unauthorized user blocked; backend validates coverage radius', async () => {
    // Customer cannot update restaurant location
    const unauth = await request(app)
      .patch('/api/v1/restaurants/rest_spice_atelier/location')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        lat: 18.537,
        lng: 73.893,
        addressLine: 'Hack Attempt Road',
        area: 'Koregaon Park',
      });
    expect(unauth.status).toBe(403);

    // Owner sets tighter 2km coverage radius
    const upd = await request(app)
      .patch('/api/v1/restaurants/rest_spice_atelier/location')
      .set('Authorization', `Bearer ${sellerToken}`)
      .send({
        lat: 18.537,
        lng: 73.893,
        addressLine: 'North Main Road, Koregaon Park, Pune',
        area: 'Koregaon Park',
        pickupInstructions: 'Side gate pickup bay',
        deliveryConfig: {
          maxDeliveryDistanceKm: 2,
          maxDeliveryMinutes: 25,
          supportedAreas: ['Koregaon Park'],
          deliveryEnabled: true,
          pickupEnabled: true,
        },
      });
    expect(upd.status).toBe(200);
    expect(upd.body.data.restaurant.deliveryConfig.maxDeliveryDistanceKm).toBe(2);

    // Isochrone endpoint returns GeoJSON FeatureCollection
    const iso = await request(app).get('/api/v1/geo/isochrone/rest_spice_atelier');
    expect(iso.status).toBe(200);
    expect(iso.body.data.isochrone.featureCollection.type).toBe('FeatureCollection');

    // Quote to Baner (~11 km away) must be blocked by backend coverage validation!
    const quoteFar = await request(app)
      .post('/api/v1/orders/quote')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        sellerId: 'rest_spice_atelier',
        orderType: 'REGULAR',
        fulfillmentType: 'DELIVERY',
        items: [{ itemId: 'menu_paneer_tikka', quantity: 1 }],
        deliveryAddress: {
          area: 'Baner',
          city: 'Pune',
          addressLine: 'Baner High Street, Pune',
          lat: 18.559,
          lng: 73.7868,
        },
      });
    expect(quoteFar.status).toBe(409);
    expect(quoteFar.body.error.code).toBe('OUTSIDE_DELIVERY_COVERAGE');

    // Restore 12km coverage so existing demo orders keep working cleanly
    await request(app)
      .patch('/api/v1/restaurants/rest_spice_atelier/location')
      .set('Authorization', `Bearer ${sellerToken}`)
      .send({
        lat: 18.537,
        lng: 73.893,
        addressLine: 'North Main Road, Koregaon Park, Pune',
        area: 'Koregaon Park',
        deliveryConfig: { maxDeliveryDistanceKm: 12, maxDeliveryMinutes: 40 },
      });
  });

  it('NGO nearby donation matching, route calculation & multi-stop safety optimization enforce deadlines and RBAC', async () => {
    const ngoDon = await request(app)
      .get('/api/v1/ngo/nearby-donations')
      .set('Authorization', `Bearer ${ngoToken}`)
      .query({ maxDistanceKm: 20 });
    expect(ngoDon.status).toBe(200);
    expect(Array.isArray(ngoDon.body.data.donations)).toBe(true);

    const routeRes = await request(app)
      .post('/api/v1/geo/route')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        from: { lat: 18.5362, lng: 73.894 },
        to: { lat: 18.5308, lng: 73.8475 },
        profile: 'driving',
      });
    expect(routeRes.status).toBe(200);
    expect(routeRes.body.data.route.isEstimatedDurationOnly).toBe(true);
    expect(routeRes.body.data.route.coordinates.length).toBeGreaterThan(2);

    const now = Date.now();
    const optRes = await request(app)
      .post('/api/v1/geo/optimize-route')
      .set('Authorization', `Bearer ${driverToken}`)
      .send({
        start: { lat: 18.532, lng: 73.882 },
        profile: 'driving',
        stops: [
          {
            id: 'stop_later',
            label: 'Baner Drop',
            lat: 18.559,
            lng: 73.7868,
            safeDeadline: new Date(now + 120 * 60000).toISOString(),
          },
          {
            id: 'stop_urgent',
            label: 'Shivajinagar Urgent Drop',
            lat: 18.5308,
            lng: 73.8475,
            safeDeadline: new Date(now + 35 * 60000).toISOString(),
          },
        ],
      });
    expect(optRes.status).toBe(200);
    expect(optRes.body.data.optimized.safetyPrioritized).toBe(true);
    expect(optRes.body.data.optimized.orderedStops[0].id).toBe('stop_urgent');
  });

  it('Admin geographical analytics enforces ADMIN RBAC and exposes only aggregated privacy-preserving GeoJSON', async () => {
    const forbidden = await request(app)
      .get('/api/v1/admin/geo-analytics')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(forbidden.status).toBe(403);

    const ok = await request(app)
      .get('/api/v1/admin/geo-analytics')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(ok.status).toBe(200);
    expect(ok.body.data.featureCollection.type).toBe('FeatureCollection');
    expect(ok.body.data.summary.registeredRestaurants).toBeGreaterThan(0);
    expect(ok.body.data.privacyNote).toMatch(/never included/i);
  });
});
