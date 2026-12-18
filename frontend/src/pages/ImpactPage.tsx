import React, { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { FiDollarSign } from 'react-icons/fi';
import { LuHeartHandshake, LuLeaf, LuScale } from 'react-icons/lu';
import { apiRequest } from '../services/api';
import { ImpactResponse } from '../types/api';

export const ImpactPage: React.FC = () => {
  const [impact, setImpact] = useState<ImpactResponse | null>(null);

  useEffect(() => {
    apiRequest<ImpactResponse>('/analytics/impact').then(setImpact);
  }, []);

  if (!impact) return <div className="p-8 text-sm text-ink/60">Loading sustainability metrics...</div>;

  const chartData = [
    { name: 'Meals Sold (Rescued)', count: impact.measured.mealsSold },
    { name: 'Meals Donated (NGOs)', count: impact.measured.mealsDonated },
    { name: 'Total Meals Rescued', count: impact.measured.totalMealsRescued },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <div>
        <h1 className="font-display text-3xl font-extrabold text-ink">
          Sustainability & Social Impact Dashboard
        </h1>
        <p className="text-sm text-ink/65">
          Only fulfilled deliveries and verified collections are counted — zero double-counting.
        </p>
      </div>

      {/* Measured Values */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-emerald-950/10 bg-white p-5 shadow-sm">
          <LuLeaf className="h-6 w-6 text-primary" />
          <div className="mt-2 text-xs font-semibold uppercase text-ink/60">Measured Meals Rescued</div>
          <div className="font-display text-3xl font-extrabold text-primary-dark">
            {impact.measured.totalMealsRescued}
          </div>
          <div className="text-xs text-ink/60">
            {impact.measured.mealsSold} sold • {impact.measured.mealsDonated} donated
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-950/10 bg-white p-5 shadow-sm">
          <FiDollarSign className="h-6 w-6 text-secondary" />
          <div className="mt-2 text-xs font-semibold uppercase text-ink/60">Measured Customer Savings</div>
          <div className="font-display text-3xl font-extrabold text-ink">
            ₹{impact.measured.customerMoneySavedInr}
          </div>
          <div className="text-xs text-ink/60">
            Seller recovered: ₹{impact.measured.sellerRevenueRecoveredInr}
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-950/10 bg-white p-5 shadow-sm">
          <LuScale className="h-6 w-6 text-emerald-700" />
          <div className="mt-2 text-xs font-semibold uppercase text-ink/60">Estimated Waste Avoided</div>
          <div className="font-display text-3xl font-extrabold text-emerald-800">
            {impact.estimated.foodWasteAvoidedKg} kg
          </div>
          <div className="text-xs text-ink/60">
            Est. {impact.estimated.conversionMethodology.avgMealWeightKg} kg/meal
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-950/10 bg-white p-5 shadow-sm">
          <LuHeartHandshake className="h-6 w-6 text-primary" />
          <div className="mt-2 text-xs font-semibold uppercase text-ink/60">Estimated CO2e Avoided</div>
          <div className="font-display text-3xl font-extrabold text-primary">
            {impact.estimated.co2eAvoidedKg} kg
          </div>
          <div className="text-xs text-ink/60">
            Est. {impact.estimated.conversionMethodology.co2ePerKgFoodWaste} kg CO2e/kg waste
          </div>
        </div>
      </div>

      {/* Chart + Methodology */}
      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-emerald-950/10 bg-white p-6 shadow-sm">
          <h2 className="mb-4 font-display text-lg font-bold">Rescue Channel Breakdown</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis />
                <Tooltip />
                <Bar dataKey="count" fill="#15803D" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="space-y-3 rounded-2xl border border-emerald-950/10 bg-white p-6 shadow-sm">
          <h2 className="font-display text-lg font-bold">Measured vs. Estimated Transparency</h2>
          <p className="text-xs leading-relaxed text-ink/75">
            {impact.estimated.conversionMethodology.note}
          </p>
          <div className="rounded-xl bg-canvas p-4 text-xs text-ink/80">
            <div>
              <strong>Completed Orders:</strong> {impact.measured.fulfilledOrdersCount} /{' '}
              {impact.measured.totalOrdersCount}
            </div>
            <div className="mt-1">
              <strong>Recorded Impact Ledger Entries:</strong> {impact.records.length}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
