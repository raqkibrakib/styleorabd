import React from 'react';
import { LoginClient } from '@/components/LoginClient';
import { isAdminBootstrapAvailable } from '@/lib/server/auth';

export const dynamic = 'force-dynamic';

export default function LoginPage() {
  return <LoginClient initialAdminBootstrap={isAdminBootstrapAvailable()} />;
}
