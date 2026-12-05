import React from 'react';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { redirect } from 'next/navigation';
import AdminNav from '@/components/admin/AdminNav';

// Admin pages are always request-dependent (session + live moderation counts).
export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== 'ADMIN') {
    redirect('/home');
  }

  const [pendingVerifications, pendingListings, openReports] = await Promise.all([
    prisma.user.count({ where: { status: 'PENDING' } }),
    prisma.listing.count({ where: { status: 'PENDING_REVIEW' } }),
    prisma.report.count({ where: { status: { in: ['OPEN', 'REVIEWING'] } } }),
  ]);

  return (
    <>
      <AdminNav
        badges={{
          verifications: pendingVerifications,
          listings: pendingListings,
          reports: openReports,
        }}
      />
      {children}
    </>
  );
}
