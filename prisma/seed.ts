// prisma/seed.ts — Run with: npx tsx prisma/seed.ts
import { PrismaClient } from '@prisma/client';
import { hash } from 'bcryptjs';
import { execSync } from 'child_process';
import { DEFAULT_SAFE_SPOTS, HAZARD_SPOTS, SAFE_SPOT_PINS } from '../src/lib/safe-spots';

const prisma = new PrismaClient();

// Type helpers for Prisma enums (since they're not exported from @prisma/client)
type Role = 'STUDENT' | 'EMPLOYEE' | 'ADMIN' | 'MODERATOR';
type UserStatus = 'PENDING' | 'VERIFIED' | 'REJECTED' | 'SUSPENDED';
type ListingType = 'PRODUCT' | 'SERVICE';
type ItemCondition = 'NEW' | 'USED_GOOD' | 'USED_FAIR' | 'UPCYCLED' | 'DIGITAL';
type ListingStatus = 'DRAFT' | 'ACTIVE' | 'SOLD_OUT' | 'HIDDEN' | 'REMOVED';
type TutorStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
type NeedStatus = 'OPEN' | 'AWARDED' | 'CLOSED';

async function main() {
  // This seed wipes existing data and recreates demo accounts. Never let it run
  // against a real deployment by accident.
  if (process.env.ALLOW_DEMO_SEED !== 'true') {
    console.error(
      'Refusing to seed demo data. Set ALLOW_DEMO_SEED=true only when you intend to reset a local development database.'
    );
    process.exitCode = 1;
    return;
  }

  console.log('🌱 Seeding e-benTAU database...');

  // Clean existing data
  await prisma.$transaction([
    prisma.message.deleteMany(),
    prisma.conversationMember.deleteMany(),
    prisma.conversation.deleteMany(),
    prisma.notification.deleteMany(),
    prisma.auditLog.deleteMany(),
    prisma.appeal.deleteMany(),
    prisma.sanction.deleteMany(),
    prisma.report.deleteMany(),
    prisma.eventRsvp.deleteMany(),
    prisma.event.deleteMany(),
    prisma.promotion.deleteMany(),
    prisma.material.deleteMany(),
    prisma.tutoringSession.deleteMany(),
    prisma.tutorAvailability.deleteMany(),
    prisma.tutorProfile.deleteMany(),
    prisma.needComment.deleteMany(),
    prisma.needMedia.deleteMany(),
    prisma.needThread.deleteMany(),
    prisma.review.deleteMany(),
    prisma.payout.deleteMany(),
    prisma.ledgerEntry.deleteMany(),
    prisma.wallet.deleteMany(),
    prisma.dispute.deleteMany(),
    prisma.refund.deleteMany(),
    prisma.payment.deleteMany(),
    prisma.orderItem.deleteMany(),
    prisma.order.deleteMany(),
    prisma.cartItem.deleteMany(),
    prisma.favorite.deleteMany(),
    prisma.listingMedia.deleteMany(),
    prisma.listing.deleteMany(),
    prisma.businessSupporter.deleteMany(),
    prisma.business.deleteMany(),
    prisma.sellerProfile.deleteMany(),
    prisma.user.deleteMany(),
    prisma.category.deleteMany(),
    prisma.safeSpot.deleteMany(),
    prisma.hazardSpot.deleteMany(),
    prisma.setting.deleteMany(),
  ]);

  // ---------- CATEGORIES ----------
  const categories = await Promise.all([
    prisma.category.create({ data: { name: 'Books & Notes', slug: 'books-notes', type: 'MARKETPLACE' } }),
    prisma.category.create({ data: { name: 'Electronics', slug: 'electronics', type: 'MARKETPLACE' } }),
    prisma.category.create({ data: { name: 'Uniforms & Wear', slug: 'uniforms-wear', type: 'MARKETPLACE' } }),
    prisma.category.create({ data: { name: 'Art & Crafts', slug: 'art-crafts', type: 'MARKETPLACE' } }),
    prisma.category.create({ data: { name: 'Food & Treats', slug: 'food-treats', type: 'MARKETPLACE' } }),
    prisma.category.create({ data: { name: 'Dorm Items', slug: 'dorm-items', type: 'MARKETPLACE' } }),
    prisma.category.create({ data: { name: 'Others', slug: 'others', type: 'MARKETPLACE' } }),
    prisma.category.create({ data: { name: 'Campus Services', slug: 'campus-services', type: 'SERVICE' } }),
    prisma.category.create({ data: { name: 'Commissions', slug: 'commissions', type: 'SERVICE' } }),
    prisma.category.create({ data: { name: 'Other Services', slug: 'other-services', type: 'SERVICE' } }),
    prisma.category.create({ data: { name: 'General', slug: 'general', type: 'NEED' } }),
    prisma.category.create({ data: { name: 'Looking to Buy', slug: 'looking-to-buy', type: 'NEED' } }),
    prisma.category.create({ data: { name: 'Need a Service', slug: 'need-a-service', type: 'NEED' } }),
    prisma.category.create({ data: { name: 'Other', slug: 'other', type: 'NEED' } }),
  ]);
  const catMap = Object.fromEntries(categories.map(c => [c.name, c.id]));
  console.log(`  ✅ ${categories.length} categories`);

  // ---------- SAFE SPOTS ----------
  const spots = await Promise.all(
    DEFAULT_SAFE_SPOTS.map((spot) =>
      prisma.safeSpot.create({
        data: {
          ...spot,
          pinX: SAFE_SPOT_PINS[spot.name]?.x ?? spot.lat,
          pinY: SAFE_SPOT_PINS[spot.name]?.y ?? spot.lng,
        },
      })
    )
  );
  console.log(`  ✅ ${spots.length} safe meetup spots`);

  // ---------- HAZARD AREAS ----------
  const hazards = await Promise.all(
    HAZARD_SPOTS.map((hazard) =>
      prisma.hazardSpot.create({
        data: {
          name: hazard.name,
          reason: hazard.reason,
          tip: hazard.tip,
          pinX: hazard.pin.x,
          pinY: hazard.pin.y,
        },
      })
    )
  );
  console.log(`  ✅ ${hazards.length} hazard areas`);

  // ---------- USERS ----------
  const pw = await hash('Demo123!', 12);

  const admin = await prisma.user.create({
    data: {
      email: 'admin@tau.edu.ph', username: 'admin', passwordHash: pw, fullName: 'Admin TAU',
      schoolIdNumber: 'TAU-ADM-001', role: 'ADMIN', status: 'VERIFIED',
      courseOrDept: 'OSAS', phone: '09170000001',
    },
  });

  const users = await Promise.all([
    prisma.user.create({ data: { email: 'kentlee@tau.edu.ph', username: 'kentlee', passwordHash: pw, fullName: 'Kentlee Tomas', schoolIdNumber: 'TAU-2024-0001', role: 'STUDENT', status: 'VERIFIED', courseOrDept: 'BSIT 3A', phone: '09170000010' } }),
    prisma.user.create({ data: { email: 'abish@tau.edu.ph', username: 'abish', passwordHash: pw, fullName: 'Abish Bete', schoolIdNumber: 'TAU-2024-0002', role: 'STUDENT', status: 'VERIFIED', courseOrDept: 'BSIT 3A', phone: '09170000011' } }),
    prisma.user.create({ data: { email: 'james@tau.edu.ph', username: 'james', passwordHash: pw, fullName: 'James Lamorena', schoolIdNumber: 'TAU-2024-0003', role: 'STUDENT', status: 'VERIFIED', courseOrDept: 'BSIT 3A', phone: '09170000012' } }),
    prisma.user.create({ data: { email: 'marco@tau.edu.ph', username: 'marco', passwordHash: pw, fullName: 'Marco Santos', schoolIdNumber: 'TAU-2024-0100', role: 'STUDENT', status: 'VERIFIED', courseOrDept: 'BSCS 2A', phone: '09170000020' } }),
    prisma.user.create({ data: { email: 'angela@tau.edu.ph', username: 'angela', passwordHash: pw, fullName: 'Angela Cruz', schoolIdNumber: 'TAU-2024-0101', role: 'STUDENT', status: 'VERIFIED', courseOrDept: 'BSA 2B', phone: '09170000021' } }),
    prisma.user.create({ data: { email: 'bea@tau.edu.ph', username: 'bea', passwordHash: pw, fullName: 'Bea Villanueva', schoolIdNumber: 'TAU-2024-0102', role: 'STUDENT', status: 'VERIFIED', courseOrDept: 'BSHM 1A', phone: '09170000022' } }),
    prisma.user.create({ data: { email: 'christian@tau.edu.ph', username: 'christian', passwordHash: pw, fullName: 'Christian Reyes', schoolIdNumber: 'TAU-2024-0103', role: 'STUDENT', status: 'VERIFIED', courseOrDept: 'BSCE 4A', phone: '09170000023' } }),
    prisma.user.create({ data: { email: 'maria@tau.edu.ph', username: 'maria', passwordHash: pw, fullName: 'Maria Garcia', schoolIdNumber: 'TAU-2024-0104', role: 'STUDENT', status: 'VERIFIED', courseOrDept: 'BSEd 3B', phone: '09170000024' } }),
  ]);
  console.log(`  ✅ ${users.length + 1} users (1 admin + ${users.length} students)`);

  // ---------- LISTINGS ----------
  const listings = await Promise.all([
    prisma.listing.create({ data: { sellerId: users[3].id, type: 'PRODUCT', title: 'Calculus Early Transcendentals 8th Ed', description: 'Slightly highlighted but all pages intact. Includes solution manual photocopy.', categoryId: catMap['Books & Notes'], condition: 'USED_GOOD', priceCentavos: 45000, stock: 1, status: 'ACTIVE', media: { create: [{ url: '/images/products/calculus-book.jpg', kind: 'IMAGE', order: 0 }] } } }),
    prisma.listing.create({ data: { sellerId: users[4].id, type: 'PRODUCT', title: 'TAU Official Embroidered Polo Shirt (Medium)', description: 'Brand new, still in packaging. Official TAU merch from university store.', categoryId: catMap['Uniforms & Wear'], condition: 'NEW', priceCentavos: 35000, stock: 3, status: 'ACTIVE', media: { create: [{ url: '/images/products/tau-polo-shirt.jpg', kind: 'IMAGE', order: 0 }] } } }),
    prisma.listing.create({ data: { sellerId: users[6].id, type: 'PRODUCT', title: 'Casio fx-991ES Plus Scientific Calculator', description: 'Still works perfectly. Selling because I upgraded to fx-991CW. Includes pouch.', categoryId: catMap['Electronics'], condition: 'USED_GOOD', priceCentavos: 85000, stock: 1, status: 'ACTIVE', media: { create: [{ url: '/images/products/scientific-calculator.jpg', kind: 'IMAGE', order: 0 }] } } }),
    prisma.listing.create({ data: { sellerId: users[5].id, type: 'PRODUCT', title: 'Handmade Crochet Sunflower Keychain', description: 'Handcrafted with love! Available in yellow, pink, and lavender. Great gift for friends.', categoryId: catMap['Art & Crafts'], condition: 'NEW', priceCentavos: 12000, stock: 10, status: 'ACTIVE', media: { create: [{ url: '/images/products/crochet-keychain.jpg', kind: 'IMAGE', order: 0 }] } } }),
    prisma.listing.create({ data: { sellerId: users[3].id, type: 'PRODUCT', title: 'Econ 201 Study Pack (Notes + Past Exams)', description: 'Complete semester notes, mind maps, and 3 past exam papers with answers. Great for finals prep.', categoryId: catMap['Books & Notes'], condition: 'DIGITAL', priceCentavos: 15000, stock: 999, status: 'ACTIVE', media: { create: [{ url: '/images/products/econ-study-pack.jpg', kind: 'IMAGE', order: 0 }] } } }),
    prisma.listing.create({ data: { sellerId: users[7].id, type: 'SERVICE', title: 'Logo Design & Branding for Student Orgs', description: 'I design logos, banners, and social media templates for student orgs and thesis projects. Turnaround: 3-5 days.', categoryId: catMap['Commissions'], condition: 'DIGITAL', priceCentavos: 50000, slots: 5, turnaroundDays: 5, status: 'ACTIVE', media: { create: [{ url: '/images/products/logo-design.jpg', kind: 'IMAGE', order: 0 }] } } }),
    prisma.listing.create({ data: { sellerId: users[0].id, type: 'PRODUCT', title: 'Desk Lamp (LED, USB-powered)', description: 'Perfect for dorm study sessions. White light, adjustable brightness. Minor scratches.', categoryId: catMap['Dorm Items'], condition: 'USED_FAIR', priceCentavos: 25000, stock: 1, status: 'ACTIVE', media: { create: [{ url: '/images/products/led-desk-lamp.jpg', kind: 'IMAGE', order: 0 }] } } }),
    prisma.listing.create({ data: { sellerId: users[1].id, type: 'PRODUCT', title: 'Homemade Turon & Banana Cue (Pre-order)', description: 'Fresh turon and banana cue every Friday! Order by Thursday 6 PM. ₱15 each, minimum 5 pieces.', categoryId: catMap['Food & Treats'], condition: 'NEW', priceCentavos: 7500, stock: 50, status: 'ACTIVE', media: { create: [{ url: '/images/products/turon-banana-cue.jpg', kind: 'IMAGE', order: 0 }] } } }),
  ]);
  console.log(`  ✅ ${listings.length} listings`);

  // ---------- EVENTS ----------
  const events = await Promise.all([
    prisma.event.create({ data: { id: 'event-spring-sellout-2026', organizerUserId: admin.id, title: 'TAU Spring Sell-Out: Books & Gear', description: 'Campus-wide sale of textbooks, notes, gadgets, and dorm essentials. Bring your unused items and find great deals from fellow TAU students.', type: 'CAMPUS_PROMO', startsAt: new Date('2026-12-12T09:00:00+08:00'), endsAt: new Date('2026-12-12T17:00:00+08:00'), locationTag: 'Administration Building Atrium', bannerUrl: '/images/events/spring-sellout.jpg', status: 'APPROVED' } }),
    prisma.event.create({ data: { id: 'event-study-skills-fair-2026', organizerUserId: admin.id, title: 'Thesis & Study Skills Fair', description: 'Learn research shortcuts, citation tools, and exam prep tips from peer tutors and the University Library team. Free for all verified TAU students.', type: 'CAMPUS_PROMO', startsAt: new Date('2026-12-18T13:00:00+08:00'), endsAt: new Date('2026-12-18T16:00:00+08:00'), locationTag: 'University Library Conference Room', bannerUrl: '/images/events/study-skills-fair.jpg', status: 'APPROVED' } }),
    prisma.event.create({ data: { id: 'event-campus-food-fest-2026', organizerUserId: admin.id, title: 'Campus Food Fest: Turon & Treats', description: 'Student food businesses serve freshly made turon, banana cue, and other campus favorites. Pre-order through the marketplace or buy on site.', type: 'POPUP_SHOP', startsAt: new Date('2026-12-20T10:00:00+08:00'), endsAt: new Date('2026-12-20T18:00:00+08:00'), locationTag: 'Campus Food Court', bannerUrl: '/images/events/campus-food-fest.jpg', status: 'APPROVED' } }),
  ]);
  console.log(`  ✅ ${events.length} events`);

  // ---------- NEED THREADS ----------
  const needs = await Promise.all([
    prisma.needThread.create({ data: { authorId: users[2].id, title: 'Looking for a working Arduino Uno board', body: 'Need an Arduino Uno for our IoT thesis project. Must be in working condition. Budget flexible. Anyone selling or lending?', categoryId: catMap['Looking to Buy'], budgetMinCentavos: 30000, budgetMaxCentavos: 60000, status: 'OPEN' } }),
    prisma.needThread.create({ data: { authorId: users[4].id, title: 'Need someone to print & bind my thesis manuscript', body: 'Final defense is next week. Need 5 copies, hardbound, A4. Can anyone recommend or offer this service?', categoryId: catMap['Need a Service'], budgetMinCentavos: 50000, budgetMaxCentavos: 80000, status: 'OPEN' } }),
    prisma.needThread.create({ data: { authorId: users[7].id, title: 'Free SAP notes for ABM/Accounting students?', body: 'Does anyone have notes or reviewers for SAP certification prep? Willing to trade my Marketing Management notes.', categoryId: catMap['General'], status: 'OPEN' } }),
  ]);
  console.log(`  ✅ ${needs.length} need threads`);

  // ---------- TUTOR PROFILES ----------
  const tutors = await Promise.all([
    prisma.tutorProfile.create({ data: { userId: users[3].id, subjects: ['Data Structures', 'Algorithms', 'Java Programming'], rateCentavos: 15000, bio: 'BSCS Dean\'s Lister. I explain concepts using visual diagrams and step-by-step code walkthroughs. No homework solving!', status: 'APPROVED', availability: { create: [{ weekday: 1, startTime: '09:00', endTime: '11:00' }, { weekday: 3, startTime: '14:00', endTime: '16:00' }, { weekday: 5, startTime: '10:00', endTime: '12:00' }] } } }),
    prisma.tutorProfile.create({ data: { userId: users[6].id, subjects: ['Calculus 1', 'Calculus 2', 'Physics', 'Engineering Mechanics'], rateCentavos: 20000, bio: 'Engineering student, 4 semesters of tutoring experience. I use real-world examples to make math intuitive.', status: 'APPROVED', availability: { create: [{ weekday: 2, startTime: '13:00', endTime: '15:00' }, { weekday: 4, startTime: '09:00', endTime: '11:00' }] } } }),
    prisma.tutorProfile.create({ data: { userId: users[7].id, subjects: ['Academic Writing', 'Research Methods', 'APA Formatting'], rateCentavos: 0, isFree: true, bio: 'Education major with a passion for writing. Free tutoring to help fellow students with thesis writing and research methodology.', status: 'APPROVED', availability: { create: [{ weekday: 1, startTime: '15:00', endTime: '17:00' }, { weekday: 3, startTime: '15:00', endTime: '17:00' }] } } }),
  ]);
  console.log(`  ✅ ${tutors.length} tutor profiles`);

  // ---------- SETTINGS ----------
  await prisma.setting.createMany({
    data: [
      { key: 'platform_fee_bps', valueJson: 0 },
      { key: 'order_expiry_minutes', valueJson: 30 },
      { key: 'auto_release_hours', valueJson: 72 },
      { key: 'dispute_window_hours', valueJson: 72 },
      { key: 'allowed_email_domains', valueJson: [] },
      { key: 'paymongo_mode', valueJson: 'test' },
    ],
  });
  console.log('  ✅ Platform settings');

  // Sync trust scores from real signals so seeded accounts don't show stale/hardcoded values.
  try {
    execSync('npx tsx scripts/sync-trust.ts', { stdio: 'inherit', cwd: process.cwd() });
  } catch (e) {
    console.warn('  ! Trust score sync failed (run `npm run trust:sync` manually):', e);
  }

  console.log('\n🎉 Seed complete! Demo login: any user email with password "Demo123!"');
  console.log('   Admin: admin@tau.edu.ph / Demo123!');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
