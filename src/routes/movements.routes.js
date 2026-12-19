import { Router } from 'express';
import * as controller from '../controllers/movements.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParamSchema, createMovementSchema, listMovementsQuerySchema } from '../validators/schemas.js';

const router = Router();

router.use(requireAuth);

router.get('/', validate(listMovementsQuerySchema, 'query'), controller.list);
router.get('/:id', validate(idParamSchema, 'params'), controller.getById);
router.post('/', validate(createMovementSchema), controller.create);

export default router;
