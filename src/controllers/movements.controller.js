import { asyncHandler } from '../utils/asyncHandler.js';
import * as service from '../services/movements.service.js';

export const list = asyncHandler(async (req, res) => {
  res.status(200).json(await service.listMovements(req.validated.query));
});

export const getById = asyncHandler(async (req, res) => {
  res.status(200).json({ data: await service.getMovementById(req.validated.params.id) });
});

export const create = asyncHandler(async (req, res) => {
  res.status(201).json({ data: await service.createMovement(req.validated.body, req.user.id) });
});
