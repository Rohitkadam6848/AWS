import React, { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { DollarSign, HandHeart, Leaf, Scale } from 'lucide-react';
import { LoadingSkeleton, StatCard } from '../components/ui';
import { apiRequest } from '../services/api';
import { ImpactResponse } from '../types/api';

export const ImpactPage: React.FC = () => {
  const [impact, setImpact] = useState<ImpactResponse | null>(null);

  useEffect(() => {
    apiRequest<ImpactResponse>('/analytics/impact').then(setImpact);
  }, []);

  if (!impact) {
    return (
      <div className="mx-auto max-w-6xl p-8">
        <LoadingSkeleton count={4} variant="stat" />
      </div>
    );
  }

  const chartData = [
    { name: 'Meals Sold (Rescued)', count: impact.measured.mealsSold },
    { name: 'Meals Donated (NGOs)', count: impact.measured.mealsDonated },
    { name: 'Total Meals Rescued', count: impact.measured.totalMealsRescued },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <div>
        <span className="text-xs font-bold uppercase tracking-wider text-[#24963F]">
          Good Food Deserves a Second Chance
        </span>
        <h1 className="mt-1 font-display text-3xl font-bold text-[#1C1C1C]">
          Sustainability &amp; Social Impact Dashboard
        </h1>
        <p className="mt-1 text-sm text-[#696969]">
          Only fulfilled deliveries and verified NGO collections are counted &mdash; zero
          double-counting.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Measured Meals Rescued"
          value={impact.measured.totalMealsRescued}
          subtitle={`${impact.measured.mealsSold} sold • ${impact.measured.mealsDonated} donated`}
          icon={<Leaf className="h-5 w-5" />}
          accent="green"
        />
        <StatCard
          title="Customer Money Saved"
          value={`₹${impact.measured.customerMoneySavedInr}`}
          subtitle={`Seller recovered: ₹${impact.measured.sellerRevenueRecoveredInr}`}
          icon={<DollarSign className="h-5 w-5" />}
          accent="red"
        />
        <StatCard
          title="Estimated Waste Prevented"
          value={`${impact.estimated.foodWasteAvoidedKg} kg`}
          subtitle={`Est. ${impact.estimated.conversionMethodology.avgMealWeightKg} kg/meal`}
          icon={<Scale className="h-5 w-5" />}
          accent="green"
        />
        <StatCard
          title="Estimated CO2e Avoided"
          value={`${impact.estimated.co2eAvoidedKg} kg`}
          subtitle={`Est. ${impact.estimated.conversionMethodology.co2ePerKgFoodWaste} kg CO2e/kg`}
          icon={<HandHeart className="h-5 w-5" />}
          accent="amber"
        />
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-[#E8E8E8] bg-white p-6 shadow-card">
          <h2 className="mb-4 font-display text-lg font-bold text-[#1C1C1C]">
            Rescue Channel Breakdown
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E8E8E8" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis />
                <Tooltip />
                <Bar dataKey="count" fill="#24963F" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="space-y-3 rounded-2xl border border-[#E8E8E8] bg-white p-6 shadow-card">
          <h2 className="font-display text-lg font-bold text-[#1C1C1C]">
            Measured vs. Estimated Transparency
          </h2>
          <p className="text-xs leading-relaxed text-[#696969]">
            {impact.estimated.conversionMethodology.note}
          </p>
          <div className="rounded-xl bg-[#F8F8F8] p-4 text-xs text-[#1C1C1C]">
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
