import {
  validarCrearEstudiante,
  validarCrearConsulta,
  validarActualizarConsulta,
} from '../schemas/consulta.schemas.js';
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

export const verificarActualizarConsulta = (req, res, next) => {
  try {
    req.body = validarActualizarConsulta(req.body);
    next();
  } catch (error) {
    return manejarError(res, error);
  }
};

export const crearEstudianteMiddleware = [verificarCrearEstudiante];
export const crearConsultaMiddleware = [verificarCrearConsulta];
export const actualizarConsultaMiddleware = [verificarActualizarConsulta];