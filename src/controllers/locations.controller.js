import { asyncHandler } from '../utils/asyncHandler.js';
import * as service from '../services/locations.service.js';

export const list = asyncHandler(async (req, res) => {
  res.status(200).json(await service.listLocations(req.validated.query));
});

export const getById = asyncHandler(async (req, res) => {
  res.status(200).json({ data: await service.getLocationById(req.validated.params.id) });
});

export const listEquipment = asyncHandler(async (req, res) => {
  res.status(200).json({ data: await service.listLocationEquipment(req.validated.params.id) });
});

export const create = asyncHandler(async (req, res) => {
  res.status(201).json({ data: await service.createLocation(req.validated.body) });
});

export const update = asyncHandler(async (req, res) => {
  res.status(200).json({ data: await service.updateLocation(req.validated.params.id, req.validated.body) });
});

export const remove = asyncHandler(async (req, res) => {
  await service.deleteLocation(req.validated.params.id);
  res.status(200).json({ message: 'Место размещения удалено' });
});
