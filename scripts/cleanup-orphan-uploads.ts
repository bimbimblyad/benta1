import { prisma } from '../src/lib/prisma';
import fs from 'fs/promises';
import path from 'path';

/**
 * Deletes upload files that are no longer referenced by any database row.
 * Run after removing accounts/content so demo media does not linger on disk.
 *
 * Dry run (default): npx tsx scripts/cleanup-orphan-uploads.ts
 * Delete for real:   npx tsx scripts/cleanup-orphan-uploads.ts --apply
 */

const APPLY = process.argv.includes('--apply');

const ROOTS = [
  path.join(process.cwd(), 'public', 'uploads'),
  path.join(process.cwd(), 'private', 'uploads'),
];

/**
 * Database keys look like `uploads/<folder>/<file>` for private files and
 * `/uploads/<folder>/<file>` for public ones. Return every on-disk form so a
 * referenced file is never treated as an orphan.
 */
function normalize(value: string): string[] {
  const cleaned = value.trim().replace(/^\/+/, '').split('?')[0].split('#')[0];
  if (!cleaned.startsWith('uploads/')) return [];
  return [cleaned, `public/${cleaned}`, `private/${cleaned}`];
}

function collectStrings(value: unknown, into: Set<string>) {
  if (typeof value === 'string') {
    for (const key of normalize(value)) into.add(key);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectStrings(item, into);
    return;
  }
  if (value && typeof value === 'object') {
    for (const item of Object.values(value)) collectStrings(item, into);
  }
}

async function walk(dir: string): Promise<string[]> {
  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return [];
  }
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await walk(full)));
    else if (entry.isFile()) files.push(full);
  }
  return files;
}

async function main() {
  const referenced = new Set<string>();

  const users = await prisma.user.findMany({
    select: { idPhotoKey: true, avatarUrl: true, coverUrl: true },
  });
  for (const user of users) {
    for (const value of [user.idPhotoKey, user.avatarUrl, user.coverUrl]) {
      if (value) collectStrings(value, referenced);
    }
  }

  const businesses = await prisma.business.findMany({ select: { logo: true, banner: true } });
  for (const business of businesses) {
    collectStrings([business.logo, business.banner], referenced);
  }

  const listingMedia = await prisma.listingMedia.findMany({ select: { url: true } });
  for (const media of listingMedia) collectStrings(media.url, referenced);

  const needMedia = await prisma.needMedia.findMany({ select: { url: true } });
  for (const media of needMedia) collectStrings(media.url, referenced);

  const needComments = await prisma.needComment.findMany({ select: { attachments: true } });
  for (const comment of needComments) collectStrings(comment.attachments, referenced);

  const events = await prisma.event.findMany({ select: { bannerUrl: true } });
  for (const event of events) collectStrings(event.bannerUrl, referenced);

  const materials = await prisma.material.findMany({ select: { fileKey: true } });
  for (const material of materials) collectStrings(material.fileKey, referenced);

  const promotions = await prisma.promotion.findMany({ select: { mediaKey: true } });
  for (const promotion of promotions) collectStrings(promotion.mediaKey, referenced);

  const messages = await prisma.message.findMany({ select: { mediaKey: true } });
  for (const message of messages) collectStrings(message.mediaKey, referenced);

  const reviews = await prisma.review.findMany({ select: { mediaUrls: true } });
  for (const review of reviews) collectStrings(review.mediaUrls, referenced);

  const reports = await prisma.report.findMany({ select: { evidence: true } });
  for (const report of reports) collectStrings(report.evidence, referenced);

  const removed: string[] = [];
  const kept: string[] = [];

  for (const root of ROOTS) {
    for (const file of await walk(root)) {
      const relative = path.relative(process.cwd(), file).split(path.sep).join('/');
      if (referenced.has(relative)) {
        kept.push(relative);
      } else {
        removed.push(relative);
        if (APPLY) await fs.unlink(file);
      }
    }
  }

  console.log(
    JSON.stringify(
      { mode: APPLY ? 'apply' : 'dry-run', referenced: referenced.size, kept, removed },
      null,
      2
    )
  );
}

main()
  .catch((error) => {
    console.error('[cleanup-uploads] failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
