import {
  validarActualizarPeriodo,
  validarCrearPeriodo,
  validarIdPeriodo,
} from '../schemas/periodo.schemas.js';
import { manejarError } from '../utils/errores.js';

const validarBody = (validador) => (req, res, next) => {
  try {
    req.body = validador(req.body);
    next();
  } catch (error) {
    return manejarError(res, error);
  }
};

export const validarIdPeriodoMiddleware = (req, res, next) => {
  try {
    req.params.id = validarIdPeriodo(req.params.id);
    next();
  } catch (error) {
    return manejarError(res, error);
  }
};

export const crearPeriodoMiddleware = validarBody(validarCrearPeriodo);
export const actualizarPeriodoMiddleware = validarBody(validarActualizarPeriodo);
