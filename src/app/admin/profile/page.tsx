import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import { SettingsForm } from '@/components/settings/SettingsForm';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Profile Settings — e-benTAU Admin' };

export default async function AdminProfileSettingsPage() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== 'ADMIN') {
    redirect('/home');
  }

  const userId = (session.user as any).id;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      username: true,
      fullName: true,
      courseOrDept: true,
      phone: true,
      bio: true,
      socialHandle: true,
      avatarUrl: true,
      coverUrl: true,
      role: true,
      status: true,
      createdAt: true,
    },
  });

  if (!user) {
    redirect('/login');
  }

  return (
    <div className="min-h-screen bg-[#f5faf6] px-4 py-8">
      <div className="max-w-3xl mx-auto space-y-6">
        <Link
          href="/admin"
          className="inline-flex items-center gap-1 text-sm text-[#4b7a5e] hover:text-[#16a34a]"
        >
          <ShieldCheck className="w-4 h-4" />
          Back to admin dashboard
        </Link>

        <header>
          <h1 className="font-display text-3xl font-black text-[#0c1f13]">Profile Settings</h1>
          <p className="text-sm text-[#4b7a5e] mt-1">
            Manage your administrator profile picture, details, and password.
          </p>
        </header>

        <SettingsForm
          user={{
            email: user.email,
            username: user.username ?? '',
            fullName: user.fullName,
            courseOrDept: user.courseOrDept,
            phone: user.phone,
            bio: user.bio ?? '',
            socialHandle: user.socialHandle ?? '',
            avatarUrl: user.avatarUrl ?? '',
            coverUrl: user.coverUrl ?? '',
            role: user.role,
            status: user.status,
            createdAt: user.createdAt.toISOString(),
          }}
        />
      </div>
    </div>
  );
}
