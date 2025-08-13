import { PrismaClient, Role, UserStatus } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const ownerUsername = 'guide';
  const ownerEmail = 'ingwannu@gmail.com';
  const ownerPhone = '01050191935';
  const ownerPassword = 'ddkcy1914';

  const existingOwner = await prisma.user.findFirst({ where: { OR: [{ username: ownerUsername }, { email: ownerEmail }] } });
  if (existingOwner) {
    console.log('Owner already exists. Skipping seed.');
    return;
  }

  const passwordHash = await bcrypt.hash(ownerPassword, 12);
  await prisma.user.create({
    data: {
      username: ownerUsername,
      email: ownerEmail,
      phone: ownerPhone,
      passwordHash,
      role: Role.OWNER,
      status: UserStatus.ACTIVE,
      metadata: {},
    },
  });
  console.log('Seeded owner account.');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
}).finally(async () => {
  await prisma.$disconnect();
});