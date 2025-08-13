import { PrismaClient, Role, UserStatus } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

beforeAll(async () => {
  await prisma.refreshToken.deleteMany({});
  const owner = await prisma.user.findFirst({ where: { username: 'guide' } });
  if (!owner) {
    const passwordHash = await bcrypt.hash('ddkcy1914', 12);
    await prisma.user.create({ data: { username: 'guide', email: 'ingwannu@gmail.com', phone: '01050191935', passwordHash, role: Role.OWNER, status: UserStatus.ACTIVE } });
  }
  const admin = await prisma.user.findFirst({ where: { username: 'admin1' } });
  if (!admin) {
    const passwordHash = await bcrypt.hash('adminpass', 12);
    await prisma.user.create({ data: { username: 'admin1', email: 'admin1@example.com', phone: '01011112222', passwordHash, role: Role.ADMIN, status: UserStatus.ACTIVE } });
  }
});

afterAll(async () => {
  await prisma.$disconnect();
});