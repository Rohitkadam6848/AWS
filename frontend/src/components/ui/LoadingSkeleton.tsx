import React from 'react';

interface LoadingSkeletonProps {
  count?: number;
  variant?: 'card' | 'list' | 'stat';
  className?: string;
}

export const LoadingSkeleton: React.FC<LoadingSkeletonProps> = ({
  count = 4,
  variant = 'card',
  className = '',
}) => {
  const items = Array.from({ length: count });

  if (variant === 'stat') {
    return (
      <div className={`grid gap-4 sm:grid-cols-2 lg:grid-cols-4 ${className}`}>
        {items.map((_, i) => (
          <div
            key={i}
            className="animate-pulse rounded-2xl border border-[#E8E8E8] bg-white p-5 space-y-3"
          >
            <div className="h-3 w-24 rounded bg-[#F0F0F0]" />
            <div className="h-7 w-20 rounded bg-[#E8E8E8]" />
            <div className="h-3 w-32 rounded bg-[#F8F8F8]" />
          </div>
        ))}
      </div>
    );
  }

  if (variant === 'list') {
    return (
      <div className={`space-y-3 ${className}`}>
        {items.map((_, i) => (
          <div
            key={i}
            className="animate-pulse rounded-2xl border border-[#E8E8E8] bg-white p-4 flex items-center justify-between gap-4"
          >
            <div className="space-y-2 flex-1">
              <div className="h-4 w-48 rounded bg-[#E8E8E8]" />
              <div className="h-3 w-72 rounded bg-[#F4F4F4]" />
            </div>
            <div className="h-9 w-24 rounded-xl bg-[#F0F0F0]" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className={`grid gap-5 sm:grid-cols-2 lg:grid-cols-4 ${className}`}>
      {items.map((_, i) => (
        <div
          key={i}
          className="animate-pulse overflow-hidden rounded-2xl border border-[#E8E8E8] bg-white"
        >
          <div className="aspect-[16/10] bg-[#F2F2F2]" />
          <div className="p-4 space-y-3">
            <div className="h-3 w-28 rounded bg-[#F0F0F0]" />
            <div className="h-4 w-44 rounded bg-[#E8E8E8]" />
            <div className="h-3 w-36 rounded bg-[#F4F4F4]" />
            <div className="flex items-center justify-between pt-2 border-t border-[#F0F0F0]">
              <div className="h-5 w-16 rounded bg-[#E8E8E8]" />
              <div className="h-8 w-20 rounded-xl bg-[#F0F0F0]" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};
