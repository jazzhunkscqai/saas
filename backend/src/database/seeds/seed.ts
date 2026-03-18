import { DataSource } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { typeOrmConfig } from '../../config/typeorm.config';
import { User } from '../../users/user.entity';
import { UserRole } from '../../common/enums';

async function seed() {
  const dataSource = new DataSource(typeOrmConfig);
  await dataSource.initialize();

  console.log('🌱 Seeding database...');

  // Create Master Admin only
  // Other entities (Business, Branch, Students, etc.) should be created via the app
  // since they now use multi-tenant databases
  
  const existingMasterAdmin = await dataSource.getRepository(User).findOne({
    where: { email: 'mudasir.cqai@gmail.com' }
  });

  if (!existingMasterAdmin) {
    const masterAdmin = dataSource.getRepository(User).create({
      name: 'Master Admin',
      email: 'mudasir.cqai@gmail.com',
      password: await bcrypt.hash('Ayesha@802543#00', 10),
      role: UserRole.MASTER_ADMIN,
    });
    await dataSource.getRepository(User).save(masterAdmin);
    console.log('✅ Master Admin created: mudasir.cqai@gmail.com');
  } else {
    console.log('ℹ️ Master Admin already exists');
  }

  console.log('');
  console.log('🎉 Database seeding complete!');
  console.log('');
  console.log('📝 Notes:');
  console.log('   - Master Admin can create Businesses via the app');
  console.log('   - Each Business gets its own isolated database');
  console.log('   - Super Admins, Branches, Students, etc. are created per-business');
  console.log('');

  await dataSource.destroy();
}

seed().catch((error) => {
  console.error('❌ Seeding failed:', error);
  process.exit(1);
});
