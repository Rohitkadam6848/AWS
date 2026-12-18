import React from 'react';

interface PriceDisplayProps {
  currentPrice: number;
  originalPrice?: number;
  size?: 'sm' | 'md' | 'lg';
  showSavings?: boolean;
  className?: string;
}

export const PriceDisplay: React.FC<PriceDisplayProps> = ({
  currentPrice,
  originalPrice,
  size = 'md',
  showSavings = true,
  className = '',
}) => {
  const savings = originalPrice && originalPrice > currentPrice ? originalPrice - currentPrice : 0;

  const priceCls =
    size === 'lg'
      ? 'text-2xl font-bold text-[#1C1C1C]'
      : size === 'sm'
        ? 'text-sm font-bold text-[#1C1C1C]'
        : 'text-lg font-bold text-[#1C1C1C]';

  return (
    <div className={className}>
      <div className="flex items-baseline gap-1.5">
        <span className={priceCls}>₹{currentPrice}</span>
        {originalPrice && originalPrice > currentPrice && (
          <span className="text-xs text-[#696969] line-through">₹{originalPrice}</span>
        )}
      </div>
      {showSavings && savings > 0 && (
        <p className="text-[11px] font-semibold text-[#24963F]">Save ₹{savings} on this meal</p>
      )}
    </div>
  );
};
