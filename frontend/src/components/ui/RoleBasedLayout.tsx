import React, { useState } from 'react';
import { DashboardHeader } from './DashboardHeader';
import { DashboardNavItem, DashboardSidebar } from './DashboardSidebar';

interface RoleBasedLayoutProps {
  brandTitle: string;
  roleLabel: string;
  userName?: string;
  navItems: DashboardNavItem[];
  onLogout: () => void;
  footerText?: string;
  headerRightSlot?: React.ReactNode;
  children: React.ReactNode;
}

export const RoleBasedLayout: React.FC<RoleBasedLayoutProps> = ({
  brandTitle,
  roleLabel,
  userName,
  navItems,
  onLogout,
  footerText = 'FeastSave Partner Operations — Save Food. Save Money.',
  headerRightSlot,
  children,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-[#F8F8F8] text-[#1C1C1C]">
      <DashboardSidebar
        brandTitle={brandTitle}
        roleLabel={roleLabel}
        navItems={navItems}
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        onToggleCollapse={() => setCollapsed((v) => !v)}
        onCloseMobile={() => setMobileOpen(false)}
        onLogout={onLogout}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <DashboardHeader
          title={brandTitle}
          roleLabel={roleLabel}
          userName={userName}
          onOpenMobileMenu={() => setMobileOpen(true)}
          onLogout={onLogout}
          rightSlot={headerRightSlot}
        />

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 lg:px-8">{children}</main>

        <footer className="border-t border-[#E8E8E8] bg-white px-4 py-3 text-center text-xs text-[#696969]">
          {footerText}
        </footer>
      </div>
    </div>
  );
};
