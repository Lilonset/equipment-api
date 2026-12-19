import { Prisma } from '@prisma/client';
import { ApiError } from '../utils/ApiError.js';

// 404 для несуществующих маршрутов
export function notFound(req, _res, next) {
  next(ApiError.notFound(`Маршрут ${req.method} ${req.originalUrl} не найден`));
}

// Централизованная обработка ошибок: всегда отвечает JSON
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  // Некорректный JSON в теле запроса
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: { status: 400, message: 'Некорректный JSON в теле запроса' } });
  }

  // Известные ошибки Prisma
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      const fields = Array.isArray(err.meta?.target) ? err.meta.target.join(', ') : 'поле';
      return res.status(409).json({ error: { status: 409, message: `Запись с таким значением уже существует (${fields})` } });
    }
    if (err.code === 'P2025') {
      return res.status(404).json({ error: { status: 404, message: 'Запись не найдена' } });
    }
    if (err.code === 'P2003') {
      return res.status(409).json({ error: { status: 409, message: 'Нарушение связи: запись связана с другими данными или связанная запись не существует' } });
    }
  }

  if (err instanceof ApiError) {
    const body = { status: err.status, message: err.message };
    if (err.details) body.details = err.details;
    return res.status(err.status).json({ error: body });
  }

  // Неожиданная ошибка: детали только в лог, клиенту — общий ответ
  console.error(err);
  return res.status(500).json({ error: { status: 500, message: 'Внутренняя ошибка сервера' } });
}
