import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Initializing Super Admin...');

  const superAdminEmail = 'superadmin@example.com';
  const superAdminPassword = 'password123'; // Users should change this immediately
  const passwordHash = await bcrypt.hash(superAdminPassword, 10);

  const existingAdmin = await prisma.user.findUnique({
    where: { email: superAdminEmail }
  });

  if (existingAdmin) {
    console.log(`✅ Super Admin already exists with email: ${superAdminEmail}`);
  } else {
    await prisma.user.create({
      data: {
        email: superAdminEmail,
        password_hash: passwordHash,
        first_name: 'Super',
        last_name: 'Admin',
        user_type: 'SUPER_ADMIN',
        is_active: true,
      },
    });
    console.log(`✅ Super Admin created successfully!`);
    console.log(`📧 Email: ${superAdminEmail}`);
    console.log(`🔑 Password: ${superAdminPassword}`);
    console.log(`⚠️  Please log in and change your password immediately.`);
  }
}

main()
  .catch((e) => {
    console.error('❌ Error during super admin initialization:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
