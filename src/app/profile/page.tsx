import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

/**
 * The navbar/footer link to `/profile`; there is no single profile "id" in the
 * URL, so send the user to their own profile page.
 */
export default async function MyProfilePage() {
  const session = await auth();

  if (!session?.user) {
    redirect('/login?callbackUrl=/profile');
  }

  const userId = (session.user as any).id;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { username: true },
  });
  redirect(`/profile/${encodeURIComponent(user?.username || userId)}`);
}
