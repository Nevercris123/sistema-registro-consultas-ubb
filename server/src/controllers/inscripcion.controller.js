import {
  crearEstudianteService,
  importarInscripcionesService,
  listarInscripcionesService,
  listarInscripcionesPaginadasService,
  obtenerCatalogosInscripcionService,
  actualizarInscripcionService,
  buscarEstudianteParaInscripcionService,
  sugerirEstudiantesParaInscripcionService,
  verificarCorreoEstudianteService,
} from '../services/inscripcion.service.js';

const responderError = (res, next, error) => {
  if (error.statusCode) {
    return res.status(error.statusCode).json({
      mensaje: error.message,
      ...(error.errores ? { errores: error.errores } : {}),
    });
  }
  next(error);
};

export const obtenerCatalogosInscripcion = async (req, res, next) => {
  try {
    const catalogos = await obtenerCatalogosInscripcionService();
    return res.status(200).json({ data: catalogos });
  } catch (error) {
    next(error);
  }
};

export const buscarEstudianteParaInscripcion = async (req, res, next) => {
  try {
    const estudiante = await buscarEstudianteParaInscripcionService(req.body?.rut);
    res.set('Cache-Control', 'no-store');
    return res.status(200).json({ data: estudiante });
  } catch (error) {
    responderError(res, next, error);
  }
};

export const verificarCorreoEstudiante = async (req, res, next) => {
  try {
    const existe = await verificarCorreoEstudianteService(req.body?.correo);
    res.set('Cache-Control', 'no-store');
    return res.status(200).json({ data: { existe } });
  } catch (error) {
    responderError(res, next, error);
  }
};

export const sugerirEstudiantesParaInscripcion = async (req, res, next) => {
  try {
    const estudiantes = await sugerirEstudiantesParaInscripcionService(req.body?.prefijo);
    res.set('Cache-Control', 'no-store');
    return res.status(200).json({ data: estudiantes });
  } catch (error) {
    responderError(res, next, error);
  }
};

export const listarInscripciones = async (req, res, next) => {
  try {
    const inscripciones = await listarInscripcionesService(req.query.q || '', req.usuario);
    return res.status(200).json({ data: inscripciones });
  } catch (error) {
    next(error);
  }
};

export const listarInscripcionesPaginadas = async (req, res, next) => {
  try {
    const resultado = await listarInscripcionesPaginadasService(req.filtrosInscripciones, req.usuario);
    return res.status(200).json(resultado);
  } catch (error) {
    next(error);
  }
};

export const actualizarInscripcion = async (req, res, next) => {
  try {
    const inscripcion = await actualizarInscripcionService(req.idInscripcion, req.body, req.usuario);
    return res.status(200).json({ mensaje: 'Inscripción actualizada exitosamente.', data: inscripcion });
  } catch (error) {
    responderError(res, next, error);
  }
};

export const registrarEstudiante = async (req, res, next) => {
  try {
    const inscripcion = await crearEstudianteService(req.body, req.usuario);
    return res.status(201).json({
      mensaje: 'Estudiante inscrito exitosamente.',
      data: inscripcion,
    });
  } catch (error) {
    responderError(res, next, error);
  }
};

export const importarInscripciones = async (req, res, next) => {
  try {
    const inscripciones = await importarInscripcionesService(req.file, req.usuario);
    return res.status(201).json({
      mensaje: `Carga completada: ${inscripciones.length} inscripción(es) creada(s).`,
      data: inscripciones,
    });
  } catch (error) {
    responderError(res, next, error);
  }
};
