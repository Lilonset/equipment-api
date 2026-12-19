import { ApiError } from '../utils/ApiError.js';

// validate(schema, 'body' | 'query' | 'params') — проверка и приведение типов через zod.
// Результат сохраняется в req.validated[source].
export const validate = (schema, source = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[source]);
  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      field: issue.path.join('.') || source,
      message: issue.message,
    }));
    return next(ApiError.badRequest('Ошибка валидации данных', details));
  }
  req.validated = { ...(req.validated || {}), [source]: result.data };
  return next();
};
