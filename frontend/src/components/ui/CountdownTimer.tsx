import React, { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';

interface CountdownTimerProps {
  deadlineIso: string;
  compact?: boolean;
  className?: string;
}

function getRemainingInfo(deadlineIso: string): { label: string; urgent: boolean; closed: boolean } {
  const diffMs = new Date(deadlineIso).getTime() - Date.now();
  if (Number.isNaN(diffMs) || diffMs <= 0) {
    return { label: 'Closed', urgent: true, closed: true };
  }
  const totalMins = Math.floor(diffMs / 60000);
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  const label = hrs > 0 ? `${hrs}h ${mins}m left` : `${mins}m left`;
  return { label, urgent: totalMins <= 60, closed: false };
}

export const CountdownTimer: React.FC<CountdownTimerProps> = ({
  deadlineIso,
  compact = false,
  className = '',
}) => {
  const [info, setInfo] = useState(() => getRemainingInfo(deadlineIso));

  useEffect(() => {
    setInfo(getRemainingInfo(deadlineIso));
    const id = setInterval(() => {
      setInfo(getRemainingInfo(deadlineIso));
    }, 30000);
    return () => clearInterval(id);
  }, [deadlineIso]);

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md font-medium ${
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
      } ${
        info.closed
          ? 'bg-[#DC2626] text-white'
          : info.urgent
            ? 'bg-[#FFF0F1] text-[#E23744] border border-[#E23744]/25'
            : 'bg-[#1C1C1C]/75 text-white backdrop-blur-sm'
      } ${className}`}
    >
      <Clock className="h-3 w-3 shrink-0" />
      {info.label}
    </span>
  );
};
