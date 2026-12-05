const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const { execSync } = require('child_process');
const p = new PrismaClient();

(async () => {
  const passwordHash = bcrypt.hashSync('Demo123!', 12);
  const categories = await p.category.findMany({ where: { type: 'MARKETPLACE' } });
  const catByName = Object.fromEntries(categories.map(c => [c.name, c.id]));

  const items = [
    { email: 'seller1@tau.edu.ph', name: 'Juan Dela Cruz', title: 'Scientific Calculator Casio FX-991EX', category: 'Electronics', price: 120000 },
    { email: 'seller2@tau.edu.ph', name: 'Maria Santos', title: 'Organic Chemistry Textbook (Brown)', category: 'Books & Notes', price: 45000 },
    { email: 'seller3@tau.edu.ph', name: 'Pedro Reyes', title: 'TAU PE Uniform Set (Medium)', category: 'Uniforms & Wear', price: 35000 },
    { email: 'seller4@tau.edu.ph', name: 'Ana Garcia', title: 'Handmade TAU Logo Keychain', category: 'Art & Crafts', price: 8000 },
    { email: 'seller5@tau.edu.ph', name: 'Luis Mendoza', title: 'Mini Rice Cooker 1.8L', category: 'Dorm Items', price: 89000 },
  ];

  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const user = await p.user.upsert({
      where: { email: it.email },
      update: {},
      create: {
        email: it.email,
        username: 'seller' + (i + 1),
        passwordHash,
        fullName: it.name,
        schoolIdNumber: '2024-000' + (i + 1),
        courseOrDept: 'BS Agriculture',
        phone: '0917000000' + (i + 1),
        role: 'STUDENT',
        status: 'VERIFIED',
        emailVerified: new Date(),

      },
    });

    await p.listing.create({
      data: {
        sellerId: user.id,
        categoryId: catByName[it.category],
        type: 'PRODUCT',
        title: it.title,
        description: 'Lightly used, in good condition. Meetup at campus safe spot.',
        condition: 'USED_GOOD',
        priceCentavos: it.price,
        stock: 1,
        status: 'ACTIVE',
      },
    });
    console.log('Created listing:', it.title, 'by', it.email);
  }

  await p.$disconnect();
  try {
    execSync('npx tsx scripts/sync-trust.ts', { stdio: 'inherit', cwd: process.cwd() });
  } catch (e) {
    console.warn('Trust score sync failed (run `npm run trust:sync` manually):', e);
  }
  console.log('Done.');
})();
