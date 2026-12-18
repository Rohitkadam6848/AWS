import { configureStore } from '@reduxjs/toolkit';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { store } from '../src/store/store';

describe('FeastSave Frontend Smoke Tests', () => {
  it('renders FeastSave branding, navigation, and Christmas showcase banner', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          success: true,
          data: {
            listings: [],
            restaurants: [],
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
    expect(screen.getAllByText(/Save Food\. Save Money\. Celebrate Responsibly\./i).length).toBeGreaterThan(0);
    expect(await screen.findByText(/Pune Christmas Eve Community Gala/i)).toBeInTheDocument();
    expect(configureStore).toBeDefined();
  });
});
