import {
  obtenerCatalogosService,
  listarInscripcionesService,
  crearEstudianteService,
  listarConsultasService,
  registrarConsultaService,
  actualizarConsultaService,
  cambiarEstadoConsultaService,
  anularConsultaService,
} from '../services/consulta.service.js';

// Responde los errores conocidos (statusCode) y delega el resto al manejador global
const responderError = (res, next, error) => {
  if (error.statusCode) {
    return res.status(error.statusCode).json({ mensaje: error.message });
  }
  next(error);
};

export const obtenerCatalogos = async (req, res, next) => {
  try {
    const catalogos = await obtenerCatalogosService();
    return res.status(200).json({ data: catalogos });
  } catch (error) {
    next(error);
  }
};

export const listarInscripciones = async (req, res, next) => {
  try {
    const { q } = req.query;
    const inscripciones = await listarInscripcionesService(q || '');
    return res.status(200).json({ data: inscripciones });
  } catch (error) {
    next(error);
  }
};

export const registrarEstudiante = async (req, res, next) => {
  try {
    const inscripcion = await crearEstudianteService(req.body, req.usuario);
    return res.status(201).json({
      message: 'Estudiante registrado e inscrito exitosamente.',
      data: inscripcion,
    });
  } catch (error) {
    responderError(res, next, error);
  }
};

export const listarConsultas = async (req, res, next) => {
  try {
    const consultas = await listarConsultasService({
      rol: req.usuario.rol,
      usuarioId: req.usuario.id,
      filtros: req.query,
    });
    return res.status(200).json({ data: consultas });
  } catch (error) {
    next(error);
  }
};

export const registrarConsulta = async (req, res, next) => {
  try {
    const idUsuario = req.usuario?.id;
    if (!idUsuario) {
      return res.status(401).json({ mensaje: 'No se pudo identificar al usuario desde la sesión.' });
    }

    const consulta = await registrarConsultaService(req.body, idUsuario);
    return res.status(201).json({
      message: 'Consulta registrada exitosamente.',
      data: consulta,
    });
  } catch (error) {
    responderError(res, next, error);
  }
};

export const actualizarConsulta = async (req, res, next) => {
  try {
    const consulta = await actualizarConsultaService(req.params.id, req.body, req.usuario);
    return res.status(200).json({
      message: 'Consulta actualizada exitosamente.',
      data: consulta,
    });
  } catch (error) {
    responderError(res, next, error);
  }
};

export const cambiarEstadoConsulta = async (req, res, next) => {
  try {
    const { estado } = req.body ?? {};
    const consulta = await cambiarEstadoConsultaService(req.params.id, estado, req.usuario);
    return res.status(200).json({
      message: 'Estado de consulta actualizado.',
      data: consulta,
    });
  } catch (error) {
    responderError(res, next, error);
  }
};

export const anularConsulta = async (req, res, next) => {
  try {
    await anularConsultaService(req.params.id, req.usuario);
    return res.status(200).json({
      message: 'Registro anulado de la bitácora.',
    });
  } catch (error) {
    responderError(res, next, error);
  }
};
