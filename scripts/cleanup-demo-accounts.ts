import { prisma } from '../src/lib/prisma';
import { syncAllTrustScoresSafe } from '../src/lib/trust/sync';

/**
 * Removes the seeded/demo student accounts and the content they own, while
 * keeping the temporary admin (admin@tau.edu.ph) and any real account.
 *
 * Run with: npx tsx scripts/cleanup-demo-accounts.ts
 */
const DEMO_EMAILS = [
  'kentlee@tau.edu.ph',
  'abish@tau.edu.ph',
  'james@tau.edu.ph',
  'marco@tau.edu.ph',
  'angela@tau.edu.ph',
  'christian@tau.edu.ph',
  'bea@tau.edu.ph',
  'maria@tau.edu.ph',
  'kdtomas2020@tau.edu.ph',
  'juan@tau.edu.ph',
];

async function main() {
  const demoUsers = await prisma.user.findMany({
    where: { email: { in: DEMO_EMAILS } },
    select: { id: true, email: true, fullName: true },
  });

  if (demoUsers.length === 0) {
    console.log('No demo accounts found. Nothing to remove.');
    return;
  }

  const demoIds = demoUsers.map((user) => user.id);
  const businesses = await prisma.business.findMany({
    where: { ownerId: { in: demoIds } },
    select: { id: true },
  });
  const businessIds = businesses.map((business) => business.id);

  const removed = await prisma.$transaction(
    async (tx) => {
      // Events do not cascade from User, so remove them explicitly.
      const events = await tx.event.deleteMany({
        where: {
          OR: [
            { organizerUserId: { in: demoIds } },
            ...(businessIds.length ? [{ businessId: { in: businessIds } }] : []),
          ],
        },
      });

      // Orders restrict user deletion; deleting them also removes order items,
      // payments, disputes and reviews attached to the order.
      const orders = await tx.order.deleteMany({
        where: { OR: [{ buyerId: { in: demoIds } }, { sellerId: { in: demoIds } }] },
      });

      const payouts = await tx.payout.deleteMany({
        where: { sellerId: { in: demoIds } },
      });

      // Belt-and-braces: reviews also restrict user deletion.
      const reviews = await tx.review.deleteMany({
        where: { OR: [{ reviewerId: { in: demoIds } }, { revieweeId: { in: demoIds } }] },
      });

      const users = await tx.user.deleteMany({ where: { id: { in: demoIds } } });

      return {
        events: events.count,
        orders: orders.count,
        payouts: payouts.count,
        reviews: reviews.count,
        users: users.count,
      };
    },
    { timeout: 120_000 }
  );

  // Conversations that only contained demo members are now empty.
  const emptyConversations = await prisma.conversation.deleteMany({
    where: { members: { none: {} } },
  });

  // Recompute the remaining accounts from their real activity.
  const trust = await syncAllTrustScoresSafe();

  const remaining = await prisma.user.findMany({
    select: { email: true, username: true, role: true, status: true },
    orderBy: { createdAt: 'asc' },
  });

  console.log(
    JSON.stringify(
      {
        demoAccountsFound: demoUsers.map((user) => user.email),
        removed,
        emptyConversationsRemoved: emptyConversations.count,
        trust,
        remaining,
      },
      null,
      2
    )
  );
}

main()
  .catch((error) => {
    console.error('[cleanup] failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
