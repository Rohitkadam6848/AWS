import React from 'react';
import { LogOut, Menu } from 'lucide-react';
import { NotificationCenter } from '../NotificationCenter';

interface DashboardHeaderProps {
  title: string;
  userName?: string;
  roleLabel: string;
  onOpenMobileMenu: () => void;
  onLogout: () => void;
  rightSlot?: React.ReactNode;
}

export const DashboardHeader: React.FC<DashboardHeaderProps> = ({
  title,
  userName,
  roleLabel,
  onOpenMobileMenu,
  onLogout,
  rightSlot,
}) => {
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[#E8E8E8] bg-white px-4 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="rounded-xl border border-[#E8E8E8] p-2 text-[#1C1C1C] hover:bg-[#F8F8F8] lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <h1 className="truncate font-display text-base font-bold text-[#1C1C1C] sm:text-lg">
            {title}
          </h1>
          <p className="hidden text-xs text-[#696969] sm:block">{roleLabel}</p>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        {rightSlot}
        <NotificationCenter />
        {userName && (
          <div className="hidden items-center gap-2 rounded-full border border-[#E8E8E8] bg-[#F8F8F8] px-3 py-1.5 text-xs sm:flex">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#E23744] font-bold text-white">
              {userName.charAt(0).toUpperCase()}
            </span>
            <span className="font-semibold text-[#1C1C1C]">{userName}</span>
          </div>
        )}
        <button
          type="button"
          onClick={onLogout}
          aria-label="Logout"
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8E8E8] px-3 py-1.5 text-xs font-semibold text-[#696969] transition hover:border-[#E23744]/40 hover:bg-[#FFF0F1] hover:text-[#E23744]"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Logout</span>
        </button>
      </div>
    </header>
  );
};
