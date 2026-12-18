import React from 'react';
import { Percent, Sparkles } from 'lucide-react';

interface DiscountBadgeProps {
  discountPercent: number;
  label?: string;
  variant?: 'red' | 'green' | 'amber' | 'dark';
  size?: 'sm' | 'md';
  className?: string;
}

export const DiscountBadge: React.FC<DiscountBadgeProps> = ({
  discountPercent,
  label,
  variant = 'red',
  size = 'sm',
  className = '',
}) => {
  const variantClasses = {
    red: 'bg-[#E23744] text-white',
    green: 'bg-[#24963F] text-white',
    amber: 'bg-[#F5A623] text-white',
    dark: 'bg-[#1C1C1C]/90 text-white',
  }[variant];

  const sizeClasses =
    size === 'md' ? 'px-3 py-1 text-xs rounded-lg' : 'px-2.5 py-0.5 text-[11px] rounded-md';

  return (
    <span
      className={`inline-flex items-center gap-1 font-bold tracking-tight shadow-sm ${variantClasses} ${sizeClasses} ${className}`}
    >
      {label ? (
        <>
          <Sparkles className="h-3 w-3 shrink-0" />
          {label}
        </>
      ) : (
        <>
          <Percent className="h-3 w-3 shrink-0" />
          {discountPercent}% OFF
        </>
      )}
    </span>
  );
};
