import { Router } from 'express';
import * as controller from '../controllers/locations.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  idParamSchema,
  createLocationSchema,
  updateLocationSchema,
  listLocationsQuerySchema,
} from '../validators/schemas.js';

const router = Router();

router.use(requireAuth);

// user и admin: чтение
router.get('/', validate(listLocationsQuerySchema, 'query'), controller.list);
router.get('/:id', validate(idParamSchema, 'params'), controller.getById);
router.get('/:id/equipment', validate(idParamSchema, 'params'), controller.listEquipment);

// только admin: изменение справочника
router.post('/', requireRole('admin'), validate(createLocationSchema), controller.create);
router.patch('/:id', requireRole('admin'), validate(idParamSchema, 'params'), validate(updateLocationSchema), controller.update);
router.delete('/:id', requireRole('admin'), validate(idParamSchema, 'params'), controller.remove);

export default router;
