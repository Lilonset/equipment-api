import { prisma } from '../config/prisma.js';
import { ApiError } from '../utils/ApiError.js';

// Связанный запрос Prisma include/select: место и автор записи (без passwordHash)
const equipmentInclude = {
  location: { select: { id: true, name: true } },
  createdBy: { select: { id: true, name: true } },
};

export async function listEquipment({ page, limit, status, locationId, search }) {
  const where = {
    ...(status && { status }),
    ...(locationId && { locationId }),
    ...(search && {
      OR: [
        { name: { contains: search, mode: 'insensitive' } },
        { inventoryNumber: { contains: search, mode: 'insensitive' } },
        { serialNumber: { contains: search, mode: 'insensitive' } },
      ],
    }),
  };

  const [data, total] = await prisma.$transaction([
    prisma.equipment.findMany({
      where,
      include: equipmentInclude,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { id: 'asc' },
    }),
    prisma.equipment.count({ where }),
  ]);

  return { data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}

export async function getEquipmentById(id) {
  const item = await prisma.equipment.findUnique({ where: { id }, include: equipmentInclude });
  if (!item) throw ApiError.notFound('Оборудование не найдено');
  return item;
}

// Чтение связанной сущности: история перемещений конкретного оборудования
export async function listEquipmentMovements(id) {
  await getEquipmentById(id);
  return prisma.movement.findMany({
    where: { equipmentId: id },
    include: {
      fromLocation: { select: { id: true, name: true } },
      toLocation: { select: { id: true, name: true } },
      movedBy: { select: { id: true, name: true } },
    },
    orderBy: [{ movedAt: 'desc' }, { id: 'desc' }],
  });
}

// userId берётся из JWT (req.user.id), а не из тела запроса
export async function createEquipment(data, userId) {
  const { locationId, ...fields } = data;

  const location = await prisma.location.findUnique({ where: { id: locationId } });
  if (!location) throw ApiError.notFound('Место размещения не найдено');

  // Оборудование и запись «первичное размещение» создаются атомарно
  return prisma.equipment.create({
    data: {
      ...fields,
      location: { connect: { id: locationId } },
      createdBy: { connect: { id: userId } },
      movements: {
        create: {
          toLocation: { connect: { id: locationId } },
          movedBy: { connect: { id: userId } },
          comment: 'Первичное размещение',
        },
      },
    },
    include: equipmentInclude,
  });
}

// Права: владелец записи (создатель) или admin
async function loadOwnedEquipment(id, user) {
  const item = await prisma.equipment.findUnique({ where: { id } });
  if (!item) throw ApiError.notFound('Оборудование не найдено');
  if (user.role !== 'admin' && item.createdById !== user.id) {
    throw ApiError.forbidden('Изменять и удалять можно только своё оборудование (или быть администратором)');
  }
  return item;
}

export async function updateEquipment(id, data, user) {
  await loadOwnedEquipment(id, user);
  return prisma.equipment.update({ where: { id }, data, include: equipmentInclude });
}

export async function deleteEquipment(id, user) {
  await loadOwnedEquipment(id, user);
  await prisma.equipment.delete({ where: { id } });
}
