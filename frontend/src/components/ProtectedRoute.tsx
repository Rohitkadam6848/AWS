import React from 'react';
import { useSelector } from 'react-redux';
import { Navigate } from 'react-router-dom';
import { RootState } from '../store/store';
import { UserRole } from '../types/api';

interface Props {
  allowedRoles?: UserRole[];
  children: React.ReactNode;
}

export const ProtectedRoute: React.FC<Props> = ({ allowedRoles, children }) => {
  const { user, token } = useSelector((s: RootState) => s.auth);

  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <div className="mx-auto max-w-xl p-10 text-center">
        <h1 className="font-display text-2xl font-bold text-red-700">Access Denied</h1>
        <p className="mt-2 text-sm text-ink/70">
          Your role ({user.role}) does not have permission to access this dashboard.
        </p>
      </div>
    );
  }

  return <>{children}</>;
};
