import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../config/prisma.js';
import { config } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

// Поля пользователя, которые разрешено отдавать клиенту (БЕЗ passwordHash)
export const publicUserSelect = {
  id: true,
  email: true,
  name: true,
  role: true,
  createdAt: true,
};

// Хеш для «холостой» проверки, чтобы время ответа не выдавало существование email
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', 10);

export async function register({ email, name, password }) {
  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) throw ApiError.conflict('Пользователь с таким email уже зарегистрирован');

  const passwordHash = await bcrypt.hash(password, config.bcryptRounds);

  // Публичная регистрация ВСЕГДА создаёт роль user (роль из тела запроса игнорируется)
  return prisma.user.create({
    data: { email, name, passwordHash, role: 'user' },
    select: publicUserSelect,
  });
}

export async function login({ email, password }) {
  const user = await prisma.user.findUnique({ where: { email } });
  const ok = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);

  if (!user || !ok) throw ApiError.unauthorized('Неверный email или пароль');

  const token = jwt.sign({ role: user.role }, config.jwt.secret, {
    subject: String(user.id),
    expiresIn: config.jwt.expiresIn,
    algorithm: 'HS256',
  });

  return {
    token,
    tokenType: 'Bearer',
    expiresIn: config.jwt.expiresIn,
    user: { id: user.id, email: user.email, name: user.name, role: user.role },
  };
}

export async function getMe(userId) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: publicUserSelect });
  if (!user) throw ApiError.unauthorized('Пользователь токена больше не существует');
  return user;
}
