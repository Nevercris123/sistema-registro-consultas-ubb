import {
  activarPeriodoService,
  actualizarPeriodoService,
  crearPeriodoService,
  eliminarPeriodoService,
  listarPeriodosService,
  obtenerPeriodoService,
} from '../services/periodo.service.js';

const responderError = (res, next, error) => {
  if (error.statusCode) {
    return res.status(error.statusCode).json({ mensaje: error.message });
  }
  next(error);
};

export const listarPeriodos = async (req, res, next) => {
  try {
    const periodos = await listarPeriodosService();
    return res.status(200).json({ data: periodos });
  } catch (error) {
    next(error);
  }
};

export const obtenerPeriodo = async (req, res, next) => {
  try {
    const periodo = await obtenerPeriodoService(req.params.id);
    return res.status(200).json({ data: periodo });
  } catch (error) {
    responderError(res, next, error);
  }
};

export const crearPeriodo = async (req, res, next) => {
  try {
    const periodo = await crearPeriodoService(req.body);
    return res.status(201).json({ mensaje: 'Período académico creado exitosamente.', data: periodo });
  } catch (error) {
    responderError(res, next, error);
  }
};

export const actualizarPeriodo = async (req, res, next) => {
  try {
    const periodo = await actualizarPeriodoService(req.params.id, req.body);
    return res.status(200).json({ mensaje: 'Período académico actualizado exitosamente.', data: periodo });
  } catch (error) {
    responderError(res, next, error);
  }
};

export const activarPeriodo = async (req, res, next) => {
  try {
    const periodo = await activarPeriodoService(req.params.id);
    return res.status(200).json({ mensaje: 'Período académico activo actualizado.', data: periodo });
  } catch (error) {
    responderError(res, next, error);
  }
};

export const eliminarPeriodo = async (req, res, next) => {
  try {
    await eliminarPeriodoService(req.params.id);
    return res.status(200).json({ mensaje: 'Período académico eliminado exitosamente.' });
  } catch (error) {
    responderError(res, next, error);
  }
};
