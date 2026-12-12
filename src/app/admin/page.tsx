import React from 'react';
import { AdminDashboardClient } from '@/components/AdminDashboardClient';
import { getAuthenticatedUser, isAdminBootstrapAvailable } from '@/lib/server/auth';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const [initialUser, initialAdminBootstrap] = await Promise.all([
    getAuthenticatedUser(),
    Promise.resolve(isAdminBootstrapAvailable()),
  ]);

  return (
    <AdminDashboardClient
      initialAdminBootstrap={initialAdminBootstrap}
      initialUser={initialUser}
    />
  );
}
