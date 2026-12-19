import { Router } from 'express';
import * as controller from '../controllers/users.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParamSchema, updateRoleSchema } from '../validators/schemas.js';

const router = Router();

// Весь раздел — только для администратора
router.use(requireAuth, requireRole('admin'));

router.get('/', controller.list);
router.patch('/:id/role', validate(idParamSchema, 'params'), validate(updateRoleSchema), controller.updateRole);

export default router;
