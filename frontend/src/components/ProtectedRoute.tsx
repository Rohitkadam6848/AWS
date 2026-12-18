import React from 'react';
import { useSelector } from 'react-redux';
import { Link, Navigate, Outlet } from 'react-router-dom';
import { RootState } from '../store/store';
import { UserRole } from '../types/api';

export function getHomeRouteForRole(role?: UserRole | null): string {
  switch (role) {
    case 'RESTAURANT_PARTNER':
      return '/dashboard/restaurant';
    case 'FESTIVAL_ORGANIZER':
      return '/dashboard/festival';
    case 'DELIVERY_PARTNER':
      return '/dashboard/delivery';
    case 'NGO_PARTNER':
      return '/dashboard/ngo';
    case 'ADMIN':
      return '/dashboard/admin';
    default:
      return '/';
  }
}

interface Props {
  allowedRoles?: UserRole[];
  children?: React.ReactNode;
}

export const ProtectedRoute: React.FC<Props> = ({ allowedRoles, children }) => {
  const { user, token } = useSelector((s: RootState) => s.auth);

  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <div className="mx-auto max-w-xl p-10 text-center">
        <div className="rounded-3xl border border-red-200 bg-white p-8 shadow-sm">
          <h1 className="font-display text-2xl font-bold text-red-700">Access Restricted</h1>
          <p className="mt-2 text-sm text-muted">
            Your signed-in role ({user.role.replace(/_/g, ' ')}) is not authorized to view this
            workspace.
          </p>
          <Link
            to={getHomeRouteForRole(user.role)}
            className="mt-5 inline-block rounded-xl bg-primary px-5 py-2.5 text-xs font-bold text-white"
          >
            Return to Your Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return children ? <>{children}</> : <Outlet />;
};

export const RoleGuard = ProtectedRoute;
