import { Router } from 'express';
import {
  importarInscripciones,
  listarInscripciones,
  listarInscripcionesPaginadas,
  obtenerCatalogosInscripcion,
  actualizarInscripcion,
  registrarEstudiante,
  buscarEstudianteParaInscripcion,
  sugerirEstudiantesParaInscripcion,
  verificarCorreoEstudiante,
} from '../controllers/inscripcion.controller.js';
import {
  recibirArchivoInscripciones,
  validarArchivoInscripciones,
  validarListadoInscripciones,
  validarActualizacionInscripcion,
} from '../middlewares/inscripcion.middleware.js';
import { crearEstudianteMiddleware } from '../middlewares/consulta.middleware.js';
import { autenticar, permitirRoles } from '../middlewares/auth.middleware.js';

const router = Router();

router.use(autenticar);
router.use(permitirRoles('COORDINADOR', 'PROFESOR'));

router.get('/catalogos', obtenerCatalogosInscripcion);
router.get('/paginadas', validarListadoInscripciones, listarInscripcionesPaginadas);
router.get('/', listarInscripciones);
router.post('/buscar-estudiante', buscarEstudianteParaInscripcion);
router.post('/sugerir-estudiantes', sugerirEstudiantesParaInscripcion);
router.post('/verificar-correo-estudiante', verificarCorreoEstudiante);
router.post('/', crearEstudianteMiddleware, registrarEstudiante);
router.put('/:id', permitirRoles('COORDINADOR'), validarActualizacionInscripcion, actualizarInscripcion);
router.post(
  '/importar',
  recibirArchivoInscripciones,
  validarArchivoInscripciones,
  importarInscripciones
);

export default router;
