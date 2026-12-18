import React from 'react';

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon?: React.ReactNode;
  accent?: 'red' | 'green' | 'amber' | 'neutral';
  trend?: string;
  className?: string;
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  icon,
  accent = 'red',
  trend,
  className = '',
}) => {
  const iconBg = {
    red: 'bg-[#FFF0F1] text-[#E23744]',
    green: 'bg-[#EAF7EE] text-[#24963F]',
    amber: 'bg-[#FEF6E7] text-[#F5A623]',
    neutral: 'bg-[#F8F8F8] text-[#1C1C1C]',
  }[accent];

  return (
    <div
      className={`rounded-2xl border border-[#E8E8E8] bg-white p-5 shadow-card transition hover:shadow-elevated ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-[#696969]">{title}</p>
          <p className="mt-2 font-display text-2xl font-bold text-[#1C1C1C]">{value}</p>
        </div>
        {icon && (
          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${iconBg}`}>
            {icon}
          </div>
        )}
      </div>
      {(subtitle || trend) && (
        <div className="mt-3 flex items-center justify-between gap-2 text-xs">
          {subtitle && <span className="text-[#696969]">{subtitle}</span>}
          {trend && <span className="font-semibold text-[#24963F]">{trend}</span>}
        </div>
      )}
    </div>
  );
};
