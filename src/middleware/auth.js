import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

// Проверяет заголовок Authorization: Bearer <token>.
// Кладёт в req.user данные ТОЛЬКО из подписанного токена (id, role).
export function requireAuth(req, _res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return next(ApiError.unauthorized('Отсутствует токен: используйте заголовок Authorization: Bearer <token>'));
  }

  try {
    const payload = jwt.verify(token, config.jwt.secret, { algorithms: ['HS256'] });
    req.user = { id: Number(payload.sub), role: payload.role };
    return next();
  } catch (err) {
    const message = err.name === 'TokenExpiredError' ? 'Срок действия токена истёк' : 'Недействительный токен';
    return next(ApiError.unauthorized(message));
  }
}

// Фабрика middleware: пропускает только указанные роли. Использовать после requireAuth.
export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user) return next(ApiError.unauthorized());
    if (!roles.includes(req.user.role)) {
      return next(ApiError.forbidden(`Доступ запрещён. Требуется роль: ${roles.join(' или ')}`));
    }
    return next();
  };
}
