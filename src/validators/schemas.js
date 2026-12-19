import { z } from 'zod';

const trimmed = (min, max, label) =>
  z
    .string({ required_error: `${label} обязательно`, invalid_type_error: `${label} должно быть строкой` })
    .trim()
    .min(min, `${label}: минимум ${min} симв.`)
    .max(max, `${label}: максимум ${max} симв.`);

const id = z.coerce.number({ invalid_type_error: 'id должен быть числом' }).int('id должен быть целым').positive('id должен быть положительным');

const requireAtLeastOneField = (obj) => Object.keys(obj).length > 0;
const atLeastOneMessage = { message: 'Передайте хотя бы одно поле для изменения' };

// ---------- Общие ----------
export const idParamSchema = z.object({ id });

// ---------- Auth ----------
export const registerSchema = z.object({
  email: z.string({ required_error: 'email обязателен' }).trim().toLowerCase().email('Некорректный email').max(254),
  name: trimmed(2, 100, 'name'),
  password: z
    .string({ required_error: 'password обязателен' })
    .min(8, 'password: минимум 8 символов')
    .max(72, 'password: максимум 72 символа')
    .regex(/[A-Za-z]/, 'password должен содержать букву')
    .regex(/\d/, 'password должен содержать цифру'),
});

export const loginSchema = z.object({
  email: z.string({ required_error: 'email обязателен' }).trim().toLowerCase().email('Некорректный email'),
  password: z.string({ required_error: 'password обязателен' }).min(1, 'password обязателен'),
});

// ---------- Users ----------
export const updateRoleSchema = z
  .object({ role: z.enum(['user', 'admin'], { errorMap: () => ({ message: "role должна быть 'user' или 'admin'" }) }) })
  .strict();

// ---------- Locations ----------
const locationFields = {
  name: trimmed(2, 100, 'name'),
  description: z.string().trim().max(500, 'description: максимум 500 симв.').nullish(),
};

export const createLocationSchema = z.object(locationFields);
export const updateLocationSchema = z.object(locationFields).partial().strict().refine(requireAtLeastOneField, atLeastOneMessage);

// ---------- Equipment ----------
export const equipmentStatuses = ['IN_USE', 'IN_STORAGE', 'REPAIR', 'WRITTEN_OFF'];
const status = z.enum(equipmentStatuses, {
  errorMap: () => ({ message: `status должен быть одним из: ${equipmentStatuses.join(', ')}` }),
});

const purchaseDate = z.coerce.date({ invalid_type_error: 'purchaseDate: ожидается дата в формате YYYY-MM-DD' });

const equipmentFields = {
  name: trimmed(2, 150, 'name'),
  inventoryNumber: trimmed(1, 50, 'inventoryNumber'),
  serialNumber: z.string().trim().max(100).nullish(),
  status,
  purchaseDate: purchaseDate.nullish(),
  notes: z.string().trim().max(1000, 'notes: максимум 1000 симв.').nullish(),
};

export const createEquipmentSchema = z.object({
  ...equipmentFields,
  status: status.optional(),
  locationId: id,
});

// locationId менять через PATCH нельзя — только через создание перемещения (POST /api/movements)
export const updateEquipmentSchema = z
  .object(equipmentFields)
  .partial()
  .strict({ message: 'Недопустимое поле. Местоположение меняется только через POST /api/movements' })
  .refine(requireAtLeastOneField, atLeastOneMessage);

const pagination = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
};

export const listEquipmentQuerySchema = z.object({
  ...pagination,
  status: status.optional(),
  locationId: id.optional(),
  search: z.string().trim().min(1).max(100).optional(),
});

export const listLocationsQuerySchema = z.object({ ...pagination });

// ---------- Movements ----------
export const createMovementSchema = z.object({
  equipmentId: id,
  toLocationId: id,
  comment: z.string().trim().max(500, 'comment: максимум 500 симв.').nullish(),
});

export const listMovementsQuerySchema = z.object({
  ...pagination,
  equipmentId: id.optional(),
  locationId: id.optional(),
});
