import { Router } from 'express';
import {
  activarPeriodo,
  actualizarPeriodo,
  crearPeriodo,
  eliminarPeriodo,
  listarPeriodos,
  obtenerPeriodo,
} from '../controllers/periodo.controller.js';
import {
  actualizarPeriodoMiddleware,
  crearPeriodoMiddleware,
  validarIdPeriodoMiddleware,
} from '../middlewares/periodo.middleware.js';
import { autenticar, permitirRoles } from '../middlewares/auth.middleware.js';

const router = Router();

router.use(autenticar);
router.use(permitirRoles('COORDINADOR'));

router.get('/', listarPeriodos);
router.post('/', crearPeriodoMiddleware, crearPeriodo);
router.get('/:id', validarIdPeriodoMiddleware, obtenerPeriodo);
router.put('/:id', validarIdPeriodoMiddleware, actualizarPeriodoMiddleware, actualizarPeriodo);
router.patch('/:id/activo', validarIdPeriodoMiddleware, activarPeriodo);
router.delete('/:id', validarIdPeriodoMiddleware, eliminarPeriodo);

export default router;
