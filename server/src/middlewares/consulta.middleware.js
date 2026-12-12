import { validarCrearEstudiante, validarCrearConsulta } from '../schemas/consulta.schemas.js';
import { manejarError } from '../utils/errores.js';

export const verificarCrearEstudiante = (req, res, next) => {
  try {
    req.body = validarCrearEstudiante(req.body);
    next();
  } catch (error) {
    return manejarError(res, error);
  }
};

export const verificarCrearConsulta = (req, res, next) => {
  try {
    req.body = validarCrearConsulta(req.body);
    next();
  } catch (error) {
    return manejarError(res, error);
  }
};

// POST /api/consultas/estudiantes
export const crearEstudianteMiddleware = [
  verificarCrearEstudiante,
];

// POST /api/consultas
export const crearConsultaMiddleware = [
  verificarCrearConsulta,
];