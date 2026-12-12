import {
  listarEstudiantesService,
  crearEstudianteService,
  listarConsultasService,
  registrarConsultaService,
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