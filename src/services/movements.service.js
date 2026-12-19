import { prisma } from '../config/prisma.js';
import { ApiError } from '../utils/ApiError.js';

const movementInclude = {
  equipment: { select: { id: true, name: true, inventoryNumber: true } },
  fromLocation: { select: { id: true, name: true } },
  toLocation: { select: { id: true, name: true } },
  movedBy: { select: { id: true, name: true } },
};

export async function listMovements({ page, limit, equipmentId, locationId }) {
  const where = {
    ...(equipmentId && { equipmentId }),
    ...(locationId && { OR: [{ fromLocationId: locationId }, { toLocationId: locationId }] }),
  };

  const [data, total] = await prisma.$transaction([
    prisma.movement.findMany({
      where,
      include: movementInclude,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: [{ movedAt: 'desc' }, { id: 'desc' }],
    }),
    prisma.movement.count({ where }),
  ]);

  return { data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}

export async function getMovementById(id) {
  const movement = await prisma.movement.findUnique({ where: { id }, include: movementInclude });
  if (!movement) throw ApiError.notFound('Перемещение не найдено');
  return movement;
}

// Перемещение: запись в истории + обновление текущего местоположения — в одной транзакции.
// movedById берётся из JWT.
export async function createMovement({ equipmentId, toLocationId, comment }, userId) {
  return prisma.$transaction(async (tx) => {
    const equipment = await tx.equipment.findUnique({ where: { id: equipmentId } });
    if (!equipment) throw ApiError.notFound('Оборудование не найдено');

    const target = await tx.location.findUnique({ where: { id: toLocationId } });
    if (!target) throw ApiError.notFound('Место назначения не найдено');

    if (equipment.status === 'WRITTEN_OFF') {
      throw ApiError.conflict('Списанное оборудование перемещать нельзя');
    }
    if (equipment.locationId === toLocationId) {
      throw ApiError.conflict('Оборудование уже находится в этом месте');
    }

    await tx.equipment.update({ where: { id: equipmentId }, data: { locationId: toLocationId } });

    return tx.movement.create({
      data: {
        equipmentId,
        fromLocationId: equipment.locationId,
        toLocationId,
        movedById: userId,
        comment: comment ?? null,
      },
      include: movementInclude,
    });
  });
}
