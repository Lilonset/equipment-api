import { Router } from 'express';
import authRoutes from './auth.routes.js';
import usersRoutes from './users.routes.js';
import locationsRoutes from './locations.routes.js';
import equipmentRoutes from './equipment.routes.js';
import movementsRoutes from './movements.routes.js';

const router = Router();

// Публичная проверка работоспособности (доступна guest)
router.get('/health', (_req, res) => res.status(200).json({ status: 'ok' }));

router.use('/auth', authRoutes);
router.use('/users', usersRoutes);
router.use('/locations', locationsRoutes);
router.use('/equipment', equipmentRoutes);
router.use('/movements', movementsRoutes);

export default router;
