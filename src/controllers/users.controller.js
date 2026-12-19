import { asyncHandler } from '../utils/asyncHandler.js';
import * as usersService from '../services/users.service.js';

export const list = asyncHandler(async (_req, res) => {
  res.status(200).json({ data: await usersService.listUsers() });
});

export const updateRole = asyncHandler(async (req, res) => {
  const user = await usersService.updateUserRole(req.validated.params.id, req.validated.body.role, req.user.id);
  res.status(200).json({ data: user });
});
