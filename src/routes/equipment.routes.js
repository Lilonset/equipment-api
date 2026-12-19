import { Router } from 'express';
import * as controller from '../controllers/equipment.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  idParamSchema,
  createEquipmentSchema,
  updateEquipmentSchema,
  listEquipmentQuerySchema,
} from '../validators/schemas.js';

const router = Router();

router.use(requireAuth);

router.get('/', validate(listEquipmentQuerySchema, 'query'), controller.list);
router.get('/:id', validate(idParamSchema, 'params'), controller.getById);
router.get('/:id/movements', validate(idParamSchema, 'params'), controller.listMovements);

router.post('/', validate(createEquipmentSchema), controller.create);
// PATCH/DELETE: владелец записи или admin (проверка в сервисе)
router.patch('/:id', validate(idParamSchema, 'params'), validate(updateEquipmentSchema), controller.update);
router.delete('/:id', validate(idParamSchema, 'params'), controller.remove);

export default router;
