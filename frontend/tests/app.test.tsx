import { configureStore } from '@reduxjs/toolkit';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { store } from '../src/store/store';

describe('FeastSave Redesigned Frontend Smoke Tests', () => {
  it('renders single-row navbar, redesigned hero, categories, and FeastSave Assist trigger', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          success: true,
          data: {
            listings: [],
            restaurants: [],
            menuItems: [],
            measured: {
              totalMealsRescued: 100,
              mealsSold: 15,
              mealsDonated: 85,
              customerMoneySavedInr: 1800,
              sellerRevenueRecoveredInr: 2700,
              fulfilledOrdersCount: 2,
              totalOrdersCount: 2,
            },
            estimated: {
              foodWasteAvoidedKg: 45,
              co2eAvoidedKg: 112.5,
              conversionMethodology: {
                avgMealWeightKg: 0.45,
                co2ePerKgFoodWaste: 2.5,
                note: 'Estimated',
              },
            },
            records: [],
          },
        }),
      })
    );

    render(
      <Provider store={store}>
        <App />
      </Provider>
    );

    expect(screen.getAllByText(/FeastSave/i).length).toBeGreaterThan(0);
    expect(
      screen.getByRole('heading', { name: /Good Food\. Great Prices\. Zero Waste\./i })
    ).toBeInTheDocument();
    expect(screen.getByText(/Christmas Feast Rescue — Celebrate More, Waste Less\./i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Open FeastSave Assist/i)).toBeInTheDocument();
    expect(await screen.findByText(/What’s on your mind\?/i)).toBeInTheDocument();
    expect(configureStore).toBeDefined();
  });
});
