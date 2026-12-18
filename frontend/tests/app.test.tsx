import { cleanup, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { logout, prependNotification, setSession, store } from '../src/store/store';
import { User } from '../src/types/api';

function makeUser(role: User['role'], name: string, id: string): User {
  return {
    id,
    email: `${role.toLowerCase()}@feastsave.in`,
    name,
    phone: '+91 98230 00000',
    role,
    verificationStatus: 'APPROVED',
    dietaryPreferences: ['VEG'],
    addresses: [],
    favorites: [],
    loyaltyPoints: 0,
  };
}

describe('FeastSave Role-Based Layouts, Navigation Isolation & Session Clearing', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          success: true,
          data: {
            listings: [],
            festivals: [],
            restaurants: [],
            menuItems: [],
            notifications: [],
            unreadCount: 0,
            orders: [],
            tickets: [],
            foodRequests: [],
            offers: [],
            donations: [],
            claims: [],
            deliveries: [],
            jobs: [],
            conversations: [],
            requests: [],
            counts: {},
            complaints: [],
            auditLogs: [],
            users: [],
            providers: [],
            localityMetrics: [],
            featureCollection: { type: 'FeatureCollection', features: [] },
            measured: {
              totalMealsRescued: 100,
              mealsSold: 15,
              mealsDonated: 85,
              customerMoneySavedInr: 1800,
              sellerRevenueRecoveredInr: 2700,
              fulfilledOrdersCount: 2,
              totalOrdersCount: 2,
              totalMealsRequested: 100,
              mealsCommitted: 100,
              mealsReceived: 0,
              remainingRequirement: 0,
              totalFulfilledDonatedMeals: 0,
              unfulfilledMealDemand: 0,
              donationCompletionRatePercent: 0,
              ngosSupportedCount: 1,
            },
            estimated: {
              foodWasteAvoidedKg: 45,
              co2eAvoidedKg: 112.5,
              foodWastePreventedKg: 45,
              conversionMethodology: { avgMealWeightKg: 0.45, co2ePerKgFoodWaste: 2.5, note: 'Estimated' },
            },
            records: [],
          },
        }),
      })
    );
  });

  afterEach(() => {
    cleanup();
    store.dispatch(logout());
    window.history.pushState({}, '', '/');
  });

  it('Customer sees customer navigation without partner sidebar', async () => {
    store.dispatch(setSession({ user: makeUser('CUSTOMER', 'Aarav', 'usr_c1'), token: 'tok_c1' }));
    window.history.pushState({}, '', '/');
    render(
      <Provider store={store}>
        <App />
      </Provider>
    );
    expect(
      screen.getByRole('heading', {
        name: /Great Food\. Greater Savings\. Zero Unnecessary Waste\./i,
      })
    ).toBeInTheDocument();
    expect(screen.getByText(/Explore Food Near You/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Partner With Us/i).length).toBeGreaterThan(0);
    expect(screen.getByLabelText('Customer navigation')).toBeInTheDocument();
    expect(screen.getByLabelText('Mobile customer navigation')).toBeInTheDocument();
    expect(screen.queryByText(/FeastSave Kitchen/i)).not.toBeInTheDocument();
  });

  it('Marketplace displays Map View, Split View & List View toggles with radius pills', async () => {
    window.history.pushState({}, '', '/marketplace');
    render(
      <Provider store={store}>
        <App />
      </Provider>
    );
    expect(
      await screen.findByRole('heading', { name: /Nearby Surplus Food/i }, { timeout: 6000 })
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /List View/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Split View/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Map View/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^5 km$/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^10 km$/i })).toBeInTheDocument();
  });

  it('Restaurant partner sees only restaurant sidebar without customer cart', async () => {
    store.dispatch(setSession({ user: makeUser('RESTAURANT_PARTNER', 'Meera', 'usr_r1'), token: 'tok_r1' }));
    window.history.pushState({}, '', '/dashboard/restaurant');
    render(
      <Provider store={store}>
        <App />
      </Provider>
    );
    expect(
      (await screen.findAllByText(/FeastSave Kitchen/i, {}, { timeout: 6000 })).length
    ).toBeGreaterThan(0);
    expect(screen.getByText(/NGO Food Requests/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Open FeastSave Assist/i)).not.toBeInTheDocument();
  });

  it('NGO partner sees NGO Hub navigation & Create Food Request', async () => {
    store.dispatch(setSession({ user: makeUser('NGO_PARTNER', 'Hope NGO', 'usr_n1'), token: 'tok_n1' }));
    window.history.pushState({}, '', '/dashboard/ngo');
    render(
      <Provider store={store}>
        <App />
      </Provider>
    );
    expect((await screen.findAllByText(/FeastSave NGO Hub/i)).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Create Food Request/i).length).toBeGreaterThan(0);
  });

  it('Festival Organizer, Delivery Partner & Admin see their respective layouts and unauthorized routes are blocked', async () => {
    store.dispatch(setSession({ user: makeUser('FESTIVAL_ORGANIZER', 'Rohan', 'usr_f1'), token: 'tok_f1' }));
    window.history.pushState({}, '', '/dashboard/festival');
    render(
      <Provider store={store}>
        <App />
      </Provider>
    );
    expect(
      (await screen.findAllByText(/FeastSave Events/i, {}, { timeout: 6000 })).length
    ).toBeGreaterThan(0);
    cleanup();

    store.dispatch(setSession({ user: makeUser('DELIVERY_PARTNER', 'Vikram', 'usr_d1'), token: 'tok_d1' }));
    window.history.pushState({}, '', '/dashboard/delivery');
    render(
      <Provider store={store}>
        <App />
      </Provider>
    );
    expect(
      (await screen.findAllByText(/FeastSave Rider/i, {}, { timeout: 6000 })).length
    ).toBeGreaterThan(0);
    cleanup();

    // Unauthorized access to Admin dashboard as Delivery Partner is blocked
    window.history.pushState({}, '', '/dashboard/admin');
    render(
      <Provider store={store}>
        <App />
      </Provider>
    );
    expect(await screen.findByText(/Access Restricted/i)).toBeInTheDocument();
    cleanup();

    store.dispatch(setSession({ user: makeUser('ADMIN', 'Admin', 'usr_a1'), token: 'tok_a1' }));
    window.history.pushState({}, '', '/dashboard/admin');
    render(
      <Provider store={store}>
        <App />
      </Provider>
    );
    expect(
      (await screen.findAllByText(/FeastSave Admin/i, {}, { timeout: 6000 })).length
    ).toBeGreaterThan(0);
  });

  it('Logout clears previous account notifications and blocks mismatched recipient events', () => {
    store.dispatch(setSession({ user: makeUser('CUSTOMER', 'User A', 'usr_a'), token: 'tok_a' }));
    store.dispatch(
      prependNotification({
        ownerUserId: 'usr_a',
        item: {
          id: 'n1',
          recipientUserId: 'usr_a',
          userId: 'usr_a',
          type: 'ORDER_CONFIRMED',
          title: 'Secret A',
          message: 'Order A',
          isRead: false,
          read: false,
          createdAt: new Date().toISOString(),
        },
      })
    );
    expect(store.getState().notifications.items.length).toBe(1);

    // Mismatched notification for usr_b must be ignored
    store.dispatch(
      prependNotification({
        ownerUserId: 'usr_a',
        item: {
          id: 'n2',
          recipientUserId: 'usr_b',
          userId: 'usr_b',
          type: 'ORDER_CONFIRMED',
          title: 'Secret B',
          message: 'Order B',
          isRead: false,
          read: false,
          createdAt: new Date().toISOString(),
        },
      })
    );
    expect(store.getState().notifications.items.length).toBe(1);

    store.dispatch(logout());
    expect(store.getState().notifications.items.length).toBe(0);
    expect(store.getState().notifications.unreadCount).toBe(0);
  });
});
