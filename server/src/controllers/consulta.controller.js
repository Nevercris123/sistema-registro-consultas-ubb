import {
  listarEstudiantesService,
  crearEstudianteService,
  listarConsultasService,
  registrarConsultaService,
  actualizarConsultaService,
  cambiarEstadoConsultaService,
  anularConsultaService,
} from '../services/consulta.service.js';

export const listarEstudiantes = async (req, res, next) => {
  try {
    const { q } = req.query;
    const estudiantes = await listarEstudiantesService(q || '');
    return res.status(200).json({ data: estudiantes });
  } catch (error) {
    next(error);
  }
};

export const registrarEstudiante = async (req, res, next) => {
  try {
    const estudiante = await crearEstudianteService(req.body);
    return res.status(201).json({
      message: 'Estudiante registrado exitosamente.',
      data: estudiante,
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ mensaje: error.message });
    }
    next(error);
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
    const atendidoPorId = req.usuario?.id || req.user?.id;
    if (!atendidoPorId) {
      return res.status(401).json({ mensaje: 'No se pudo identificar al usuario desde la sesión.' });
    }

    const consulta = await registrarConsultaService(req.body, atendidoPorId);
    return res.status(201).json({
      message: 'Consulta registrada exitosamente.',
      data: consulta,
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ mensaje: error.message });
    }
    next(error);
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
    if (error.statusCode) {
      return res.status(error.statusCode).json({ mensaje: error.message });
    }
    next(error);
  }
};

export const cambiarEstadoConsulta = async (req, res, next) => {
  try {
    const { estado } = req.body;
    const consulta = await cambiarEstadoConsultaService(req.params.id, estado, req.usuario);
    return res.status(200).json({
      message: 'Estado de consulta actualizado.',
      data: consulta,
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ mensaje: error.message });
    }
    next(error);
  }
};

export const anularConsulta = async (req, res, next) => {
  try {
    await anularConsultaService(req.params.id, req.usuario);
    return res.status(200).json({
      message: 'Registro anulado de la bitácora.',
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ mensaje: error.message });
    }
    next(error);
  }
};