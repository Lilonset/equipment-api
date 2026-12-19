import { PrismaClient } from '@prisma/client';
import './env.js';

// Единственный экземпляр клиента Prisma на всё приложение
export const prisma = new PrismaClient();
