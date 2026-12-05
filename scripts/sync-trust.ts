import { prisma } from '../src/lib/prisma';
import { syncAllTrustScoresSafe } from '../src/lib/trust/sync';

/**
 * Recompute every stored trust score once.
 * Usage: npm run trust:sync
 */
async function main() {
  const { count } = await syncAllTrustScoresSafe();
  console.log(`[trust] synced ${count} user${count === 1 ? '' : 's'}`);
}

main()
  .catch((error) => {
    console.error('[trust] sync failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
