import React from 'react';
import { ChevronLeft, ChevronRight, LogOut, X } from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';

export interface DashboardNavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  end?: boolean;
}

interface DashboardSidebarProps {
  brandTitle: string;
  roleLabel: string;
  navItems: DashboardNavItem[];
  collapsed: boolean;
  mobileOpen: boolean;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
  onLogout: () => void;
}

export const DashboardSidebar: React.FC<DashboardSidebarProps> = ({
  brandTitle,
  roleLabel,
  navItems,
  collapsed,
  mobileOpen,
  onToggleCollapse,
  onCloseMobile,
  onLogout,
}) => {
  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
      isActive
        ? 'bg-[#FFF0F1] text-[#E23744] font-semibold border border-[#E23744]/20'
        : 'text-[#696969] hover:bg-[#F8F8F8] hover:text-[#1C1C1C]'
    }`;

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex flex-col border-r border-[#E8E8E8] bg-white transition-all duration-200 lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        } ${collapsed ? 'lg:w-20' : 'w-64'}`}
      >
        <div className="flex h-16 items-center justify-between border-b border-[#E8E8E8] px-4">
          <Link to={navItems[0]?.to || '/'} className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E23744] font-display text-sm font-extrabold text-white shadow-sm">
              FS
            </span>
            {!collapsed && (
              <div className="min-w-0">
                <div className="truncate font-display text-sm font-bold text-[#1C1C1C]">
                  {brandTitle}
                </div>
                <div className="truncate text-[10px] font-semibold uppercase tracking-wider text-[#24963F]">
                  {roleLabel}
                </div>
              </div>
            )}
          </Link>

          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close sidebar"
            className="rounded-lg p-1 text-[#696969] hover:bg-[#F8F8F8] lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden rounded-lg border border-[#E8E8E8] p-1 text-[#696969] hover:bg-[#F8F8F8] hover:text-[#1C1C1C] lg:inline-flex"
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {navItems.map((item) => (
            <NavLink
              key={`${item.to}-${item.label}`}
              to={item.to}
              end={item.end}
              onClick={onCloseMobile}
              title={collapsed ? item.label : undefined}
              className={linkClass}
            >
              <span className="shrink-0">{item.icon}</span>
              {!collapsed && <span className="truncate">{item.label}</span>}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-[#E8E8E8] p-3">
          <button
            type="button"
            onClick={onLogout}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-[#DC2626] transition hover:bg-[#FEF2F2]"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Sign out</span>}
          </button>
        </div>
      </aside>
    </>
  );
};
