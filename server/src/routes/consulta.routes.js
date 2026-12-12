import { Router } from 'express';
import {
  listarEstudiantes,
  registrarEstudiante,
  listarConsultas,
  registrarConsulta,
} from '../controllers/consulta.controller.js';
import {
  crearEstudianteMiddleware,
  crearConsultaMiddleware,
} from '../middlewares/consulta.middleware.js';
import { autenticar, permitirRoles } from '../middlewares/auth.middleware.js';

const router = Router();

router.use(autenticar);

router.get('/estudiantes', permitirRoles('COORDINADOR', 'PROFESOR'), listarEstudiantes);
router.post('/estudiantes', permitirRoles('COORDINADOR', 'PROFESOR'), crearEstudianteMiddleware, registrarEstudiante);

router.get('/', permitirRoles('COORDINADOR', 'PROFESOR'), listarConsultas);
router.post('/', permitirRoles('COORDINADOR', 'PROFESOR'), crearConsultaMiddleware, registrarConsulta);

export default router;