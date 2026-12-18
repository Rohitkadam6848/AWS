import React, { useEffect, useState } from 'react';
import { Bot, CheckCircle2, Cpu, Database, Layers, ShieldCheck, Truck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../services/api';
import { ImpactResponse } from '../types/api';

const DEMO_STEPS = [
  {
    title: '1. Festival Bulk Listing & Batch Traceability',
    desc: 'Pune Christmas Eve Community Gala organizer lists 100 safe unserved meal boxes (Original ₹300, Floor ₹90) with mandatory FSSAI batch metadata & hot-hold temperature.',
  },
  {
    title: '2. Intelligent Dynamic Pricing Engine',
    desc: 'Time-decay + high-surplus ratio + festival demand calculates ₹180 (40% off) while strictly enforcing the ₹90 seller floor and never extending safety deadlines.',
  },
  {
    title: '3. Concurrency-Safe Atomic Reservation',
    desc: 'DynamoDB conditional write / transactional locking ensures simultaneous last-meal buyers cannot oversell or drive inventory negative.',
  },
  {
    title: '4. Live GPS Tracking & Real-Time Chat',
    desc: 'Delivery partner shares GPS coordinates over Socket.IO, deadline safety monitor continuously checks ETA vs. safe deadline, and customer chats live with quick replies.',
  },
  {
    title: '5. FeastSave Assist AI Support & Policy Refunds',
    desc: 'Customers report damaged/wrong food via Amazon Bedrock / rule-fallback assistant connected to real orders, upload private evidence, and Admins process idempotent policy refunds.',
  },
  {
    title: '6. Single-Use Takeaway QR & Automated Sell-to-Donate',
    desc: 'Takeaway guests verify single-use QR/OTP, remaining safe meals are offered to Hope Foundation Pune NGO atomically, and Impact Dashboard updates without double counting.',
  },
];

export const ShowcaseDemoPage: React.FC = () => {
  const [impact, setImpact] = useState<ImpactResponse | null>(null);

  useEffect(() => {
    apiRequest<ImpactResponse>('/analytics/impact').then(setImpact).catch(() => {});
  }, []);

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8">
      <div className="rounded-3xl bg-[#1C1C1C] p-8 text-white shadow-elevated">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E23744] px-3 py-1 text-xs font-bold text-white">
          <Layers className="h-3.5 w-3.5" /> AWS Winter Hacks Technical Architecture Showcase
        </span>
        <h1 className="mt-3 font-display text-3xl font-extrabold">
          FeastSave 100-Meal Christmas Rescue &amp; AWS Architecture
        </h1>
        <p className="mt-2 max-w-3xl text-sm text-white/80">
          Dedicated judge walkthrough separating technical internals (atomic inventory, dynamic
          pricing, Socket.IO/WebSockets, Bedrock AI tools, DynamoDB transactions) from the
          customer marketplace. Demonstration events and simulated integrations are clearly labeled.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link
            to="/login"
            className="rounded-xl bg-[#E23744] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#CB202D]"
          >
            Switch Demo Accounts
          </Link>
          <Link
            to="/festivals"
            className="rounded-xl bg-white/15 px-5 py-2.5 text-xs font-bold text-white hover:bg-white/25"
          >
            Open Christmas Festival Page
          </Link>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {DEMO_STEPS.map((s) => (
          <div key={s.title} className="rounded-2xl border border-[#E8E8E8] bg-white p-5 shadow-card">
            <div className="flex items-center gap-2 font-display text-sm font-bold text-[#1C1C1C]">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#24963F]" />
              {s.title}
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#696969]">{s.desc}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-3 rounded-2xl border border-[#E8E8E8] bg-white p-6 shadow-card">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#1C1C1C]">
            <Cpu className="h-5 w-5 text-[#E23744]" /> AWS Cloud &amp; Local Dual-Mode Stack
          </h2>
          <ul className="space-y-2 text-xs text-[#696969]">
            <li className="flex items-center gap-2">
              <Database className="h-4 w-4 text-[#24963F]" />
              <strong className="text-[#1C1C1C]">Amazon DynamoDB:</strong> Single-table design +{' '}
              <code>TransactWriteItems</code> adapter
            </li>
            <li className="flex items-center gap-2">
              <Truck className="h-4 w-4 text-[#E23744]" />
              <strong className="text-[#1C1C1C]">API Gateway WebSocket + Socket.IO:</strong>{' '}
              Real-time GPS &amp; order chat
            </li>
            <li className="flex items-center gap-2">
              <Bot className="h-4 w-4 text-[#24963F]" />
              <strong className="text-[#1C1C1C]">Amazon Bedrock:</strong> Tool-restricted FeastSave
              Assist with rule fallback
            </li>
            <li className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#24963F]" />
              <strong className="text-[#1C1C1C]">Safety Guardrails:</strong> Strict server RBAC,
              batch recall blocking, no AI deadline overrides
            </li>
          </ul>
        </div>

        <div className="space-y-3 rounded-2xl border border-[#E8E8E8] bg-white p-6 shadow-card">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#1C1C1C]">
            <ShieldCheck className="h-5 w-5 text-[#24963F]" /> Live Platform Impact Snapshot
          </h2>
          <div className="grid grid-cols-2 gap-3 text-center">
            <div className="rounded-xl bg-[#EAF7EE] p-4">
              <div className="font-display text-2xl font-extrabold text-[#24963F]">
                {impact?.measured.totalMealsRescued ?? 0}
              </div>
              <div className="text-[11px] font-semibold text-[#696969]">Measured Meals Rescued</div>
            </div>
            <div className="rounded-xl bg-[#FFF0F1] p-4">
              <div className="font-display text-2xl font-extrabold text-[#E23744]">
                ₹{impact?.measured.customerMoneySavedInr ?? 0}
              </div>
              <div className="text-[11px] font-semibold text-[#696969]">Customer Savings</div>
            </div>
          </div>
          <Link
            to="/impact"
            className="inline-block text-xs font-bold text-[#E23744] hover:underline"
          >
            Open Full Impact &amp; Conversion Methodology &rarr;
          </Link>
        </div>
      </div>
    </div>
  );
};
