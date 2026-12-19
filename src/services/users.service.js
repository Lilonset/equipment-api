import { prisma } from '../config/prisma.js';
import { ApiError } from '../utils/ApiError.js';
import { publicUserSelect } from './auth.service.js';

export function listUsers() {
  return prisma.user.findMany({ select: publicUserSelect, orderBy: { id: 'asc' } });
}

export async function updateUserRole(targetId, role, actorId) {
  if (targetId === actorId) {
    throw ApiError.badRequest('Нельзя изменить собственную роль');
  }
  const user = await prisma.user.findUnique({ where: { id: targetId } });
  if (!user) throw ApiError.notFound('Пользователь не найден');

  return prisma.user.update({ where: { id: targetId }, data: { role }, select: publicUserSelect });
}
