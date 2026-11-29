import { PrismaClient, UserProfile, UserStatus } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const department = await prisma.department.upsert({
    where: { id: '00000000-0000-4000-8000-000000000001' },
    update: {},
    create: {
      id: '00000000-0000-4000-8000-000000000001',
      name: 'Tecnologia',
      description: 'Departamento padrão (seed local)',
    },
  });

  const passwordHash = await bcrypt.hash('Admin@123', 12);

  await prisma.user.upsert({
    where: { email: 'admin@brt.local' },
    update: {},
    create: {
      email: 'admin@brt.local',
      name: 'Administrador BRT',
      passwordHash,
      profile: UserProfile.ADMIN,
      status: UserStatus.ACTIVE,
      departmentId: department.id,
      activatedAt: new Date(),
    },
  });

  await prisma.user.upsert({
    where: { email: 'colaborador@brt.local' },
    update: {},
    create: {
      email: 'colaborador@brt.local',
      name: 'Colaborador BRT',
      passwordHash,
      profile: UserProfile.COLLABORATOR,
      status: UserStatus.ACTIVE,
      departmentId: department.id,
      activatedAt: new Date(),
    },
  });
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });