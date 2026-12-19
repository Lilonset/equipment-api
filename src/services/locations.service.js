import { prisma } from '../config/prisma.js';
import { ApiError } from '../utils/ApiError.js';

export async function listLocations({ page, limit }) {
  const [data, total] = await prisma.$transaction([
    prisma.location.findMany({
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { id: 'asc' },
      // связанный запрос: количество оборудования в каждом месте
      include: { _count: { select: { equipment: true } } },
    }),
    prisma.location.count(),
  ]);
  return { data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}

export async function getLocationById(id) {
  const location = await prisma.location.findUnique({
    where: { id },
    include: { _count: { select: { equipment: true } } },
  });
  if (!location) throw ApiError.notFound('Место размещения не найдено');
  return location;
}

// Чтение связанной сущности: оборудование, которое сейчас находится в месте
export async function listLocationEquipment(id) {
  await getLocationById(id);
  return prisma.equipment.findMany({
    where: { locationId: id },
    select: { id: true, name: true, inventoryNumber: true, status: true },
    orderBy: { id: 'asc' },
  });
}

export function createLocation(data) {
  return prisma.location.create({ data });
}

export async function updateLocation(id, data) {
  await getLocationById(id);
  return prisma.location.update({ where: { id }, data });
}

export async function deleteLocation(id) {
  const location = await getLocationById(id);
  if (location._count.equipment > 0) {
    throw ApiError.conflict('Нельзя удалить место: в нём находится оборудование');
  }
  const movements = await prisma.movement.count({
    where: { OR: [{ fromLocationId: id }, { toLocationId: id }] },
  });
  if (movements > 0) {
    throw ApiError.conflict('Нельзя удалить место: оно присутствует в истории перемещений');
  }
  await prisma.location.delete({ where: { id } });
}
