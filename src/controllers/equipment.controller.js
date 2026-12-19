import { asyncHandler } from '../utils/asyncHandler.js';
import * as service from '../services/equipment.service.js';

export const list = asyncHandler(async (req, res) => {
  res.status(200).json(await service.listEquipment(req.validated.query));
});

export const getById = asyncHandler(async (req, res) => {
  res.status(200).json({ data: await service.getEquipmentById(req.validated.params.id) });
});

export const listMovements = asyncHandler(async (req, res) => {
  res.status(200).json({ data: await service.listEquipmentMovements(req.validated.params.id) });
});

export const create = asyncHandler(async (req, res) => {
  // Владелец записи — пользователь из JWT, а не из тела запроса
  res.status(201).json({ data: await service.createEquipment(req.validated.body, req.user.id) });
});

export const update = asyncHandler(async (req, res) => {
  res.status(200).json({ data: await service.updateEquipment(req.validated.params.id, req.validated.body, req.user) });
});

export const remove = asyncHandler(async (req, res) => {
  await service.deleteEquipment(req.validated.params.id, req.user);
  res.status(200).json({ message: 'Оборудование удалено' });
});
