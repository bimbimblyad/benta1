import { auth } from '@/auth';
import { redirect } from 'next/navigation';
import { NewEventForm } from '@/components/events/NewEventForm';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Create Event — e-benTAU' };

export default async function NewEventPage() {
  const session = await auth();
  const role = (session?.user as any)?.role;

  // Verified members may submit events for review; admins publish immediately.
  const status = (session?.user as any)?.status;
  if (role !== 'ADMIN' && status !== 'VERIFIED') {
    redirect('/events');
  }

  return <NewEventForm />;
}