const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // 1. Hyperparameters (single row)
  const hp = await prisma.hyperparameter.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      min_credits: 19,
      max_credits: 21,
      points_per_credit: 50,
      base_points: 1000,
      workshop_credit_cap: 4,
      thesis_credit_deduction: 4,
      thesis_point_deduction: 200,
      cis_credit_deduction: 2,
      cis_point_deduction: 100,
      area_interest_penalty: 10,
      prebid_penalty: 10,
      min_enrollment_pct: 10,
    },
  });
  console.log('✓ Hyperparameters seeded');

  // 2. Areas (9 areas as per IIM Indore IPM curriculum)
  const areaData = [
    { area_name: 'Finance', has_historical_courses: true },
    { area_name: 'Marketing', has_historical_courses: true },
    { area_name: 'Operations & Supply Chain', has_historical_courses: true },
    { area_name: 'Strategy', has_historical_courses: true },
    { area_name: 'Human Resources & OB', has_historical_courses: true },
    { area_name: 'Economics', has_historical_courses: true },
    { area_name: 'Information Systems', has_historical_courses: true },
    { area_name: 'Communication & Soft Skills', has_historical_courses: false },
    { area_name: 'General Management', has_historical_courses: true },
  ];

  const areas = [];
  for (const a of areaData) {
    const area = await prisma.area.upsert({
      where: { area_name: a.area_name },
      update: {},
      create: a,
    });
    areas.push(area);
  }
  console.log(`✓ ${areas.length} areas seeded`);

  // 3. Bidding phases
  const phases = ['AREA_INTEREST', 'PRE_BIDDING', 'FINAL_BIDDING'];
  for (const phaseName of phases) {
    await prisma.biddingPhase.upsert({
      where: { phase_name: phaseName },
      update: {},
      create: { phase_name: phaseName, is_open: false },
    });
  }
  console.log('✓ 3 bidding phases seeded');

  // 4. Default admin account
  const adminPassword = process.env.ADMIN_SEED_PASSWORD || 'ChangeMe@1234';
  const passwordHash = await bcrypt.hash(adminPassword, 12);
  const admin = await prisma.admin.upsert({
    where: { username: 'admin' },
    update: {},
    create: {
      username: 'admin',
      password_hash: passwordHash,
      name: 'Portal Administrator',
    },
  });
  console.log(`✓ Default admin created (username: admin, password: ${adminPassword})`);
  console.log('  ⚠️  IMPORTANT: Change this password immediately after first login!');

  console.log('\nDatabase seeded successfully.');
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
