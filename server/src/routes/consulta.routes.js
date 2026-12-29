import { Router } from 'express';
import {
  obtenerCatalogos,
  listarConsultas,
  registrarConsulta,
  actualizarConsulta,
  cambiarEstadoConsulta,
  anularConsulta,
} from '../controllers/consulta.controller.js';
import {
  crearConsultaMiddleware,
  actualizarConsultaMiddleware,
} from '../middlewares/consulta.middleware.js';
import { autenticar, permitirRoles } from '../middlewares/auth.middleware.js';
import {
  listarInscripciones,
  registrarEstudiante,
} from '../controllers/inscripcion.controller.js';
import { crearEstudianteMiddleware } from '../middlewares/consulta.middleware.js';

const router = Router();

router.use(autenticar);
router.use(permitirRoles('COORDINADOR', 'PROFESOR'));

// Catálogos: categorías, carreras, sedes, secciones del periodo activo y medios de atención
router.get('/catalogos', obtenerCatalogos);

// Inscripciones de práctica (estudiante + sección) a las que se asocian las consultas
// Compatibilidad con clientes existentes; la API canónica está en /api/inscripciones.
router.get('/inscripciones', listarInscripciones);
router.post('/estudiantes', crearEstudianteMiddleware, registrarEstudiante);

router.get('/', listarConsultas);
router.post('/', crearConsultaMiddleware, registrarConsulta);
router.put('/:id', actualizarConsultaMiddleware, actualizarConsulta);
router.patch('/:id/estado', cambiarEstadoConsulta);
router.delete('/:id', anularConsulta);

export default router;
