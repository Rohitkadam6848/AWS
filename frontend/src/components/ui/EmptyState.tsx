import React from 'react';
import { Utensils } from 'lucide-react';

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  className = '',
}) => (
  <div
    className={`flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#E8E8E8] bg-[#F8F8F8] px-6 py-12 text-center ${className}`}
  >
    <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-white text-[#E23744] shadow-sm border border-[#E8E8E8]">
      {icon || <Utensils className="h-5 w-5" />}
    </div>
    <h3 className="font-display text-base font-semibold text-[#1C1C1C]">{title}</h3>
    {description && <p className="mt-1 max-w-md text-sm text-[#696969]">{description}</p>}
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        className="mt-4 rounded-xl bg-[#E23744] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#CB202D]"
      >
        {actionLabel}
      </button>
    )}
  </div>
);
